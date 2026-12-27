import { prisma } from "@saroh/database";

import { isRemovedStop, STOPPED } from "../email-stop";

import type { EmailRowDef, MessageKey } from "./kinds";

/**
 * What an email's sends say (Emails › Recent sends and Overview): read
 * from `Message` (written by `queueTransactional`, its `template` the
 * message key) and its latest `Delivery` (the send job, then the
 * provider's delivery reports, `email-events.ts`).
 *
 * Only what was written is here. An email switched off, or with no email
 * service, writes no row at all; the screen says so from the switch and
 * the connection, never from this log. Sign-in codes write no row either.
 */

/** How far back the log reads. */
export const SENDS_DAYS = 90;
/** How far back the Overview counts. */
export const OVERVIEW_DAYS = 30;
const PAGE = 10;
const DAY = 86_400_000;

/** A send's state, one word the app turns into words. */
export type SendStatus =
    | "QUEUED"
    | "SENT"
    | "DELAYED"
    | "DELIVERED"
    | "BOUNCED"
    | "COMPLAINED"
    | "FAILED"
    | "SUPPRESSED"
    | "CANCELLED";

const KNOWN = new Set<string>([
    "QUEUED",
    "SENT",
    "DELAYED",
    "DELIVERED",
    "BOUNCED",
    "COMPLAINED",
    "FAILED",
    "SUPPRESSED",
    "CANCELLED",
]);

export interface SendRow {
    id: string;
    at: Date;
    to: string;
    /** Which message of the email it was ("Invoice reminder"). */
    message: string;
    status: SendStatus;
    /** Why it bounced or failed, in plain words; null otherwise. */
    reason: string | null;
}

interface Latest {
    status: string;
    error: string | null;
}

/**
 * A message's state: not sent stands on its own; else its latest
 * delivery's, else its own. A status this code doesn't know reads as Sent
 * (a Saroh send's UNKNOWN or STOPPED is from before #1134).
 */
export function sendStatus(
    messageStatus: string,
    latest: Latest | null | undefined,
): SendStatus {
    if (messageStatus === "SUPPRESSED" || messageStatus === "CANCELLED") {
        return messageStatus;
    }
    const s = latest?.status ?? messageStatus;
    return KNOWN.has(s) ? (s as SendStatus) : "SENT";
}

/**
 * Why a send bounced or failed, in the merchant's words. The send job
 * stores the adapter's sanitised error (`Email send failed (HTTP 422)`);
 * a delivery report stores its own code (`email-events.ts`). Never the
 * provider's own text: it can carry the address.
 */
export function sendReason(
    status: SendStatus,
    error: string | null,
    suppressReason?: string | null,
): string | null {
    if (status === "SUPPRESSED") {
        if (suppressReason === STOPPED)
            return "They stopped these emails with the link in an earlier one.";
        if (suppressReason === "CONSENT_REVOKED")
            return "They turned off emails from you.";
        return null;
    }
    if (status === "BOUNCED") {
        return error === "bounced:transient"
            ? "Their mailbox didn't take it this time (full or busy)."
            : "This address doesn't take email. Check it with the customer.";
    }
    if (status === "COMPLAINED")
        return "They marked it as spam. No more emails go to them.";
    if (status !== "FAILED") return null;
    const e = error ?? "";
    if (/HTTP 40[13]\b/.test(e) || e.includes("api key is missing")) {
        return "Your email service refused the key. Check it in Email service.";
    }
    if (/HTTP 422\b/.test(e)) {
        return "Your email service refused the address or the sending domain.";
    }
    if (/HTTP 429\b/.test(e))
        return "Your email service said too many emails at once.";
    if (e.includes("network error"))
        return "Saroh couldn't reach your email service.";
    return "Your email service didn't take it.";
}

/** The message keys a row's sends are written under (none for sign-in codes). */
export function templatesOf(row: EmailRowDef): MessageKey[] {
    return row.messages.map((m) => m.key).filter((k) => k !== "SIGN_IN_CODE");
}

const LATEST_DELIVERY = {
    orderBy: { createdAt: "desc" as const },
    take: 1,
    select: { status: true, error: true },
};

/**
 * One row's sends, newest first, the last {@link SENDS_DAYS} days, a page
 * at a time: `cursor` is the last id of the page before. The business's
 * own only.
 */
export async function readSends(
    organizationId: string,
    row: EmailRowDef,
    cursor: string | null,
    now: Date = new Date(),
): Promise<{ sends: SendRow[]; next: string | null }> {
    const templates = templatesOf(row);
    if (templates.length === 0) return { sends: [], next: null };
    // A cursor is one of this business's own sends, or the list ends.
    if (
        cursor &&
        !(await prisma.message.findFirst({
            where: { id: cursor, organizationId },
            select: { id: true },
        }))
    ) {
        return { sends: [], next: null };
    }
    const found = await prisma.message.findMany({
        where: {
            organizationId,
            channel: "EMAIL",
            template: { in: templates },
            createdAt: { gte: new Date(now.getTime() - SENDS_DAYS * DAY) },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: PAGE + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: {
            id: true,
            createdAt: true,
            toAddress: true,
            template: true,
            status: true,
            suppressReason: true,
            deliveries: LATEST_DELIVERY,
        },
    });
    const page = found.slice(0, PAGE);
    const labelOf = new Map<string, string>(
        row.messages.map((m) => [m.key, m.label]),
    );
    return {
        sends: page.map((m) => {
            const latest = m.deliveries[0] as
                (typeof m.deliveries)[number] | undefined;
            const status = sendStatus(m.status, latest);
            return {
                id: m.id,
                at: m.createdAt,
                to: m.toAddress,
                message: labelOf.get(m.template ?? "") ?? row.label,
                status,
                reason: sendReason(
                    status,
                    latest?.error ?? null,
                    m.suppressReason,
                ),
            };
        }),
        next: found.length > PAGE ? (page[page.length - 1]?.id ?? null) : null,
    };
}

/**
 * When each message key last went to a customer (queued or handed over;
 * not one that was never sent). The business's own only.
 */
export async function lastSentByTemplate(
    organizationId: string,
    templates: readonly string[],
): Promise<Map<string, Date>> {
    if (templates.length === 0) return new Map();
    const groups = await prisma.message.groupBy({
        by: ["template"],
        where: {
            organizationId,
            channel: "EMAIL",
            template: { in: [...templates] },
            status: { in: ["QUEUED", "SENT"] },
        },
        _max: { createdAt: true },
    });
    const out = new Map<string, Date>();
    for (const g of groups) {
        if (g.template && g._max.createdAt)
            out.set(g.template, g._max.createdAt);
    }
    return out;
}

export interface OverviewCounts {
    /** Handed to the email service: delivered, bounced and waiting included. */
    sent: number;
    delivered: number;
    /** Bounced, or marked as spam. */
    bounced: number;
    failed: number;
    /** Not sent: email turned off for that customer. */
    notSent: number;
}

/** Each status's bucket; QUEUED and CANCELLED count in none. */
export function countSends(
    deliveries: readonly { status: string; count: number }[],
    suppressed: number,
): OverviewCounts {
    const n = (...s: string[]) =>
        deliveries
            .filter((d) => s.includes(d.status))
            .reduce((a, d) => a + d.count, 0);
    return {
        sent: n("SENT", "DELAYED", "DELIVERED", "BOUNCED", "COMPLAINED"),
        delivered: n("DELIVERED"),
        bounced: n("BOUNCED", "COMPLAINED"),
        failed: n("FAILED"),
        notSent: suppressed,
    };
}

export interface ProblemSend {
    id: string;
    at: Date;
    to: string;
    template: string;
    status: SendStatus;
    reason: string | null;
}

/** The last {@link OVERVIEW_DAYS} days' counts and its latest problems. */
export async function readOverview(
    organizationId: string,
    now: Date = new Date(),
): Promise<{ counts: OverviewCounts; problems: ProblemSend[] }> {
    const since = new Date(now.getTime() - OVERVIEW_DAYS * DAY);
    const customerEmail = { channel: "EMAIL", template: { not: null } };
    const [byStatus, suppressed, problems] = await Promise.all([
        prisma.delivery.groupBy({
            by: ["status"],
            where: {
                organizationId,
                createdAt: { gte: since },
                message: customerEmail,
            },
            _count: { _all: true },
        }),
        prisma.message.count({
            where: {
                organizationId,
                ...customerEmail,
                status: "SUPPRESSED",
                createdAt: { gte: since },
            },
        }),
        prisma.delivery.findMany({
            where: {
                organizationId,
                createdAt: { gte: since },
                status: { in: ["BOUNCED", "COMPLAINED", "FAILED"] },
                message: customerEmail,
            },
            orderBy: { updatedAt: "desc" },
            take: 5,
            select: {
                id: true,
                status: true,
                error: true,
                updatedAt: true,
                message: { select: { toAddress: true, template: true } },
            },
        }),
    ]);
    return {
        counts: countSends(
            byStatus.map((g) => ({ status: g.status, count: g._count._all })),
            suppressed,
        ),
        problems: problems.map((d) => {
            const status = sendStatus("SENT", d);
            return {
                id: d.id,
                at: d.updatedAt,
                to: d.message.toAddress,
                template: d.message.template ?? "",
                status,
                reason: sendReason(status, d.error),
            };
        }),
    };
}

/** How many stops one email's page lists; the rest are counted. */
export const STOPS_SHOWN = 20;

export interface StopRow {
    /** The address that stopped; the contact's name too when it is one. */
    address: string;
    name: string | null;
    contactId: string | null;
    at: Date;
}

/**
 * Who stopped one switchable email (DEC-305), newest first, the first
 * {@link STOPS_SHOWN}; `more` counts the rest. Each address is named by the
 * business's own contact with that email, when there is one. Read-only:
 * only the customer's own Undo, on the stop page, puts it back.
 */
export async function readStops(
    organizationId: string,
    kind: string,
): Promise<{ stops: StopRow[]; more: number }> {
    const [rows, total] = await Promise.all([
        prisma.emailStop.findMany({
            where: { organizationId, kind },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: STOPS_SHOWN,
            select: { address: true, createdAt: true },
        }),
        prisma.emailStop.count({ where: { organizationId, kind } }),
    ]);
    const contacts =
        rows.length === 0
            ? []
            : await prisma.contact.findMany({
                  where: {
                      organizationId,
                      email: {
                          in: rows.map((r) => r.address),
                          mode: "insensitive",
                      },
                  },
                  orderBy: { createdAt: "asc" },
                  select: {
                      id: true,
                      email: true,
                      firstName: true,
                      lastName: true,
                  },
              });
    const byAddress = new Map<string, (typeof contacts)[number]>();
    for (const c of contacts) {
        const a = c.email.trim().toLowerCase();
        if (!byAddress.has(a)) byAddress.set(a, c);
    }
    return {
        stops: rows.map((r) => {
            const c = byAddress.get(r.address);
            const name = c
                ? [c.firstName, c.lastName]
                      .map((s) => s?.trim())
                      .filter(Boolean)
                      .join(" ") || null
                : null;
            return {
                // A removed customer's is kept scrambled: say who, not what.
                address: isRemovedStop(r.address)
                    ? "Removed customer"
                    : r.address,
                name,
                contactId: c?.id ?? null,
                at: r.createdAt,
            };
        }),
        more: Math.max(0, total - rows.length),
    };
}

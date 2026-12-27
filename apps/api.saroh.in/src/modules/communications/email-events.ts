import { createHmac, timingSafeEqual } from "node:crypto";

import { Logger } from "@nestjs/common";
import type { CommunicationProvider } from "@saroh/database";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { apiBase } from "../payments/webhook-setup";
import { EMAIL_BOUNCE } from "./email-bounce";
import { openCommsCredentials } from "./message-send.handler";

/**
 * A business's own Resend telling Saroh what became of each email
 * (Emails › Recent sends): delivered, delayed, bounced, marked as spam.
 *
 * - Resend signs with Svix: `svix-id`, `svix-timestamp`, `svix-signature`
 *   over `id.timestamp.body`, HMAC-SHA256 with the endpoint's signing
 *   secret (`whsec_…`), which the business pastes into Email service and
 *   Saroh keeps sealed with its keys (`webhookSecret` in the credentials).
 * - A message older or newer than five minutes is refused: a replay.
 * - A report only moves a send forward (`RANK`), so a late "delayed"
 *   never undoes "delivered", and a replayed one changes nothing.
 * - A hard bounce or a complaint stops that business emailing the
 *   customer: their email consent is revoked (`source` says why), which
 *   every send already honours (a SUPPRESSED message, nothing sent). A
 *   bounce is about the address, so it never replaces their own opt-out
 *   and goes when the address is corrected (`email-bounce.ts`).
 *   shortcut: a send with no contact (a stock-watch address) is not
 *   stopped; add an address list if those bounce often.
 */

const logger = new Logger("EmailEvents");

/** The route Resend posts to, without slashes, as `@Controller()` takes it. */
export const EMAIL_EVENTS_ROUTE = "public/webhooks/email";
const TOLERANCE_MS = 5 * 60_000;

/** The URL to paste into Resend's Webhooks, or null with no public API address. */
export function emailEventsUrl(
    organizationId: string,
    edition?: OrganizationContext["edition"],
): string | null {
    const base = apiBase(edition);
    return base
        ? `${base}/${EMAIL_EVENTS_ROUTE}/resend/${encodeURIComponent(organizationId)}`
        : null;
}

/** The webhook secret sealed with a connection's keys, or null. */
export function storedWebhookSecret(
    row: Pick<
        CommunicationProvider,
        "encryptedCredentials" | "credentialsIv" | "credentialsAuthTag"
    >,
): string | null {
    try {
        const s = openCommsCredentials(row).webhookSecret;
        return typeof s === "string" && s ? s : null;
    } catch {
        return null;
    }
}

/**
 * Whether delivery reports can come in: only a Resend connection has them.
 * Null with no connection, or another service.
 */
export function emailReports(
    row: CommunicationProvider | null,
    ctx: Pick<OrganizationContext, "organizationId" | "edition">,
): { url: string | null; on: boolean } | null {
    if (row?.provider !== "RESEND") return null;
    return {
        url: emailEventsUrl(ctx.organizationId, ctx.edition),
        on: storedWebhookSecret(row) !== null,
    };
}

/** A pasted secret as Resend shows it: `whsec_` and base64. */
export function isWebhookSecret(secret: string): boolean {
    return /^whsec_[A-Za-z0-9+/]{16,}={0,2}$/.test(secret);
}

/**
 * Whether Svix signed `body` with `secret`, now. Any of the space-separated
 * `v1,<base64>` signatures may match (Svix sends more while a secret is
 * being rotated).
 */
export function svixVerified(
    secret: string,
    headers: {
        id?: string;
        timestamp?: string;
        signature?: string;
    },
    body: Buffer,
    now: number = Date.now(),
): boolean {
    const { id, timestamp, signature } = headers;
    if (!id || !timestamp || !signature) return false;
    const at = Number(timestamp);
    if (
        !/^\d{1,12}$/.test(timestamp) ||
        Math.abs(now - at * 1000) > TOLERANCE_MS
    ) {
        return false;
    }
    const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
    if (key.length === 0) return false;
    const expected = createHmac("sha256", key)
        .update(`${id}.${timestamp}.`)
        .update(body)
        .digest();
    return signature.split(" ").some((part) => {
        const [version, sig] = part.split(",");
        if (version !== "v1" || !sig) return false;
        const given = Buffer.from(sig, "base64");
        return (
            given.length === expected.length && timingSafeEqual(given, expected)
        );
    });
}

/** How far along a send is: a report only moves it forward. */
const RANK: Record<string, number> = {
    QUEUED: 0,
    SENT: 1,
    DELAYED: 2,
    DELIVERED: 3,
    BOUNCED: 4,
    COMPLAINED: 5,
};

interface ResendEvent {
    type?: unknown;
    data?: {
        email_id?: unknown;
        bounce?: { type?: unknown } | null;
    } | null;
}

/** What a Resend event makes a delivery, with the code its reason reads. */
export function eventOutcome(
    event: ResendEvent,
): { status: string; error: string | null; stop: string | null } | null {
    switch (event.type) {
        case "email.delivered":
            return { status: "DELIVERED", error: null, stop: null };
        case "email.delivery_delayed":
            return { status: "DELAYED", error: null, stop: null };
        case "email.complained":
            return {
                status: "COMPLAINED",
                error: "complained",
                stop: "email-complaint",
            };
        case "email.bounced": {
            // Resend: "Permanent" | "Transient" | "Undetermined"; only a
            // permanent one is an address that will never take mail.
            const hard = event.data?.bounce?.type === "Permanent";
            return {
                status: "BOUNCED",
                error: hard ? "bounced:permanent" : "bounced:transient",
                stop: hard ? EMAIL_BOUNCE : null,
            };
        }
        default:
            return null;
    }
}

/**
 * Apply one verified report to the business's own send it names. Unknown
 * events and ids are a no-op (Resend also reports Saroh-less sends, opens
 * and clicks).
 */
export async function applyEmailEvent(
    organizationId: string,
    event: ResendEvent,
): Promise<void> {
    const outcome = eventOutcome(event);
    const providerMessageId =
        typeof event.data?.email_id === "string" ? event.data.email_id : null;
    if (!outcome || !providerMessageId) return;
    const lower = Object.keys(RANK).filter(
        (s) => RANK[s] < RANK[outcome.status],
    );
    const delivery = await prisma.delivery.findFirst({
        where: { organizationId, providerMessageId, provider: "RESEND" },
        select: {
            id: true,
            message: { select: { contactId: true, toAddress: true } },
        },
    });
    if (!delivery) return;
    await prisma.delivery.updateMany({
        where: { id: delivery.id, organizationId, status: { in: lower } },
        data: { status: outcome.status, error: outcome.error },
    });
    const { contactId, toAddress } = delivery.message;
    if (outcome.stop === EMAIL_BOUNCE && contactId) {
        await stopBounced(organizationId, contactId, toAddress);
    } else if (outcome.stop && contactId) {
        await prisma.consent.upsert({
            where: { contactId_channel: { contactId, channel: "EMAIL" } },
            create: {
                organizationId,
                contactId,
                channel: "EMAIL",
                status: "REVOKED",
                source: outcome.stop,
            },
            update: { status: "REVOKED", source: outcome.stop },
        });
        logger.log(
            `Email to a contact of ${organizationId} stopped after ${outcome.stop}`,
        );
    }
}

/** Stop email to an address that bounced, while it is still theirs. */
async function stopBounced(
    organizationId: string,
    contactId: string,
    address: string,
): Promise<void> {
    const email = { equals: address, mode: "insensitive" as const };
    // A late report about an address since corrected stops nothing.
    const theirs = await prisma.contact.count({
        where: {
            id: contactId,
            organizationId,
            OR: [
                { email },
                { customerAccounts: { some: { status: "ACTIVE", email } } },
            ],
        },
    });
    if (theirs === 0) return;
    const answer = { organizationId, contactId, channel: "EMAIL" };
    const stop = { status: "REVOKED", source: EMAIL_BOUNCE };
    await prisma.consent.updateMany({
        where: { ...answer, status: { not: "REVOKED" } },
        data: stop,
    });
    await prisma.consent.createMany({
        data: [{ ...answer, ...stop }],
        skipDuplicates: true,
    });
    logger.log(
        `Email to a contact of ${organizationId} stopped after a bounce`,
    );
}

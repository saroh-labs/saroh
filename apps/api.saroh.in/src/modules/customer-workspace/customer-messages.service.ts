import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import { Prisma, prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { stopAddress } from "../communications/email-stop";
import { STOP_WORDS } from "../communications/email-stops.service";
import { contactEmailForDisplay } from "../contacts/contact-email";
import { allows, authorize } from "../organizations/organization-policy";
import { requireCustomerPower } from "./customer-access";
import type { ConsentChannel } from "./merge-plan";
import { CONSENT_CHANNELS } from "./merge-plan";

/**
 * A customer's Messages tab (WA14, DEC-306): everything said with them on
 * every channel, newest first, and how they hear from you.
 *
 * The timeline merges three stores without moving any: a channel's
 * conversation (`ConversationMessage`, WhatsApp and later the others), the
 * thread they write in from their account on the site
 * (`CustomerThreadMessage`), and what was sent to them (`Message`: email,
 * and old WhatsApp sends kept as history). Not gated on MESSAGES: it is
 * history, and conversation rows exist only where the module ran.
 */

/** Where a timeline row is shown as coming from. */
export const TIMELINE_CHANNELS = [
    "WHATSAPP",
    "INSTAGRAM",
    "MESSENGER",
    "THREADS",
    "WEBCHAT",
    "WEBSITE",
    "EMAIL",
] as const;
export type TimelineChannel = (typeof TIMELINE_CHANNELS)[number];

export interface TimelineItem {
    /** `conversation` | `thread` | `message`: which store it came from. */
    source: "conversation" | "thread" | "message";
    id: string;
    channel: TimelineChannel;
    direction: "IN" | "OUT" | "NOTE";
    /** The send's status as last reported; null for a site thread's message. */
    status: string | null;
    /** A WhatsApp template's name, or an email's kind (INVOICE_SENT, …). */
    template: string | null;
    subject: string | null;
    /** Plain text; never an email's body (its subject says what it was). */
    body: string | null;
    /** The team member who wrote or sent it, by name. */
    author: string | null;
    at: Date;
}

export interface TimelinePage {
    items: TimelineItem[];
    /** Pass as `before` for the next older page; null at the start. */
    next: string | null;
}

export const TIMELINE_PAGE = 30;

/** A consent as the panel shows it. */
export interface ConsentView {
    status: "GRANTED" | "REVOKED";
    source: string | null;
    at: Date;
    /** The customer stopped it themselves: only they can turn it back on. */
    theirs: boolean;
}

export interface CustomerConsents {
    phone: string | null;
    /** Never a reserved placeholder. */
    email: string | null;
    channels: Record<ConsentChannel, ConsentView | null>;
    /** Kinds of switchable email they stopped (DEC-305), read only. */
    emailStops: { kind: string; emails: string; at: Date }[];
    /** `consent:write`. */
    canChange: boolean;
}

/**
 * Stops the customer made themselves: their site account's switch, Meta's
 * Stop on offers, and a complaint or hard bounce on an email. The team can
 * record a "no" any time, but never turns one of these back into a "yes"
 * (DEC-305's rule for email stops, applied to every channel).
 */
export const CUSTOMER_STOP_SOURCES: readonly string[] = [
    "site-account",
    "whatsapp_user_preferences",
    "email-complaint",
    "email-bounce",
];

/** Where a consent the team recorded says it came from. */
export const TEAM_CONSENT_SOURCE = "team";

const CURSOR = /^(\d{4}-\d\d-\d\dT[\d:.]+Z)\|([\w-]{1,64})$/;

export function timelineCursor(item: Pick<TimelineItem, "at" | "id">): string {
    return Buffer.from(`${item.at.toISOString()}|${item.id}`).toString(
        "base64url",
    );
}

function readCursor(before: string): { at: Date; id: string } {
    const m = CURSOR.exec(Buffer.from(before, "base64url").toString());
    const at = m ? new Date(m[1]) : null;
    if (!m || !at || Number.isNaN(at.getTime())) {
        throw new BadRequestException("That page of messages doesn't exist.");
    }
    return { at, id: m[2] };
}

interface Row extends Omit<TimelineItem, "author"> {
    authorUserId: string | null;
}

@Injectable()
export class CustomerMessagesService {
    async timeline(
        ctx: OrganizationContext,
        contactId: string,
        opts: { before?: string; channel?: string } = {},
    ): Promise<TimelinePage> {
        requireCustomerPower(ctx, "contact:read");
        authorize(ctx, "message:read");
        // An empty `?channel=` is every channel: "" is falsy below.
        const channel = opts.channel ?? null;
        if (
            channel &&
            !(TIMELINE_CHANNELS as readonly string[]).includes(channel)
        ) {
            throw new BadRequestException(`Unknown channel "${channel}"`);
        }
        const before = opts.before ? readCursor(opts.before) : null;
        await this.contact(ctx, contactId);

        const org = ctx.organizationId;
        const rows = await prisma.$queryRaw<Row[]>(Prisma.sql`
            SELECT * FROM (
                SELECT 'conversation' AS source, m.id, ch.kind::text AS channel,
                       m.direction::text AS direction, m.status::text AS status,
                       tpl.name AS template, NULL::text AS subject, m.body,
                       m."authorUserId", m."createdAt" AS at
                FROM "ConversationMessage" m
                JOIN "Conversation" c ON c.id = m."conversationId"
                JOIN "MessageChannel" ch ON ch.id = c."channelId"
                LEFT JOIN "WhatsAppTemplate" tpl ON tpl.id = m."templateId"
                WHERE c."organizationId" = ${org} AND c."contactId" = ${contactId}
                  AND m."organizationId" = ${org}
                UNION ALL
                SELECT 'thread', tm.id, 'WEBSITE',
                       CASE WHEN tm.author::text = 'CUSTOMER' THEN 'IN' ELSE 'OUT' END,
                       NULL, tm.event, NULL, tm.body, tm."authorUserId", tm."createdAt"
                FROM "CustomerThreadMessage" tm
                JOIN "CustomerThread" t ON t.id = tm."threadId"
                WHERE t."organizationId" = ${org} AND t."contactId" = ${contactId}
                UNION ALL
                SELECT 'message', msg.id, msg.channel, 'OUT',
                       coalesce(d.status, msg.status), msg.template, msg.subject,
                       CASE WHEN msg.channel = 'EMAIL' THEN NULL ELSE msg.body END,
                       msg."createdByUserId", msg."createdAt"
                FROM "Message" msg
                LEFT JOIN LATERAL (
                    SELECT status FROM "Delivery"
                    WHERE "messageId" = msg.id
                    ORDER BY "createdAt" DESC, id DESC LIMIT 1
                ) d ON true
                WHERE msg."organizationId" = ${org} AND msg."contactId" = ${contactId}
            ) x
            WHERE true
            ${channel ? Prisma.sql`AND x.channel = ${channel}` : Prisma.empty}
            ${
                before
                    ? Prisma.sql`AND (x.at, x.id) < (${before.at}, ${before.id})`
                    : Prisma.empty
            }
            ORDER BY x.at DESC, x.id DESC
            LIMIT ${TIMELINE_PAGE + 1}`);

        const page = rows.slice(0, TIMELINE_PAGE);
        const names = await this.names(page);
        return {
            items: page.map(({ authorUserId, ...r }) => ({
                ...r,
                author: authorUserId ? (names.get(authorUserId) ?? null) : null,
            })),
            next:
                rows.length > TIMELINE_PAGE
                    ? timelineCursor(page[page.length - 1])
                    : null,
        };
    }

    async consents(
        ctx: OrganizationContext,
        contactId: string,
    ): Promise<CustomerConsents> {
        authorize(ctx, "consent:read");
        const contact = await this.contact(ctx, contactId);
        const email = contactEmailForDisplay(contact.email);
        const [rows, stops] = await Promise.all([
            prisma.consent.findMany({
                where: { organizationId: ctx.organizationId, contactId },
                select: {
                    channel: true,
                    status: true,
                    source: true,
                    updatedAt: true,
                },
            }),
            email
                ? prisma.emailStop.findMany({
                      where: {
                          organizationId: ctx.organizationId,
                          address: stopAddress(email),
                      },
                      orderBy: { createdAt: "desc" },
                      select: { kind: true, createdAt: true },
                  })
                : [],
        ]);
        const channels = Object.fromEntries(
            CONSENT_CHANNELS.map((c) => {
                const row = rows.find((r) => r.channel === c);
                return [c, row ? consentView(row) : null];
            }),
        ) as Record<ConsentChannel, ConsentView | null>;
        return {
            phone: contact.phone,
            email,
            channels,
            emailStops: stops.map((s) => ({
                kind: s.kind,
                emails:
                    (STOP_WORDS as Partial<Record<string, string>>)[s.kind] ??
                    "these emails",
                at: s.createdAt,
            })),
            canChange: allows(ctx, "consent:write"),
        };
    }

    /**
     * The team records a yes or a no. A stop the customer made themselves
     * is never turned back on here (409): only they can.
     */
    async setConsent(
        ctx: OrganizationContext,
        contactId: string,
        input: { channel: string; status: string },
    ): Promise<CustomerConsents> {
        authorize(ctx, "consent:write");
        const channel = input.channel as ConsentChannel;
        if (!CONSENT_CHANNELS.includes(channel)) {
            throw new BadRequestException(`Unknown channel "${input.channel}"`);
        }
        const status = input.status;
        if (status !== "GRANTED" && status !== "REVOKED") {
            throw new BadRequestException(`Unknown answer "${input.status}"`);
        }
        await this.contact(ctx, contactId);
        await prisma.$transaction(async (tx) => {
            const current = await tx.consent.findUnique({
                where: { contactId_channel: { contactId, channel } },
                select: { status: true, source: true },
            });
            if (current?.status === status) return;
            if (
                status === "GRANTED" &&
                current?.status === "REVOKED" &&
                CUSTOMER_STOP_SOURCES.includes(current.source ?? "")
            ) {
                throw new ConflictException(
                    "They stopped these themselves. Only they can turn them back on.",
                );
            }
            await tx.consent.upsert({
                where: { contactId_channel: { contactId, channel } },
                create: {
                    organizationId: ctx.organizationId,
                    contactId,
                    channel,
                    status,
                    source: TEAM_CONSENT_SOURCE,
                },
                update: { status, source: TEAM_CONSENT_SOURCE },
            });
        });
        return this.consents(ctx, contactId);
    }

    private async contact(ctx: OrganizationContext, contactId: string) {
        const contact = await prisma.contact.findFirst({
            where: {
                id: contactId,
                organizationId: ctx.organizationId,
                removedAt: null,
            },
            select: { id: true, email: true, phone: true },
        });
        if (!contact) throw new NotFoundException("Customer not found");
        return contact;
    }

    private async names(rows: Row[]): Promise<Map<string, string>> {
        const ids = [
            ...new Set(rows.map((r) => r.authorUserId).filter(Boolean)),
        ] as string[];
        if (ids.length === 0) return new Map();
        const users = await prisma.user.findMany({
            where: { id: { in: ids } },
            select: { id: true, name: true },
        });
        return new Map(
            users.flatMap((u) => (u.name ? [[u.id, u.name] as const] : [])),
        );
    }
}

function consentView(row: {
    status: string;
    source: string | null;
    updatedAt: Date;
}): ConsentView {
    const status = row.status === "REVOKED" ? "REVOKED" : "GRANTED";
    return {
        status,
        source: row.source,
        at: row.updatedAt,
        theirs:
            status === "REVOKED" &&
            CUSTOMER_STOP_SOURCES.includes(row.source ?? ""),
    };
}

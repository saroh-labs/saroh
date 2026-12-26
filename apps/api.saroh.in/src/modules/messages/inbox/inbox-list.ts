import type { prisma } from "@saroh/database";
import { Prisma } from "@saroh/database";

import type { ConversationStatusWord, InboxChannel, InboxView } from "./dto";

/**
 * The inbox list (DEC-306 §1): the business's WhatsApp and website chat
 * conversations and its customers' site-account threads in one `UNION
 * ALL`, newest first,
 * keyset on `(lastMessageAt, id)` so a page never repeats or skips a row
 * while messages arrive. A site thread has no assignee or Done: it shows
 * under All and Not assigned while open, never under Mine or Done, and
 * only while the account area is on. Every branch filters by the business
 * itself, beside RLS.
 */

export interface InboxKey {
    kind: InboxChannel;
    id: string;
    contactId: string | null;
    lastMessageAt: Date;
}

export interface ListAsk {
    organizationId: string;
    userId: string;
    view: InboxView;
    status: ConversationStatusWord;
    channel: InboxChannel | null;
    siteThreads: boolean;
    after: { at: Date; id: string } | null;
    limit: number;
}

/** A row of the page, plus one more to say whether there is a next page. */
export async function listKeys(
    db: Pick<typeof prisma, "$queryRaw">,
    ask: ListAsk,
): Promise<InboxKey[]> {
    const org = ask.organizationId;
    // Conversations: WhatsApp and website chat, by their channel's kind.
    const whatsapp = ask.channel !== "SITE";
    const site =
        ask.siteThreads &&
        (ask.channel === null || ask.channel === "SITE") &&
        ask.status === "OPEN" &&
        ask.view !== "mine";
    if (!whatsapp && !site) return [];

    const conversations = Prisma.sql`
        SELECT ch.kind::text AS kind, c.id, c."contactId", c."lastMessageAt"
        FROM "Conversation" c
        JOIN "MessageChannel" ch
            ON ch.id = c."channelId"
            AND ch."organizationId" = c."organizationId"
        WHERE c."organizationId" = ${org}
            AND c.status::text = ${ask.status}
            ${
                ask.channel === null
                    ? Prisma.sql`AND ch.kind::text IN ('WHATSAPP', 'WEBCHAT')`
                    : Prisma.sql`AND ch.kind::text = ${ask.channel}`
            }
            ${
                ask.view === "mine"
                    ? Prisma.sql`AND c."assigneeUserId" = ${ask.userId}`
                    : ask.view === "unassigned"
                      ? Prisma.sql`AND c."assigneeUserId" IS NULL`
                      : Prisma.empty
            }`;
    const threads = Prisma.sql`
        SELECT 'SITE' AS kind, t.id, t."contactId", t."lastMessageAt"
        FROM "CustomerThread" t
        JOIN "Contact" ct
            ON ct.id = t."contactId"
            AND ct."organizationId" = t."organizationId"
            AND ct."mergedIntoId" IS NULL
        WHERE t."organizationId" = ${org}
            AND EXISTS (SELECT 1 FROM "CustomerThreadMessage" m WHERE m."threadId" = t.id)`;
    const union =
        whatsapp && site
            ? Prisma.sql`${conversations} UNION ALL ${threads}`
            : whatsapp
              ? conversations
              : threads;
    return db.$queryRaw<InboxKey[]>`
        SELECT kind, id, "contactId", "lastMessageAt" FROM (${union}) x
        ${
            ask.after
                ? Prisma.sql`WHERE ("lastMessageAt", id) < (${ask.after.at}, ${ask.after.id})`
                : Prisma.empty
        }
        ORDER BY "lastMessageAt" DESC, id DESC
        LIMIT ${ask.limit + 1}`;
}

/** The cursor a page hands out: its last row's key, opaque to the app. */
export function cursorOf(key: { lastMessageAt: Date; id: string }): string {
    return Buffer.from(
        JSON.stringify([key.lastMessageAt.toISOString(), key.id]),
    ).toString("base64url");
}

/** A cursor back to its key; null when it isn't one of ours. */
export function keyOfCursor(cursor: string): { at: Date; id: string } | null {
    try {
        const v: unknown = JSON.parse(
            Buffer.from(cursor, "base64url").toString("utf8"),
        );
        if (!Array.isArray(v) || v.length !== 2) return null;
        const [at, id] = v as unknown[];
        if (typeof at !== "string" || typeof id !== "string") return null;
        const date = new Date(at);
        return Number.isNaN(date.getTime()) || !/^[\w-]{1,60}$/.test(id)
            ? null
            : { at: date, id };
    } catch {
        return null;
    }
}

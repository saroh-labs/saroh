import type { prisma } from "@saroh/database";

/**
 * WhatsApp's customer service window (DEC-306): free text only within 24
 * hours of the customer's last message; after that, an approved template.
 */
export const REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;

/** When the window shuts; null when it is shut or never opened. */
export function windowClosesAt(
    lastInboundAt: Date | null,
    now: Date = new Date(),
): Date | null {
    if (!lastInboundAt) return null;
    const closes = new Date(lastInboundAt.getTime() + REPLY_WINDOW_MS);
    return closes > now ? closes : null;
}

/**
 * Open WhatsApp conversations with a customer message the team hasn't
 * opened since (`staffReadAt`): the Messages row's badge in the rail.
 */
export async function unreadConversationCount(
    db: Pick<typeof prisma, "$queryRaw">,
    organizationId: string,
): Promise<number> {
    const rows = await db.$queryRaw<[{ n: number }]>`
        SELECT COUNT(*)::int AS n FROM "Conversation"
        WHERE "organizationId" = ${organizationId}
            AND status = 'OPEN'
            AND "lastInboundAt" > COALESCE("staffReadAt", '-infinity'::timestamp)`;
    return rows[0].n;
}

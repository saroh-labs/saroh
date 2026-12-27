import type { Prisma } from "@saroh/database";

import { queueSend } from "../send/queue";
import { openState } from "./open-hours";

type Tx = Prisma.TransactionClient;

/** At most one away message per conversation in this long (WA16). */
export const AWAY_EVERY_MS = 12 * 60 * 60 * 1000;

/** WhatsApp's customer-service window: free text only inside it. */
const WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * The away message (WA16): a customer writes while the business is closed
 * (`open-hours.ts`), and it answers with the text set in Messages › Team
 * and alerts — at most once per 12 hours per conversation, and only while
 * the 24-hour window from their message is open (free text, never a
 * template). Queued through the outbox as source AWAY: it is the business's
 * automatic reply, not the team's, so the conversation stays unanswered.
 *
 * Inside the caller's transaction, with the conversation row locked, so a
 * burst of messages queues one. Returns whether it queued one.
 */
export async function queueAwayIfClosed(
    tx: Tx,
    organizationId: string,
    conversationId: string,
    /** When the customer's message was sent. */
    inboundAt: Date,
    now: Date = new Date(),
): Promise<boolean> {
    if (now.getTime() - inboundAt.getTime() >= WINDOW_MS) return false;
    const settings = await tx.messagesSettings.findUnique({
        where: { organizationId },
        select: { awayOn: true, awayMessage: true },
    });
    const body = settings?.awayOn ? settings.awayMessage?.trim() : null;
    if (!body) return false;
    const recent = await tx.conversationMessage.count({
        where: {
            organizationId,
            conversationId,
            source: "AWAY",
            createdAt: { gt: new Date(now.getTime() - AWAY_EVERY_MS) },
        },
    });
    if (recent > 0) return false;
    if ((await openState(tx, organizationId, now)).open) return false;

    const row = await tx.conversationMessage.create({
        data: {
            organizationId,
            conversationId,
            direction: "OUT",
            kind: "TEXT",
            body,
            status: "QUEUED",
            source: "AWAY",
            createdAt: now,
        },
        select: { id: true },
    });
    await tx.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: now },
    });
    await queueSend(tx, { organizationId, conversationMessageId: row.id });
    return true;
}

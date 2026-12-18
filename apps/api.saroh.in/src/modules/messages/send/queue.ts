import type { Prisma } from "@saroh/database";

/**
 * The outbox for every WhatsApp send (DEC-306 §3): a QUEUED
 * `ConversationMessage` and this job, on one transaction. Shared by the
 * inbox, automatic messages and broadcasts; it knows nothing of why a
 * message was written. The handler is `send.handler.ts`.
 */
export const MESSAGES_SEND_TYPE = "messages.send";

export interface MessagesSendPayload {
    conversationMessageId: string;
}

/** Queue one QUEUED message's send on the caller's transaction. */
export async function queueSend(
    tx: Pick<Prisma.TransactionClient, "job">,
    p: {
        organizationId: string;
        conversationMessageId: string;
        /** Not before: a broadcast paces its sends, a deferred one waits a day. */
        runAt?: Date;
    },
): Promise<void> {
    const payload: MessagesSendPayload = {
        conversationMessageId: p.conversationMessageId,
    };
    await tx.job.create({
        data: {
            organizationId: p.organizationId,
            type: MESSAGES_SEND_TYPE,
            payload: payload as unknown as Prisma.InputJsonObject,
            ...(p.runAt ? { runAt: p.runAt } : {}),
        },
        select: { id: true },
    });
}

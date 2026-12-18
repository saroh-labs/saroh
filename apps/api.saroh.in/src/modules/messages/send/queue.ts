import type { Prisma } from "@saroh/database";

/**
 * The outbox for every WhatsApp send (DEC-306 §3), apart from its handler
 * (`send.job.ts`) so a sender (broadcasts' deferral) can queue without a
 * cycle: a QUEUED `ConversationMessage` and its job on one transaction.
 */

/** The job that sends one QUEUED message to Meta (DEC-306, the outbox). */
export const MESSAGES_SEND_TYPE = "messages.send";

/** Meta busy or a network blip: a few tries on the default backoff, then FAILED. */
export const MESSAGES_SEND_ATTEMPTS = 5;

/**
 * Queue a send inside the caller's transaction: the QUEUED
 * `ConversationMessage` and its job land together or not at all.
 */
export async function queueSend(
    tx: Pick<Prisma.TransactionClient, "job">,
    input: {
        organizationId: string;
        conversationMessageId: string;
        /** Not before: a broadcast paces its sends, a deferred one waits a day. */
        runAt?: Date;
    },
): Promise<void> {
    await tx.job.create({
        data: {
            organizationId: input.organizationId,
            type: MESSAGES_SEND_TYPE,
            payload: { conversationMessageId: input.conversationMessageId },
            maxAttempts: MESSAGES_SEND_ATTEMPTS,
            ...(input.runAt ? { runAt: input.runAt } : {}),
        },
    });
}

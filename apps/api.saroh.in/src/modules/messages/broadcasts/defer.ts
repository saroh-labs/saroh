import { prisma } from "@saroh/database";

import { queueSend } from "../send/queue";

/**
 * Meta's 131049: it held back a marketing message because the person had
 * enough of them lately. Not the business's fault and not final, so a
 * broadcast tries that person once more a day later (DEC-306, U6).
 */
export const META_MARKETING_LIMIT = 131049;

/** Marks a recipient already given its second try. */
export const RETRIED_TOMORROW = "meta_limit_retry";
/** The second try was held back too: they are left out of this one. */
export const META_LIMIT = "meta_limit";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The FAILED broadcast message `messageId` (failed with 131049): a fresh
 * QUEUED copy and its send a day later, once per recipient. Outside a
 * broadcast, or on the second time, it does nothing more.
 */
export async function deferForMetaLimit(
    organizationId: string,
    messageId: string,
    now: Date = new Date(),
): Promise<void> {
    await prisma.$transaction(async (tx) => {
        const r = await tx.broadcastRecipient.findFirst({
            where: { organizationId, messageId },
            include: { message: true },
        });
        if (!r?.message) return;
        if (r.skipReason === RETRIED_TOMORROW) {
            await tx.broadcastRecipient.update({
                where: { id: r.id },
                data: { skipReason: META_LIMIT },
            });
            return;
        }
        const m = r.message;
        const again = await tx.conversationMessage.create({
            data: {
                organizationId,
                conversationId: m.conversationId,
                direction: "OUT",
                kind: m.kind,
                templateId: m.templateId,
                ...(m.variables === null ? {} : { variables: m.variables }),
                status: "QUEUED",
                source: "BROADCAST",
                createdAt: now,
            },
            select: { id: true },
        });
        await tx.broadcastRecipient.update({
            where: { id: r.id },
            data: { messageId: again.id, skipReason: RETRIED_TOMORROW },
        });
        await queueSend(tx, {
            organizationId,
            conversationMessageId: again.id,
            runAt: new Date(now.getTime() + DAY_MS),
        });
    });
}

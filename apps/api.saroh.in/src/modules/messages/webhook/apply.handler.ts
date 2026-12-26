import { Injectable, Logger } from "@nestjs/common";
import type { Job } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import type { FieldHandler } from "./fields";
import { FIELD_HANDLERS } from "./fields";

export { MESSAGES_WEBHOOK_TYPE } from "./inbox";

/**
 * `messages.webhook` (DEC-306): applies one stored change of a business's
 * webhook (`MessagingWebhookInbox`) by its field, in that business's
 * context. DONE once applied; a throw marks the row FAILED with the
 * error's name and the job retries on its long schedule (`RETRY_SCHEDULES`).
 */
@Injectable()
export class MessagesWebhookApplyHandler {
    private readonly logger = new Logger(MessagesWebhookApplyHandler.name);

    readonly handle = async (job: Job): Promise<void> => {
        const inboxId = (job.payload as { inboxId?: unknown } | null)?.inboxId;
        if (typeof inboxId !== "string" || !job.organizationId) {
            this.logger.warn(`messages.webhook job ${job.id} names no change`);
            return;
        }
        const organizationId = job.organizationId;
        await runInOrgContext(organizationId, async () => {
            const row = await prisma.messagingWebhookInbox.findFirst({
                where: { id: inboxId, organizationId },
                select: {
                    channelId: true,
                    field: true,
                    payload: true,
                    status: true,
                },
            });
            // Swept after its 7 days, or already applied by an earlier try.
            if (!row || row.status === "DONE") return;
            const apply = FIELD_HANDLERS[row.field] as FieldHandler | undefined;
            try {
                if (apply) {
                    await apply({
                        organizationId,
                        channelId: row.channelId,
                        value: row.payload,
                    });
                }
            } catch (error) {
                await prisma.messagingWebhookInbox.update({
                    where: { id: inboxId },
                    data: { status: "FAILED", error: errorName(error) },
                });
                throw error;
            }
            await prisma.messagingWebhookInbox.update({
                where: { id: inboxId },
                data: { status: "DONE", error: null },
            });
        });
    };
}

/** The error's class only: Meta's payload words never reach a log or a row. */
function errorName(error: unknown): string {
    return error instanceof Error ? error.name : "unknown error";
}

import { prisma } from "@saroh/database";

import { RETRY_SCHEDULES } from "../../jobs/job-queue.port";

/** The job that applies one stored change of a business's webhook (DEC-306). */
export const MESSAGES_WEBHOOK_TYPE = "messages.webhook";

/** The first run, then one per entry of its retry schedule: about 16 hours. */
export const MESSAGES_WEBHOOK_ATTEMPTS =
    (RETRY_SCHEDULES[MESSAGES_WEBHOOK_TYPE]?.length ?? 0) + 1;

/** Meta's `object` for WhatsApp; Instagram and Pages come with W4. */
export const WHATSAPP_SOURCE = "whatsapp_business_account";

/** The business channel a change belongs to. */
export interface ChannelHit {
    id: string;
    organizationId: string;
    status: string;
}

/**
 * The business's WhatsApp channel a change is for: by the number
 * (`metadata.phone_number_id`) when the change names one, else by the
 * account (`entry.id`, the WABA) for account and template fields. Reads
 * outside any business (a public webhook has none), so every business's
 * channels are seen.
 */
export async function channelFor(
    phoneNumberId: string,
    accountId: string,
): Promise<ChannelHit | null> {
    const select = { id: true, organizationId: true, status: true } as const;
    if (phoneNumberId) {
        return prisma.messageChannel.findUnique({
            where: {
                kind_externalId: {
                    kind: "WHATSAPP",
                    externalId: phoneNumberId,
                },
            },
            select,
        });
    }
    if (!accountId) return null;
    return prisma.messageChannel.findFirst({
        where: { kind: "WHATSAPP", accountId, status: { not: "DISCONNECTED" } },
        select,
        orderBy: { createdAt: "desc" },
    });
}

/**
 * Store one change and its job in one transaction, so a 200 to Meta always
 * means the change will be applied. Throws when it can't be stored: the
 * controller then answers 5xx and Meta sends it again.
 */
export async function storeChange(input: {
    channel: ChannelHit;
    source: string;
    field: string;
    value: unknown;
}): Promise<void> {
    const { channel } = input;
    await prisma.$transaction(async (tx) => {
        const row = await tx.messagingWebhookInbox.create({
            data: {
                organizationId: channel.organizationId,
                channelId: channel.id,
                source: input.source,
                field: input.field,
                payload: input.value ?? {},
            },
            select: { id: true },
        });
        await tx.job.create({
            data: {
                organizationId: channel.organizationId,
                type: MESSAGES_WEBHOOK_TYPE,
                payload: { inboxId: row.id },
                maxAttempts: MESSAGES_WEBHOOK_ATTEMPTS,
            },
        });
    });
}

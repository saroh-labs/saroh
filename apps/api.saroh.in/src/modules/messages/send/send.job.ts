import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import type { Job } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import { emitWebhook } from "../../outbound-webhooks/emitter";
import { isMetaError } from "../../social/meta/social-meta.port";
import { broadcastSendRefusal } from "../broadcasts/audience";
import { deferForMetaLimit, META_MARKETING_LIMIT } from "../broadcasts/defer";
import { CloudApiMarketingSender } from "../cloud-api-marketing-sender";
import type { MarketingSender } from "../marketing-sender.port";
import { MARKETING_SENDER } from "../marketing-sender.port";
import type { WaGraphPort } from "../meta/wa-graph.port";
import { WA_GRAPH } from "../meta/wa-graph.port";
import { connectedWhatsApp } from "../templates/whatsapp-channel";
import { fromStatuses } from "../webhook/status-rank";
import { templateSend } from "./template-params";

export { MESSAGES_SEND_ATTEMPTS, MESSAGES_SEND_TYPE, queueSend } from "./queue";

/** Meta's numeric code from a `SocialMetaError` detail ("400:131047/2494"); else null. */
export function metaCodeOf(detail: string): number | null {
    const m = /:(\d+)/.exec(detail);
    return m ? Number(m[1]) : null;
}

/**
 * Whether the chat's customer said no to WhatsApp, or to offers for a
 * marketing template: checked again just before a message leaves, as a
 * broadcast's is, so a Stop between writing and sending wins (DEC-306).
 */
async function stoppedSince(
    contactId: string | null,
    category: string | null,
): Promise<boolean> {
    if (!contactId) return false;
    const rows = await prisma.consent.findMany({
        where: {
            contactId,
            channel: { in: ["WHATSAPP", "WHATSAPP_MARKETING"] },
            status: "REVOKED",
        },
        select: { channel: true },
    });
    return rows.some(
        (r) =>
            r.channel === "WHATSAPP" ||
            (category === "MARKETING" && r.channel === "WHATSAPP_MARKETING"),
    );
}

/**
 * `messages.send`: loads the QUEUED message (TEXT, or TEMPLATE with its
 * variables), sends it on the business's number with its opened token, and
 * records Meta's wamid as SENT. A refusal is FAILED with Meta's numeric
 * code; Meta busy (or a network error) is tried again until the last
 * attempt, then FAILED too, so nothing stays QUEUED for ever. Statuses
 * only move forward (`status-rank.ts`): a webhook that got there first wins.
 */
@Injectable()
export class MessagesSendHandler {
    private readonly logger = new Logger(MessagesSendHandler.name);

    private readonly marketing: MarketingSender;

    constructor(
        @Inject(WA_GRAPH) private readonly graph: WaGraphPort,
        @Optional() @Inject(MARKETING_SENDER) marketing?: MarketingSender,
    ) {
        this.marketing = marketing ?? new CloudApiMarketingSender(graph);
    }

    readonly handle = async (job: Job): Promise<void> => {
        const id = (job.payload as { conversationMessageId?: unknown } | null)
            ?.conversationMessageId;
        const organizationId = job.organizationId;
        if (typeof id !== "string" || !organizationId) {
            this.logger.warn(`messages.send job ${job.id} names no message`);
            return;
        }
        await runInOrgContext(organizationId, async () => {
            const m = await prisma.conversationMessage.findFirst({
                where: { id, organizationId },
                select: {
                    kind: true,
                    direction: true,
                    status: true,
                    source: true,
                    body: true,
                    variables: true,
                    conversation: {
                        select: {
                            channelId: true,
                            externalUserId: true,
                            phone: true,
                            contactId: true,
                        },
                    },
                    template: {
                        select: {
                            name: true,
                            language: true,
                            components: true,
                            category: true,
                        },
                    },
                },
            });
            if (m?.direction !== "OUT" || m.status !== "QUEUED") return;
            if (m.source === "BROADCAST") {
                // A stop or a cancel since the list was made wins (DEC-306).
                const refused = await broadcastSendRefusal(organizationId, id);
                if (refused) {
                    await this.fail(organizationId, id, null);
                    await prisma.broadcastRecipient.updateMany({
                        where: { organizationId, messageId: id },
                        data: { skipReason: refused },
                    });
                    return;
                }
            } else if (
                await stoppedSince(
                    m.conversation.contactId,
                    m.template?.category ?? null,
                )
            ) {
                // They said no after it was written (a Stop): it never leaves.
                await this.fail(organizationId, id, null);
                return;
            }
            const channel = await connectedWhatsApp(organizationId);
            if (
                !channel?.externalId ||
                channel.id !== m.conversation.channelId ||
                (m.kind === "TEMPLATE" && !m.template) ||
                (m.kind !== "TEMPLATE" && m.kind !== "TEXT")
            ) {
                // Disconnected, or a template deleted since: nothing to retry.
                await this.fail(organizationId, id, null);
                return;
            }
            const to = m.conversation.phone
                ? m.conversation.phone.replace(/^\+/, "")
                : m.conversation.externalUserId;
            let sent: { messageId: string };
            try {
                if (m.template) {
                    const send = {
                        to,
                        name: m.template.name,
                        language: m.template.language,
                        components: templateSend(
                            m.template.components,
                            m.variables,
                        ),
                    };
                    // A broadcast's offer goes through the marketing seam (WA18).
                    sent =
                        m.source === "BROADCAST"
                            ? await this.marketing.send(
                                  channel.externalId,
                                  channel.token,
                                  send,
                              )
                            : await this.graph.sendTemplate(
                                  channel.externalId,
                                  channel.token,
                                  send,
                              );
                } else {
                    sent = await this.graph.sendText(
                        channel.externalId,
                        channel.token,
                        { to, body: m.body ?? "" },
                    );
                }
            } catch (error) {
                const code = isMetaError(error)
                    ? metaCodeOf(error.detail)
                    : null;
                // Meta's limit on offers to this person: try again tomorrow, once (U6).
                if (code === META_MARKETING_LIMIT && m.source === "BROADCAST") {
                    await this.fail(organizationId, id, code);
                    await deferForMetaLimit(organizationId, id);
                    return;
                }
                const busy =
                    !isMetaError(error) ||
                    error.kind === "retry" ||
                    error.kind === "limit";
                if (busy && job.attempts + 1 < job.maxAttempts) throw error;
                await this.fail(organizationId, id, code);
                this.logger.warn(
                    `messages.send ${id} failed: ${isMetaError(error) ? error.detail : error instanceof Error ? error.name : "error"}`,
                );
                return;
            }
            await this.move(organizationId, id, "SENT", {
                externalId: sent.messageId,
            });
        });
    };

    private fail(
        organizationId: string,
        id: string,
        errorCode: number | null,
    ): Promise<void> {
        return this.move(organizationId, id, "FAILED", { errorCode });
    }

    /**
     * Move the message forward only (`status-rank.ts`) and, when it moved,
     * tell the business's webhooks (`message.status_changed`, U11) on the
     * same transaction, so a retried job or a late webhook tells nobody twice.
     */
    private async move(
        organizationId: string,
        id: string,
        next: "SENT" | "FAILED",
        data: { externalId?: string; errorCode?: number | null },
    ): Promise<void> {
        await prisma.$transaction(async (tx) => {
            const moved = await tx.conversationMessage.updateManyAndReturn({
                where: { id, status: { in: fromStatuses(next) } },
                data: { status: next, ...data },
                select: { id: true },
            });
            for (const m of moved) {
                await emitWebhook(tx, {
                    organizationId,
                    type: "message.status_changed",
                    id: m.id,
                });
            }
        });
    }
}

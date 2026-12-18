import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import type { Job } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import { isMetaError } from "../../social/meta/social-meta.port";
import { deferForMetaLimit, META_MARKETING_LIMIT } from "../broadcasts/defer";
import { CloudApiMarketingSender } from "../cloud-api-marketing-sender";
import type { MarketingSender } from "../marketing-sender.port";
import { MARKETING_SENDER } from "../marketing-sender.port";
import type { WaGraphPort } from "../meta/wa-graph.port";
import { WA_GRAPH } from "../meta/wa-graph.port";
import { connectedWhatsApp } from "../templates/whatsapp-channel";
import { MESSAGES_SEND_TYPE } from "./queue";

export { MESSAGES_SEND_TYPE } from "./queue";

/**
 * `messages.send` (DEC-306 §3), shared by every sender: sends one QUEUED
 * `ConversationMessage` through the business's own number and records
 * Meta's wamid (SENT), or FAILED with Meta's numeric code only. A TEXT
 * sends its `body`; a TEMPLATE its template, with `variables` holding
 * Meta's send `components` as they go. Meta busy or rate-limited throws,
 * so the job retries; anything else Meta refuses is final.
 *
 * Minimal on purpose: the inbox unit (U5) owns this file at merge.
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
        if (typeof id !== "string" || !job.organizationId) {
            this.logger.warn(
                `${MESSAGES_SEND_TYPE} job ${job.id} names no message`,
            );
            return;
        }
        const organizationId = job.organizationId;
        await runInOrgContext(organizationId, async () => {
            const m = await prisma.conversationMessage.findFirst({
                where: { id, organizationId },
                include: {
                    conversation: {
                        select: { phone: true, externalUserId: true },
                    },
                    template: { select: { name: true, language: true } },
                },
            });
            // Sent by an earlier try, or gone with its conversation.
            if (m?.status !== "QUEUED") return;
            const channel = await connectedWhatsApp(organizationId);
            if (!channel?.externalId) return this.fail(id, null);
            const to =
                m.conversation.phone?.replace(/^\+/, "") ??
                m.conversation.externalUserId;
            let messageId: string;
            try {
                if (m.kind === "TEMPLATE" && m.template) {
                    const send = {
                        to,
                        name: m.template.name,
                        language: m.template.language,
                        components: Array.isArray(m.variables)
                            ? m.variables
                            : [],
                    };
                    // A broadcast's offer goes through the marketing seam (WA18).
                    ({ messageId } =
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
                              ));
                } else if (m.kind === "TEXT" && m.body) {
                    ({ messageId } = await this.graph.sendText(
                        channel.externalId,
                        channel.token,
                        { to, body: m.body },
                    ));
                } else {
                    return this.fail(id, null);
                }
            } catch (error) {
                const code = isMetaError(error) ? codeOf(error.detail) : null;
                // Meta's limit on offers to this person: try again tomorrow.
                if (code === META_MARKETING_LIMIT && m.source === "BROADCAST") {
                    await this.fail(id, code);
                    await deferForMetaLimit(organizationId, id);
                    return;
                }
                if (
                    isMetaError(error) &&
                    (error.kind === "retry" || error.kind === "limit")
                ) {
                    throw error;
                }
                this.logger.warn(
                    `messages_send_failed: ${isMetaError(error) ? error.detail : "error"}`,
                );
                return this.fail(id, code);
            }
            await prisma.conversationMessage.updateMany({
                where: { id, status: "QUEUED" },
                data: { status: "SENT", externalId: messageId },
            });
        });
    };

    private async fail(id: string, errorCode: number | null): Promise<void> {
        await prisma.conversationMessage.updateMany({
            where: { id, status: "QUEUED" },
            data: { status: "FAILED", errorCode },
        });
    }
}

/** Meta's code from a Graph error's "status:code/subcode" detail. */
export function codeOf(detail: string): number | null {
    const m = /^\d+:(\d+)/.exec(detail);
    return m ? Number(m[1]) : null;
}

import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import type { Job, Message } from "@saroh/database";
import { prisma } from "@saroh/database";

import { isKeysRefused } from "../../common/providers/provider-attention";
import { recordInvoiceSendFailed } from "../invoices/invoice-events";
import { IssuedInvoicePdf } from "../invoices/issued-invoice-pdf";
import type { EncryptedSecret } from "../payments/crypto";
import { decryptSecret } from "../payments/crypto";
import { stampConfirmedEmail } from "./confirmation-stamp";
import { emailReason } from "./customer-emails/reasons";
import { businessEmailBrand, frameBusinessEmail } from "./email-frame";
import { emailSender } from "./email-sender";
import type { StopKind } from "./email-stop";
import {
    emailStopSecret,
    isStopKind,
    stopHeaders,
    stopLinks,
    stopToken,
} from "./email-stop";
import { commsProviderWorks, flagCommsProvider } from "./provider-keys";
import type {
    CommsAttachment,
    CommsCredentials,
    CommsProvider,
    CommsProviderFactory,
} from "./providers/provider.port";
import {
    COMMS_PROVIDER_FACTORY,
    isCommsChannel,
    sendable,
} from "./providers/provider.port";
import {
    fillHowToPay,
    fillSecretLink,
    HOW_TO_PAY_SLOT,
    INVOICE_TEMPLATES,
    SECRET_LINK_SLOT,
} from "./transactional";

/** The `type` this handler is registered under (matches the send producer). */
export const MESSAGE_SEND_TYPE = "message.send";

/**
 * Payload the {@link CommunicationsService.sendMessage} enqueues inside the
 * message's transaction. Only the ids are load-bearing — the handler re-derives
 * everything else from the Delivery/Message/Provider so it never trusts stale
 * data.
 */
export interface MessageSendPayload {
    messageId: string;
    deliveryId: string;
    /**
     * A transactional message's secret link (an invoice's pay link, D17),
     * sealed with the credentials' key. It is opened only here, put into the
     * body where the stored one has the slot, and never logged or written
     * back.
     */
    link?: EncryptedSecret;
    /**
     * A renewal's "How to pay us" lines (DEC-178), as JSON, sealed as the
     * link is: put into the body where the stored one has
     * `HOW_TO_PAY_SLOT`, never logged or written back.
     */
    howToPay?: EncryptedSecret;
    /**
     * Send the invoice's PDF with it (DEC-083): the message's own invoice,
     * drawn here at send time and never stored. Only where the provider
     * takes attachments; otherwise, or if it can't be drawn, the email goes
     * with its link alone.
     */
    attach?: typeof INVOICE_PDF_ATTACHMENT;
    /**
     * The switch a switchable email sits behind (DEC-305): it goes with a
     * "Stop these emails" link and `List-Unsubscribe` headers for it.
     */
    stop?: StopKind;
}

/** The sealed "How to pay us" lines, opened: strings only, or none. */
function howToPayLinesOf(json: string): string[] {
    try {
        const parsed: unknown = JSON.parse(json);
        return Array.isArray(parsed)
            ? parsed.filter(
                  (l): l is string => typeof l === "string" && l !== "",
              )
            : [];
    } catch {
        return [];
    }
}

/** The one attachment a message can ask for: its invoice's PDF. */
export const INVOICE_PDF_ATTACHMENT = "INVOICE_PDF";

/**
 * The largest PDF sent as an attachment. The paper is a few hundred KB at
 * most (its logo is capped at 2 MB by `invoice-pdf-logo.ts`); past this,
 * the email goes with its link alone rather than risk a provider's or an
 * inbox's limit.
 */
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

/** Delivery states that are terminal-success — a re-run must NOT re-send. */
const SENT_STATES = new Set(["SENT", "DELIVERED"]);

/**
 * A delivery withdrawn before its provider accepted it: a review invitation
 * resent while an earlier send was queued or retrying (its token rotated, so
 * the earlier link no longer works). The job skips it.
 */
export const CANCELLED_DELIVERY = "CANCELLED";

/**
 * A 2-hour reminder is queued with over an hour left (`remindersDue`), so
 * one retried past that hour could arrive after the booking began. The
 * day-before one has over 3 hours: longer than every retry.
 */
function lateReminder(message: Message): boolean {
    return (
        message.template === "BOOKING_REMINDER_SOON" &&
        Date.now() - message.createdAt.getTime() >= 60 * 60 * 1000
    );
}

/**
 * Consumer for the `message.send` job (S6-001): take a QUEUED Delivery and hand
 * its Message to the org's connected provider, then record the outcome for the
 * auditable lifecycle.
 *
 * Delivery is AT-LEAST-ONCE (the job worker may run this more than once), so the
 * handler is idempotent by construction:
 *
 *  - It loads the Delivery FIRST and short-circuits to a no-op if it is already
 *    SENT/DELIVERED — a re-run of the same job never double-sends.
 *  - On a provider success it flips the Delivery QUEUED → SENT (+
 *    providerMessageId, attempts++) and the Message → SENT.
 *  - On a provider failure it records the Delivery FAILED (+ sanitized error,
 *    attempts++) and the Message → FAILED, then RE-THROWS so the durable worker
 *    retries with backoff; the SENT guard keeps a later success from being
 *    undone and keeps a completed send from re-firing.
 *  - Once a booking or order confirmation is accepted, the contact's email
 *    is stamped verified when they made it online with that email (A14,
 *    DEC-049, `confirmation-stamp.ts`). Only after a success: a failed send
 *    stamps nothing.
 *
 * SECURITY: credentials are decrypted in-memory ONLY at the instant of the
 * provider call and never logged; provider errors are already sanitized by the
 * adapters (HTTP status only), so the stored `error` never carries secrets.
 */
@Injectable()
export class MessageSendHandler {
    private readonly logger = new Logger(MessageSendHandler.name);

    constructor(
        @Inject(COMMS_PROVIDER_FACTORY)
        private readonly factory: CommsProviderFactory,
        // The invoice PDF for an invoice email (DEC-083); absent where a
        // test builds the handler by hand, and then nothing is attached.
        @Optional() private readonly invoicePdfs?: IssuedInvoicePdf,
    ) {}

    /** Bound {@link JobHandler} to register with the {@link JobHandlerRegistry}. */
    readonly handle = async (job: Job): Promise<void> => {
        const { messageId, deliveryId, link, howToPay, attach, stop } =
            job.payload as unknown as MessageSendPayload;

        const delivery = await prisma.delivery.findUnique({
            where: { id: deliveryId },
        });
        if (!delivery) {
            // The delivery vanished (message deleted before the job ran).
            // Nothing to send — complete as a no-op rather than retry forever.
            this.logger.warn(
                `message.send: delivery ${deliveryId} not found; completing as no-op.`,
            );
            return;
        }

        // Idempotency: an already-sent delivery is a no-op. A re-run of the same
        // at-least-once job must never hand the same message to the provider
        // twice.
        if (SENT_STATES.has(delivery.status)) {
            this.logger.log(
                `message.send: delivery ${deliveryId} already ${delivery.status}; skipping.`,
            );
            return;
        }
        // Withdrawn before it went (a review invitation resent: its old
        // link no longer works), so it never goes.
        if (delivery.status === CANCELLED_DELIVERY) {
            this.logger.log(
                `message.send: delivery ${deliveryId} was cancelled; skipping.`,
            );
            return;
        }

        const message = await prisma.message.findUnique({
            where: { id: messageId },
        });
        if (!message) {
            this.logger.warn(
                `message.send: message ${messageId} not found; completing as no-op.`,
            );
            return;
        }

        if (lateReminder(message) || (await this.staleInvoiceEmail(message))) {
            this.logger.log(
                `message.send: message ${message.id} is no longer true (invoice settled or sent again, or a reminder too late); skipping.`,
            );
            await prisma.delivery.update({
                where: { id: delivery.id },
                data: { status: CANCELLED_DELIVERY },
            });
            await prisma.message.update({
                where: { id: message.id },
                data: { status: CANCELLED_DELIVERY },
            });
            return;
        }

        if (!isCommsChannel(message.channel)) {
            await this.recordFailure(
                delivery.id,
                message.id,
                `unsupported channel "${message.channel}"`,
            );
            return;
        }

        const providerRow = await prisma.communicationProvider.findUnique({
            where: {
                organizationId_channel: {
                    organizationId: message.organizationId,
                    channel: message.channel,
                },
            },
        });
        if (!providerRow || !sendable(providerRow)) {
            await this.recordFailure(
                delivery.id,
                message.id,
                "no connected provider for channel",
            );
            return;
        }

        // A body waiting for its secret link goes nowhere without it.
        let body = message.body;
        if (body.includes(SECRET_LINK_SLOT)) {
            if (!link) {
                await this.recordFailure(
                    delivery.id,
                    message.id,
                    "secret link missing",
                );
                return;
            }
            body = fillSecretLink(body, decryptSecret(link));
        }
        // A renewal's "How to pay us" lines: none, and it goes nowhere.
        if (body.includes(HOW_TO_PAY_SLOT)) {
            const lines = howToPay
                ? howToPayLinesOf(decryptSecret(howToPay))
                : [];
            if (lines.length === 0) {
                await this.recordFailure(
                    delivery.id,
                    message.id,
                    "how to pay missing",
                );
                return;
            }
            body = fillHowToPay(body, lines);
        }
        // Saroh's automatic emails go out in the business's frame (ADR-012);
        // a message a person typed goes as typed. The stored body stays the
        // bare email, so what the app shows is unchanged.
        let text: string | undefined;
        const stopAt =
            message.channel === "EMAIL" && isStopKind(stop)
                ? this.stopAt(message, stop)
                : null;
        if (message.channel === "EMAIL" && message.template) {
            const framed = await this.framed(message, body, stopAt?.page);
            body = framed.html;
            text = framed.text;
        }

        const credentials = this.openCredentials(providerRow);
        const provider = this.factory.get(
            message.channel,
            providerRow.provider,
        );

        const attachments =
            attach === INVOICE_PDF_ATTACHMENT
                ? await this.invoicePdf(message, provider, providerRow.provider)
                : [];

        // Who the email says it is from, and where replies go (ADR-012).
        const sender =
            message.channel === "EMAIL"
                ? await emailSender(message.organizationId)
                : null;

        try {
            const { providerMessageId } = await provider.send({
                to: message.toAddress,
                from: providerRow.fromAddress ?? undefined,
                ...(sender?.fromName ? { fromName: sender.fromName } : {}),
                ...(sender?.replyTo ? { replyTo: sender.replyTo } : {}),
                subject: message.subject ?? undefined,
                body,
                ...(text ? { text } : {}),
                credentials,
                ...(attachments.length > 0 ? { attachments } : {}),
                ...(stopAt?.oneClick &&
                provider.takesHeaders?.(providerRow.provider)
                    ? { headers: stopHeaders(stopAt) }
                    : {}),
            });

            await prisma.delivery.update({
                where: { id: delivery.id },
                data: {
                    status: "SENT",
                    providerMessageId,
                    error: null,
                    attempts: { increment: 1 },
                },
            });
            await prisma.message.update({
                where: { id: message.id },
                data: { status: "SENT" },
            });
        } catch (err) {
            // Adapter errors are already sanitized (HTTP status only). Record
            // the failure, then re-throw so the worker retries with backoff.
            const reason = err instanceof Error ? err.message : "send failed";
            // Only the last attempt is a failed send on an invoice's
            // history: an earlier one may yet go.
            await this.recordFailure(
                delivery.id,
                message.id,
                reason,
                job.attempts + 1 >= job.maxAttempts,
            );
            // The provider refused the keys: the connection needs attention
            // and the team hears of it once (UX-012).
            if (isKeysRefused(err)) await this.flag(providerRow);
            throw err;
        }

        // Accepted on a connection flagged as refused: it works again, and
        // the team hears so once (#555). Never throws.
        if (providerRow.attentionAt) await commsProviderWorks(providerRow);
        await this.stamp(message);
    };

    /**
     * An invoice's bill or reminder, retried after it stopped being true:
     * the invoice was paid, voided or credited, or sent again since (which
     * replaced the link in this one). A receipt is never stale.
     */
    private async staleInvoiceEmail(message: Message): Promise<boolean> {
        if (
            !message.invoiceId ||
            !INVOICE_TEMPLATES.some((t) => t === message.template)
        ) {
            return false;
        }
        const invoice = await prisma.invoice.findUnique({
            where: { id: message.invoiceId },
            select: { status: true },
        });
        if (invoice?.status !== "ISSUED") return true;
        const newer = await prisma.message.count({
            where: {
                organizationId: message.organizationId,
                invoiceId: message.invoiceId,
                template: { in: [...INVOICE_TEMPLATES] },
                createdAt: { gt: message.createdAt },
                status: { notIn: ["FAILED", CANCELLED_DELIVERY] },
            },
        });
        return newer > 0;
    }

    /**
     * A switchable email's stop links (DEC-305); null, logged, with no
     * secret set: the email then goes without them, never held back.
     */
    private stopAt(
        message: Pick<Message, "id" | "organizationId">,
        kind: StopKind,
    ): ReturnType<typeof stopLinks> | null {
        const secret = emailStopSecret();
        if (!secret) {
            this.logger.warn(
                `message.send: EMAIL_STOP_SECRET is not set; message ${message.id} goes without a stop link.`,
            );
            return null;
        }
        return stopLinks(
            stopToken(secret, {
                organizationId: message.organizationId,
                messageId: message.id,
                kind,
            }),
        );
    }

    /**
     * The body in the business's frame, with why they got it and, on a
     * switchable email, its stop link; on any failure, the bare body.
     */
    private async framed(
        message: Message,
        body: string,
        stopUrl?: string,
    ): Promise<{ html: string; text?: string }> {
        try {
            const framing = await businessEmailBrand(
                prisma,
                message.organizationId,
            );
            const reason = emailReason(
                message.template ?? "",
                framing.brand.name,
            );
            return frameBusinessEmail(framing, message.subject ?? "", body, {
                ...(reason ? { reason } : {}),
                ...(stopUrl ? { stopUrl } : {}),
            });
        } catch (err) {
            // Never hold an email back for its frame.
            this.logger.warn(
                `message.send: frame failed for message ${message.id}: ${err instanceof Error ? err.message : "unknown"}`,
            );
            return { html: body };
        }
    }

    /** Mark the connection as needing attention; a failure here is only logged. */
    private async flag(
        row: Parameters<typeof flagCommsProvider>[0],
    ): Promise<void> {
        try {
            await flagCommsProvider(row);
        } catch (err) {
            this.logger.warn(
                `message.send: could not mark provider ${row.id} as needing attention (${
                    err instanceof Error ? err.message : "unknown"
                })`,
            );
        }
    }

    /**
     * The email went: a confirmation proves the address (A14). The send is
     * done either way, so a failure here is logged, never retried into a
     * second email.
     */
    private async stamp(message: Message): Promise<void> {
        try {
            await stampConfirmedEmail(prisma, message, new Date());
        } catch (err) {
            this.logger.warn(
                `message.send: message ${message.id} sent; its confirmation stamp failed (${
                    err instanceof Error ? err.message : "unknown"
                })`,
            );
        }
    }

    /**
     * The invoice's PDF for its email (DEC-083), or nothing. Nothing when
     * the provider doesn't take attachments (SMTP and SendGrid relays; see
     * `email.provider.ts`), the invoice can't be drawn (gone, a draft, void)
     * or the drawing fails or comes out too large: the email then goes as
     * it always did, with its link to the invoice, and is never failed for
     * the file. Drawn again on a retry; never stored.
     */
    private async invoicePdf(
        message: Pick<Message, "id" | "organizationId" | "invoiceId">,
        provider: CommsProvider,
        providerName: string,
    ): Promise<CommsAttachment[]> {
        if (!message.invoiceId || !this.invoicePdfs) return [];
        if (!provider.takesAttachments?.(providerName)) return [];
        try {
            const pdf = await this.invoicePdfs.draw(
                message.organizationId,
                message.invoiceId,
            );
            if (!pdf) return [];
            if (pdf.file.length > MAX_ATTACHMENT_BYTES) {
                this.logger.warn(
                    `message.send: message ${message.id}'s invoice PDF is ${pdf.file.length} bytes; sent with its link alone.`,
                );
                return [];
            }
            return [
                {
                    fileName: pdf.fileName,
                    contentType: "application/pdf",
                    content: pdf.file,
                },
            ];
        } catch (err) {
            this.logger.warn(
                `message.send: message ${message.id}'s invoice PDF couldn't be drawn (${
                    err instanceof Error ? err.message : "unknown"
                }); sent with its link alone.`,
            );
            return [];
        }
    }

    /** Mark the Delivery FAILED (+ sanitized error, attempts++) and Message FAILED. */
    private async recordFailure(
        deliveryId: string,
        messageId: string,
        error: string,
        // Nothing will try it again (U9 #1140): an invoice's email is
        // then a failed send on its history.
        final = true,
    ): Promise<void> {
        await prisma.delivery.update({
            where: { id: deliveryId },
            data: {
                status: "FAILED",
                error,
                attempts: { increment: 1 },
            },
        });
        await prisma.message.update({
            where: { id: messageId },
            data: { status: "FAILED" },
        });
        if (final) await this.invoiceSendFailed(messageId);
    }

    /** An invoice email failed for good: told on its history, never thrown. */
    private async invoiceSendFailed(messageId: string): Promise<void> {
        try {
            await recordInvoiceSendFailed(messageId);
        } catch (err) {
            this.logger.warn(
                `message.send: message ${messageId}'s failed send couldn't be written on its invoice (${
                    err instanceof Error ? err.message : "unknown"
                })`,
            );
        }
    }

    private openCredentials(row: SealedCredentials): CommsCredentials {
        return openCommsCredentials(row);
    }
}

interface SealedCredentials {
    encryptedCredentials: string;
    credentialsIv: string;
    credentialsAuthTag: string;
}

/**
 * Decrypt the org's sealed credential blob into an in-memory string map, at
 * the moment of a provider call only; never logged.
 */
export function openCommsCredentials(row: SealedCredentials): CommsCredentials {
    const json = decryptSecret({
        ciphertext: row.encryptedCredentials,
        iv: row.credentialsIv,
        authTag: row.credentialsAuthTag,
    });
    return JSON.parse(json) as CommsCredentials;
}

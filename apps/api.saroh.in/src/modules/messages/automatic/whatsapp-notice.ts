import { Logger } from "@nestjs/common";
import type { Prisma } from "@saroh/database";

import type {
    InvoiceTemplate,
    NoticeTemplate,
} from "../../communications/transactional";
import { isNoticeTemplate } from "../../communications/transactional";
import { stoppedNumbers } from "../opt-in-consent";
import { queueSend } from "../send/send.job";
import type { DetailKey } from "./notice-details";
import {
    noticeDetails,
    rowOfNotice,
    sendComponents,
    templateSlots,
} from "./notice-details";

type Tx = Prisma.TransactionClient;

/** Why a notice didn't go on WhatsApp; logged, never shown to the customer. */
export type WhatsAppSkip =
    | "not_connected"
    | "template_not_approved"
    | "template_paused"
    | "no_phone"
    | "no_consent"
    /** Someone else stopped WhatsApp on this same number. */
    | "stopped_number"
    /** A number nobody has proven has had its share today. */
    | "unproven_limit"
    | "missing_detail";

export type WhatsAppNoticeOutcome =
    | { queued: string }
    | { skipped: WhatsAppSkip }
    /** The row isn't on WhatsApp: nothing to say. */
    | null;

const logger = new Logger("WhatsAppNotice");

const E164 = /^\+\d{8,15}$/;

/**
 * Notices a day to a number its customer typed but never proved (DEC-319):
 * it may be a stranger's, put there to have the business message them.
 */
export const UNPROVEN_NOTICES_PER_DAY = 5;

/**
 * The WhatsApp leg of a customer notice (WA5, U7), beside its email, on the
 * `customer.notify` transaction. Goes only when the notice's row is on in
 * Automatic messages, its template is APPROVED, UTILITY and not paused on
 * the connected number, the contact has an E.164 phone, and they said yes
 * to WhatsApp (`Consent(WHATSAPP)=GRANTED`, DEC-306). Then: a QUEUED
 * TEMPLATE message on their conversation (made, keyed by the number's
 * wa_id, when there is none) and the `messages.send` job. `noticeKey`
 * makes it once per notice and contact. Never throws on a skip.
 */
export async function queueWhatsAppNotice(
    tx: Tx,
    n: {
        organizationId: string;
        kind: NoticeTemplate | InvoiceTemplate;
        /** The row, when the kind isn't a notice's (an invoice's, DEC-314). */
        rowKey?: string;
        eventKey: string;
        contactId: string;
        names: { business: string; firstName: string | null };
        sentence: string;
        vars: unknown;
        /** The way back to it on the business's site, read only if a blank wants it. */
        link: () => Promise<string | null>;
        now: Date;
    },
): Promise<WhatsAppNoticeOutcome> {
    const rowKey =
        n.rowKey ?? (isNoticeTemplate(n.kind) ? rowOfNotice(n.kind) : null);
    if (!rowKey) return null;
    const notice = await tx.whatsAppNotice.findUnique({
        where: {
            organizationId_rowKey: { organizationId: n.organizationId, rowKey },
        },
        include: { template: true },
    });
    if (!notice?.enabled) return null;
    const skip = (reason: WhatsAppSkip): WhatsAppNoticeOutcome => {
        logger.log(
            `wa_notice_skipped: reason=${reason} org=${n.organizationId} row=${rowKey}`,
        );
        return { skipped: reason };
    };

    const channel = await tx.messageChannel.findFirst({
        where: {
            organizationId: n.organizationId,
            kind: "WHATSAPP",
            status: { in: ["CONNECTED", "ATTENTION"] },
        },
        select: { id: true },
    });
    if (!channel) return skip("not_connected");
    const t = notice.template;
    const slots = templateSlots(t.components);
    if (
        t.channelId !== channel.id ||
        t.status !== "APPROVED" ||
        t.category !== "UTILITY" ||
        !slots
    ) {
        return skip("template_not_approved");
    }
    if (t.pausedUntil && t.pausedUntil > n.now) return skip("template_paused");

    const contact = await tx.contact.findFirst({
        where: { id: n.contactId, organizationId: n.organizationId },
        select: { phone: true, phoneTrusted: true },
    });
    const phone = contact?.phone ?? "";
    if (!E164.test(phone)) return skip("no_phone");
    const consent = await tx.consent.findUnique({
        where: {
            contactId_channel: { contactId: n.contactId, channel: "WHATSAPP" },
        },
        select: { status: true },
    });
    if (consent?.status !== "GRANTED") return skip("no_consent");
    if (!contact?.phoneTrusted) {
        const stopped = await stoppedNumbers(tx, n.organizationId);
        if (stopped(phone)) return skip("stopped_number");
        const today = await tx.conversationMessage.count({
            where: {
                organizationId: n.organizationId,
                direction: "OUT",
                source: "NOTICE",
                createdAt: { gt: new Date(n.now.getTime() - 86_400_000) },
                conversation: { channelId: channel.id, phone },
            },
        });
        if (today >= UNPROVEN_NOTICES_PER_DAY) return skip("unproven_limit");
    }

    const map = (notice.variables ?? {}) as Record<string, string>;
    const wantsLink = Object.values(map).includes("link" satisfies DetailKey);
    const filled = sendComponents(
        slots,
        map,
        noticeDetails(n, wantsLink ? await n.link() : null),
    );
    if ("missing" in filled) return skip("missing_detail");

    const conversationId = await conversationFor(tx, {
        organizationId: n.organizationId,
        channelId: channel.id,
        contactId: n.contactId,
        phone,
        now: n.now,
    });
    const noticeKey = `${n.eventKey}:${n.contactId}`;
    const created = await tx.conversationMessage.createManyAndReturn({
        data: [
            {
                organizationId: n.organizationId,
                conversationId,
                direction: "OUT",
                kind: "TEMPLATE",
                templateId: t.id,
                variables: filled.components as Prisma.InputJsonArray,
                status: "QUEUED",
                source: "NOTICE",
                noticeKey,
                createdAt: n.now,
            },
        ],
        skipDuplicates: true,
        select: { id: true },
    });
    // Already written for this notice and contact: it goes once.
    if (created.length === 0) return null;
    await queueSend(tx, {
        organizationId: n.organizationId,
        conversationMessageId: created[0].id,
    });
    return { queued: created[0].id };
}

/**
 * The contact's WhatsApp conversation on this number: the one with their
 * own number (linked to them if it was linked to nobody), else a new one
 * keyed by wa_id. Never a chat merely linked to them: "Who is this?" may
 * have linked a chat from another number, and a send goes to the chat's
 * number, so it would reach someone else.
 */
export async function conversationFor(
    tx: Tx,
    p: {
        organizationId: string;
        channelId: string;
        contactId: string;
        phone: string;
        now: Date;
    },
): Promise<string> {
    const waId = p.phone.slice(1);
    const found = await tx.conversation.findFirst({
        where: {
            organizationId: p.organizationId,
            channelId: p.channelId,
            OR: [{ phone: p.phone }, { externalUserId: waId }],
        },
        orderBy: [{ lastMessageAt: "desc" }],
        select: { id: true, contactId: true },
    });
    if (found) {
        await tx.conversation.update({
            where: { id: found.id },
            data: {
                lastMessageAt: p.now,
                ...(found.contactId ? {} : { contactId: p.contactId }),
            },
        });
        return found.id;
    }
    const made = await tx.conversation.upsert({
        where: {
            channelId_externalUserId: {
                channelId: p.channelId,
                externalUserId: waId,
            },
        },
        create: {
            organizationId: p.organizationId,
            channelId: p.channelId,
            externalUserId: waId,
            phone: p.phone,
            contactId: p.contactId,
            lastMessageAt: p.now,
        },
        update: { lastMessageAt: p.now },
        select: { id: true },
    });
    return made.id;
}

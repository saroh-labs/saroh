import {
    ConflictException,
    UnprocessableEntityException,
} from "@nestjs/common";
import type { MessageView, SendMessageBody } from "@saroh/api-contract";
import { E164 } from "@saroh/api-contract";
import type { ConversationMessage, Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";

import { invalid, notFound } from "../../public-api/v1-support";
import type { Slot } from "../automatic/notice-details";
import { templateSlots } from "../automatic/notice-details";
import { conversationFor } from "../automatic/whatsapp-notice";
import { stoppedNumbers } from "../opt-in-consent";
import { queueSend } from "../send/queue";

/**
 * `/v1/messages` (DEC-306, U11): a WhatsApp message sent from the business's
 * own number by its software, and any message read back by id. Everything is
 * looked up inside the key's business only: a customer, a template or a
 * message of another business is "not found". A send goes through the same
 * outbox as the inbox (`queueSend`), so it shows in Messages like any other.
 *
 * The rules are the inbox's: an approved template only to a customer who
 * said yes to WhatsApp (and not no to offers, for a marketing one); free
 * text only inside the 24 hours after the person last wrote.
 */

const WINDOW_MS = 24 * 60 * 60 * 1000;

const unprocessable = (message: string) =>
    new UnprocessableEntityException({
        error: { code: "unprocessable", message },
    });

const notConnected = () =>
    new ConflictException({
        error: {
            code: "conflict",
            message:
                "The business has no WhatsApp number connected. Connect one in Messages first.",
        },
    });

type Tx = Prisma.TransactionClient;

/** Sends `body` for the business; answers the queued message. */
export async function sendFromApi(
    organizationId: string,
    body: SendMessageBody,
    now = new Date(),
): Promise<MessageView> {
    const id = await prisma.$transaction(async (tx) => {
        const channel = await tx.messageChannel.findFirst({
            where: {
                organizationId,
                kind: "WHATSAPP",
                // As the sender reads it (`connectedWhatsApp`).
                status: { not: "DISCONNECTED" },
                externalId: { not: null },
                accountId: { not: null },
                tokenCiphertext: { not: null },
            },
            select: { id: true },
        });
        if (!channel) throw notConnected();

        const person = await personOf(tx, organizationId, body);
        // The chat with their own number only: a send goes to the chat's number.
        const conversation = await tx.conversation.findFirst({
            where: {
                organizationId,
                channelId: channel.id,
                OR: [
                    { phone: person.phone },
                    { externalUserId: person.phone.slice(1) },
                ],
            },
            orderBy: [{ lastInboundAt: { sort: "desc", nulls: "last" } }],
            select: { id: true, lastInboundAt: true, contactId: true },
        });

        if (body.text !== undefined) {
            const open =
                conversation?.lastInboundAt &&
                now.getTime() - conversation.lastInboundAt.getTime() <
                    WINDOW_MS;
            if (!conversation || !open) {
                throw unprocessable(
                    "Free text can only go within 24 hours of the person's last message. Send an approved template instead.",
                );
            }
            const who = person.contactId ?? conversation.contactId;
            if (who && (await whatsAppStopped(tx, who))) {
                throw unprocessable(
                    "The customer has asked for no WhatsApp messages from the business.",
                );
            }
            await tx.conversation.update({
                where: { id: conversation.id },
                data: { lastMessageAt: now, firstUnansweredAt: null },
            });
            return queued(tx, {
                organizationId,
                conversationId: conversation.id,
                kind: "TEXT",
                body: body.text,
                createdAt: now,
            });
        }

        const t = body.template;
        if (!t) throw invalid("Send a template, or text");
        if (!person.contactId) {
            throw unprocessable(
                "Nobody with this number has said yes to WhatsApp messages from the business.",
            );
        }
        const template = await templateFor(tx, channel.id, t, now);
        await requireConsent(tx, person.contactId, template.category);
        const components = componentsOf(template.slots, t.variables ?? {});
        const conversationId = await conversationFor(tx, {
            organizationId,
            channelId: channel.id,
            contactId: person.contactId,
            phone: person.phone,
            now,
        });
        return queued(tx, {
            organizationId,
            conversationId,
            kind: "TEMPLATE",
            templateId: template.id,
            variables: components,
            createdAt: now,
        });
    });
    const view = await messageById(organizationId, id);
    if (!view) throw notFound("message");
    return view;
}

/** Who it goes to: the business's own customer, or a number (linked when exactly one customer has it). */
async function personOf(
    tx: Tx,
    organizationId: string,
    body: SendMessageBody,
): Promise<{ contactId: string | null; phone: string }> {
    if (body.customerId !== undefined) {
        const contact = await tx.contact.findFirst({
            where: {
                id: body.customerId,
                organizationId,
                mergedIntoId: null,
                removedAt: null,
            },
            select: { id: true, phone: true },
        });
        if (!contact) throw notFound("customer");
        if (!contact.phone || !E164.test(contact.phone)) {
            throw unprocessable("The customer has no WhatsApp number on file.");
        }
        return { contactId: contact.id, phone: contact.phone };
    }
    const phone = body.phone;
    if (!phone) throw invalid("Name who it goes to: customerId, or phone");
    const rows = await tx.contact.findMany({
        where: { organizationId, phone, mergedIntoId: null, removedAt: null },
        select: { id: true },
        take: 2,
    });
    return { contactId: rows.length === 1 ? rows[0].id : null, phone };
}

/** The approved, unpaused template by name (and language) on this number. */
async function templateFor(
    tx: Tx,
    channelId: string,
    t: NonNullable<SendMessageBody["template"]>,
    now: Date,
): Promise<{ id: string; category: string; slots: Slot[] }> {
    const found = await tx.whatsAppTemplate.findMany({
        where: {
            channelId,
            name: t.name,
            status: "APPROVED",
            ...(t.language ? { language: t.language } : {}),
        },
        select: {
            id: true,
            category: true,
            components: true,
            pausedUntil: true,
        },
        take: 2,
    });
    if (found.length === 0) {
        throw unprocessable(
            `No approved template named ${t.name}${t.language ? ` in ${t.language}` : ""}.`,
        );
    }
    if (found.length > 1) {
        throw invalid(
            "template.language: The template is approved in more than one language; name one",
        );
    }
    const [row] = found;
    if (row.pausedUntil && row.pausedUntil > now) {
        throw unprocessable("WhatsApp has paused this template for now.");
    }
    const slots = templateSlots(row.components);
    if (!slots) {
        throw unprocessable(
            "This template has a picture, video, file or link blank, which the API can't fill yet.",
        );
    }
    return { id: row.id, category: row.category, slots };
}

/** Whether the customer said no to WhatsApp (a Stop, or the team recorded it). */
async function whatsAppStopped(tx: Tx, contactId: string): Promise<boolean> {
    const row = await tx.consent.findUnique({
        where: { contactId_channel: { contactId, channel: "WHATSAPP" } },
        select: { status: true },
    });
    return row?.status === "REVOKED";
}

/** WhatsApp consent, and for an offer, no Stop on offers (DEC-306). */
async function requireConsent(
    tx: Tx,
    contactId: string,
    category: string,
): Promise<void> {
    const rows = await tx.consent.findMany({
        where: {
            contactId,
            channel: { in: ["WHATSAPP", "WHATSAPP_MARKETING"] },
        },
        select: { channel: true, status: true },
    });
    const of = (c: string) => rows.find((r) => r.channel === c)?.status;
    if (of("WHATSAPP") !== "GRANTED") {
        throw unprocessable(
            "The customer hasn't said yes to WhatsApp messages from the business.",
        );
    }
    if (category === "MARKETING" && of("WHATSAPP_MARKETING") === "REVOKED") {
        throw unprocessable(
            "The customer has asked for no offers on WhatsApp.",
        );
    }
    const contact = await tx.contact.findUniqueOrThrow({
        where: { id: contactId },
        select: { organizationId: true, phone: true, phoneTrusted: true },
    });
    if (contact.phoneTrusted) return;
    const stopped = await stoppedNumbers(
        tx,
        contact.organizationId,
        category === "MARKETING",
    );
    if (stopped(contact.phone)) {
        throw unprocessable(
            "Someone with this number asked for no WhatsApp messages from the business.",
        );
    }
}

/**
 * Meta's send `components` for a template's blanks, each filled from
 * `variables` by the blank's name (`header.<name>` in the header). Every
 * blank needs a value and every value a blank. One line each: Meta refuses
 * new lines and tabs in a blank.
 */
export function componentsOf(
    slots: Slot[],
    variables: Record<string, string>,
): Prisma.InputJsonArray {
    const keyOf = (s: Slot) =>
        s.part === "header" ? `header.${s.name}` : s.name;
    const known = new Set(slots.map(keyOf));
    const extra = Object.keys(variables).filter((k) => !known.has(k));
    if (extra.length > 0) {
        throw invalid(`template.variables: The template has no ${extra[0]}`);
    }
    const parts: Record<Slot["part"], Prisma.InputJsonObject[]> = {
        header: [],
        body: [],
    };
    for (const s of slots) {
        const value = (variables[keyOf(s)] as string | undefined)
            ?.replace(/\s+/g, " ")
            .trim();
        if (!value) {
            throw invalid(`template.variables: ${keyOf(s)} is needed`);
        }
        parts[s.part].push({
            type: "text",
            text: value,
            ...(/^\d+$/.test(s.name) ? {} : { parameter_name: s.name }),
        });
    }
    return (["header", "body"] as const)
        .filter((p) => parts[p].length > 0)
        .map((p) => ({ type: p, parameters: parts[p] }));
}

async function queued(
    tx: Tx,
    m: Pick<
        Prisma.ConversationMessageUncheckedCreateInput,
        | "organizationId"
        | "conversationId"
        | "kind"
        | "body"
        | "templateId"
        | "variables"
        | "createdAt"
    >,
): Promise<string> {
    const row = await tx.conversationMessage.create({
        data: { ...m, direction: "OUT", status: "QUEUED", source: "API" },
        select: { id: true },
    });
    await queueSend(tx, {
        organizationId: m.organizationId,
        conversationMessageId: row.id,
    });
    return row.id;
}

/** A message of the business's, as `/v1` and its webhooks show it; never a team note. */
export async function messageById(
    organizationId: string,
    id: string,
): Promise<MessageView | null> {
    const m = await prisma.conversationMessage.findFirst({
        where: { id, organizationId, direction: { in: ["IN", "OUT"] } },
        include: {
            conversation: { select: { contactId: true, phone: true } },
            template: { select: { name: true, language: true } },
        },
    });
    return m ? messageView(m) : null;
}

export function messageView(
    m: ConversationMessage & {
        conversation: { contactId: string | null; phone: string | null };
        template: { name: string; language: string } | null;
    },
): MessageView {
    return {
        id: m.id,
        channel: "whatsapp",
        direction: m.direction === "IN" ? "in" : "out",
        kind: m.kind.toLowerCase() as MessageView["kind"],
        status: m.status.toLowerCase() as MessageView["status"],
        customerId: m.conversation.contactId,
        phone: m.conversation.phone,
        text: m.kind === "TEMPLATE" ? null : m.body,
        template: m.template
            ? { name: m.template.name, language: m.template.language }
            : null,
        errorCode: m.errorCode,
        createdAt: m.createdAt.toISOString(),
    };
}

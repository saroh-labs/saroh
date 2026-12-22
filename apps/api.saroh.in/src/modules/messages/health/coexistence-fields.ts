import type {
    ConversationMessageSource,
    ConversationMessageStatus,
} from "@saroh/database";
import { prisma } from "@saroh/database";

import type { FieldChange } from "../webhook/field-change";
import {
    contactByPhone,
    contentOf,
    conversationInTx,
    e164Of,
    sentAt,
} from "../webhook/messages-field";
import { forwardStatusOf } from "../webhook/status-rank";

/**
 * Coexistence (WA15, DEC-306, U9): a number on the WhatsApp Business app as
 * well as Saroh. Meta sends the app's last six months (`history`), each
 * message the business sends from the app (`smb_message_echoes`), and the
 * app's contacts (`smb_app_state_sync`). Shapes: Meta's coexistence
 * reference. Every message is stored once by its wamid, so a replay adds
 * nothing; none of them opens the 24-hour reply window (`lastInboundAt`)
 * or asks for an answer.
 */

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj =>
    v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {};
const list = (v: unknown): Obj[] =>
    Array.isArray(v) ? v.map(obj).filter((o) => Object.keys(o).length) : [];
const text = (v: unknown): string => (typeof v === "string" ? v : "");

interface Stored {
    /** The customer: their BSUID and wa_id, as Meta gave them. */
    bsuid: string;
    waId: string;
    message: Obj;
    direction: "IN" | "OUT";
    source: ConversationMessageSource;
    status: ConversationMessageStatus;
    /** A reply from the app answers whatever was waiting. */
    answers: boolean;
}

async function store(change: FieldChange, s: Stored): Promise<void> {
    const wamid = text(s.message.id);
    if (!wamid || !(s.bsuid || s.waId)) return;
    const { organizationId, channelId } = change;
    const at = sentAt(s.message.timestamp);
    const { kind, body, media } = contentOf(s.message);
    await prisma.$transaction(async (tx) => {
        const conversation = await conversationInTx(
            tx,
            {
                organizationId,
                channelId,
                bsuid: s.bsuid,
                waId: s.waId,
                phone: e164Of(s.waId),
                profileName: null,
            },
            // Nothing new to answer: an imported or app-sent chat starts done.
            { status: "DONE", lastMessageAt: at },
        );
        const { count } = await tx.conversationMessage.createMany({
            data: {
                organizationId,
                conversationId: conversation.id,
                direction: s.direction,
                kind,
                body,
                media: media ?? undefined,
                externalId: wamid,
                status: s.status,
                source: s.source,
                createdAt: at,
            },
            skipDuplicates: true,
        });
        if (count === 0) return;
        await tx.$queryRaw`SELECT id FROM "Conversation" WHERE id = ${conversation.id} FOR UPDATE`;
        const row = await tx.conversation.findUniqueOrThrow({
            where: { id: conversation.id },
            select: { lastMessageAt: true, firstUnansweredAt: true },
        });
        await tx.conversation.update({
            where: { id: conversation.id },
            data: {
                lastMessageAt: row.lastMessageAt > at ? row.lastMessageAt : at,
                ...(s.answers &&
                row.firstUnansweredAt &&
                row.firstUnansweredAt <= at
                    ? { firstUnansweredAt: null }
                    : {}),
            },
        });
    });
}

/**
 * `history`: the app's chats, in chunks. A thread is one customer (`id`,
 * their wa_id); a message `from` anyone else was the business's.
 */
export async function applyHistory(change: FieldChange): Promise<void> {
    for (const chunk of list(obj(change.value).history)) {
        for (const thread of list(chunk.threads)) {
            const waId = text(thread.id);
            const bsuid = text(thread.user_id);
            for (const m of list(thread.messages)) {
                const mine =
                    (bsuid && text(m.from_user_id) === bsuid) ||
                    (waId && text(m.from) === waId);
                const status = forwardStatusOf(
                    text(obj(m.history_context).status),
                );
                await store(change, {
                    bsuid,
                    waId,
                    message: m,
                    direction: mine ? "IN" : "OUT",
                    source: "HISTORY",
                    status: mine ? "RECEIVED" : (status ?? "SENT"),
                    answers: false,
                });
            }
        }
    }
}

/** `smb_message_echoes`: what the business sent from the WhatsApp Business app. */
export async function applyEchoes(change: FieldChange): Promise<void> {
    for (const m of list(obj(change.value).message_echoes)) {
        await store(change, {
            bsuid: text(m.to_user_id),
            waId: text(m.to),
            message: m,
            direction: "OUT",
            source: "APP_ECHO",
            status: "SENT",
            answers: true,
        });
    }
}

/**
 * `smb_app_state_sync`: the app's contacts. A contact added in the app links
 * this channel's unlinked conversations with that number to the one
 * customer with exactly that phone (DEC-306: exact phone only, never a
 * name; never a new customer).
 */
export async function applyStateSync(change: FieldChange): Promise<void> {
    for (const item of list(obj(change.value).state_sync)) {
        if (text(item.type) !== "contact" || text(item.action) !== "add") {
            continue;
        }
        const phone = e164Of(
            text(obj(item.contact).phone_number).replace(/\D/g, ""),
        );
        if (!phone) continue;
        const contactId = await contactByPhone(
            prisma,
            change.organizationId,
            phone,
        );
        if (!contactId) continue;
        await prisma.conversation.updateMany({
            where: {
                organizationId: change.organizationId,
                channelId: change.channelId,
                phone,
                contactId: null,
            },
            data: { contactId },
        });
    }
}

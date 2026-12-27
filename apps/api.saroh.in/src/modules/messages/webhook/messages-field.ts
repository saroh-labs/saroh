import type { ConversationMessageKind, Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";

import { emitWebhook } from "../../outbound-webhooks/emitter";
import { applyReminderReply } from "../automatic/reminder-replies";
import { deferForMetaLimit, META_MARKETING_LIMIT } from "../broadcasts/defer";
import { assignNewConversation } from "../routing/assign";
import { queueAwayIfClosed } from "../routing/away";
import { queueUnansweredCheck } from "../routing/unanswered-alert.job";
import type { FieldChange } from "./field-change";
import { forwardStatusOf, fromStatuses } from "./status-rank";

/**
 * A business's WhatsApp `messages` and `user_preferences` changes (DEC-306,
 * U1). Shapes: Meta's webhook reference and its BSUID page — `from` and
 * `wa_id` may be missing; `from_user_id` / `user_id` (the BSUID) is the key
 * when Meta sends one. Each function is idempotent: a change can be applied
 * twice (Meta re-sends, the job retries).
 */

type Obj = Record<string, unknown>;

/** A WhatsApp number in E.164, from Meta's digits-only `wa_id`; else null. */
export function e164Of(waId: string): string | null {
    return /^\d{8,15}$/.test(waId) ? `+${waId}` : null;
}

export async function applyMessages(change: FieldChange): Promise<void> {
    const value = obj(change.value);
    const contacts = list(value.contacts);
    for (const m of list(value.messages)) {
        const system = obj(m.system);
        if (
            text(m.type) === "system" &&
            text(system.type) === "user_changed_user_id"
        ) {
            await rekey(
                change,
                text(system.previous_user_id),
                text(system.user_id),
            );
            continue;
        }
        await applyInbound(change, m, contacts);
    }
    for (const s of list(value.statuses)) await applyStatus(change, s);
}

/**
 * One customer message: the conversation (found by BSUID, else wa_id) is
 * made or updated and the message stored once — a repeat finds the wamid
 * already stored and changes nothing.
 */
async function applyInbound(
    change: FieldChange,
    m: Obj,
    contacts: Obj[],
): Promise<void> {
    const wamid = text(m.id);
    if (!wamid) return;
    const { organizationId, channelId } = change;
    const contact =
        contacts.find(
            (c) =>
                (text(c.user_id) && text(c.user_id) === text(m.from_user_id)) ||
                (text(c.wa_id) && text(c.wa_id) === text(m.from)),
        ) ?? (contacts.length === 1 ? contacts[0] : {});
    const bsuid = text(m.from_user_id) || text(contact.user_id);
    const waId = text(m.from) || text(contact.wa_id);
    const externalUserId = bsuid || waId;
    if (!externalUserId) return;
    const phone = e164Of(waId);
    const profileName = text(obj(contact.profile).name) || null;
    const at = sentAt(m.timestamp);
    const { kind, body, media } = contentOf(m);

    await prisma.$transaction(async (tx) => {
        const conversation = await conversationInTx(tx, {
            organizationId,
            channelId,
            bsuid,
            waId,
            phone,
            profileName,
        });
        // ON CONFLICT DO NOTHING: a wamid already stored is a repeat.
        const created = await tx.conversationMessage.createManyAndReturn({
            data: {
                organizationId,
                conversationId: conversation.id,
                direction: "IN",
                kind,
                body,
                media: media ?? undefined,
                externalId: wamid,
                status: "RECEIVED",
                createdAt: at,
            },
            skipDuplicates: true,
            select: { id: true },
        });
        if (created.length === 0) return;
        // Once: a repeat stored nothing above (U11).
        await emitWebhook(tx, {
            organizationId,
            type: "message.received",
            id: created[0].id,
        });
        // A quick reply under a reminder (DEC-314): Coming, or the way to
        // move or cancel.
        if (kind === "INTERACTIVE") {
            await applyReminderReply(tx, {
                organizationId,
                conversationId: conversation.id,
                contextId: text(obj(m.context).id),
                words: body,
                at,
            });
        }
        await tx.$queryRaw`SELECT id FROM "Conversation" WHERE id = ${conversation.id} FOR UPDATE`;
        const row = await tx.conversation.findUniqueOrThrow({
            where: { id: conversation.id },
            select: {
                status: true,
                lastMessageAt: true,
                lastInboundAt: true,
                firstUnansweredAt: true,
            },
        });
        await tx.conversation.update({
            where: { id: conversation.id },
            data: {
                status: "OPEN",
                lastMessageAt: later(row.lastMessageAt, at),
                lastInboundAt: later(row.lastInboundAt, at),
                firstUnansweredAt: earlier(row.firstUnansweredAt, at),
                ...(phone ? { phone } : {}),
                ...(profileName ? { profileName } : {}),
            },
        });
        // Team routing (WA16, U10): who gets a new chat (a new conversation,
        // or one back after Done), the alert if nobody answers, and the away
        // message while closed.
        if (conversation.created || row.status === "DONE") {
            await assignNewConversation(
                tx,
                organizationId,
                conversation.id,
                conversation.contactId,
            );
        }
        if (!row.firstUnansweredAt) {
            await queueUnansweredCheck(tx, organizationId, conversation.id, at);
        }
        await queueAwayIfClosed(tx, organizationId, conversation.id, at);
    });
}

/**
 * The person's conversation on this channel: by BSUID, else by wa_id (a
 * conversation started before Meta sent BSUIDs is moved onto it), else a
 * new one, linked to a customer only on an exact phone match (DEC-306).
 * `created`: it was made here, so team routing may give it to someone.
 */
export async function conversationInTx(
    tx: Prisma.TransactionClient,
    p: {
        organizationId: string;
        channelId: string;
        bsuid: string;
        waId: string;
        phone: string | null;
        profileName: string | null;
    },
    /** A new conversation's own state: history comes in DONE, at its own time. */
    create?: Pick<
        Prisma.ConversationUncheckedCreateInput,
        "status" | "lastMessageAt"
    >,
): Promise<{ id: string; contactId: string | null; created: boolean }> {
    const keys = [p.bsuid, p.waId].filter(Boolean);
    const found = (
        await tx.conversation.findMany({
            where: { channelId: p.channelId, externalUserId: { in: keys } },
            select: { id: true, externalUserId: true, contactId: true },
        })
    ).map((c) => ({ ...c, created: false }));
    const byBsuid = found.find((c) => p.bsuid && c.externalUserId === p.bsuid);
    if (byBsuid) return byBsuid;
    const byWaId = found.find((c) => p.waId && c.externalUserId === p.waId);
    if (byWaId) {
        if (p.bsuid) {
            await tx.conversation.update({
                where: { id: byWaId.id },
                data: { externalUserId: p.bsuid },
            });
        }
        return byWaId;
    }
    // A race with another job making it: P2002 here throws and the job retries.
    const made = await tx.conversation.create({
        data: {
            organizationId: p.organizationId,
            channelId: p.channelId,
            externalUserId: p.bsuid || p.waId,
            phone: p.phone,
            profileName: p.profileName,
            contactId: p.phone
                ? await contactByPhone(tx, p.organizationId, p.phone)
                : null,
            ...create,
        },
        select: { id: true, contactId: true },
    });
    return { ...made, created: true };
}

/** The one customer with exactly this E.164 phone; none or two links nothing. */
export async function contactByPhone(
    tx: Pick<Prisma.TransactionClient, "contact">,
    organizationId: string,
    phone: string,
): Promise<string | null> {
    const rows = await tx.contact.findMany({
        where: { organizationId, phone, mergedIntoId: null, removedAt: null },
        select: { id: true },
        take: 2,
    });
    return rows.length === 1 ? rows[0].id : null;
}

/**
 * One status of a message the business sent: forward only (status-rank.ts).
 * A wamid we don't hold yet throws, so the job retries — the send's own
 * write may still be committing.
 */
async function applyStatus(change: FieldChange, s: Obj): Promise<void> {
    const next = forwardStatusOf(text(s.status));
    const wamid = text(s.id);
    if (!next || !wamid) return;
    const where = { organizationId: change.organizationId, externalId: wamid };
    const [code] = list(s.errors).map((e) => e.code);
    const errorCode =
        next === "FAILED" &&
        (typeof code === "number" || /^\d{1,9}$/.test(text(code)))
            ? Number(code)
            : undefined;
    const pricingCategory = text(obj(s.pricing).category) || undefined;
    // The move and its webhook on one transaction: only a status that moved
    // forward is told, so a repeat or a late one tells nobody (U11).
    const count = await prisma.$transaction(async (tx) => {
        const moved = await tx.conversationMessage.updateManyAndReturn({
            where: {
                ...where,
                direction: "OUT",
                status: { in: fromStatuses(next) },
            },
            data: { status: next, errorCode, pricingCategory },
            select: { id: true },
        });
        for (const m of moved) {
            await emitWebhook(tx, {
                organizationId: change.organizationId,
                type: "message.status_changed",
                id: m.id,
            });
        }
        return moved.length;
    });
    if (count > 0 && errorCode === META_MARKETING_LIMIT) {
        // Meta held back an offer to someone who had enough this week:
        // a broadcast tries them once more tomorrow.
        const m = await prisma.conversationMessage.findFirst({
            where: { ...where, source: "BROADCAST" },
            select: { id: true },
        });
        if (m) await deferForMetaLimit(change.organizationId, m.id);
    }
    if (count > 0) return;
    const known = await prisma.conversationMessage.count({ where });
    if (known === 0) {
        throw new Error(`messages.webhook: no message for status ${next} yet`);
    }
}

/** `user_changed_user_id`: the person's conversation moves to their new BSUID. */
async function rekey(
    change: FieldChange,
    previous: string,
    next: string,
): Promise<void> {
    if (!previous || !next || previous === next) return;
    const taken = await prisma.conversation.count({
        where: { channelId: change.channelId, externalUserId: next },
    });
    // A message under the new id already made its conversation: keep both.
    if (taken > 0) return;
    await prisma.conversation.updateMany({
        where: {
            organizationId: change.organizationId,
            channelId: change.channelId,
            externalUserId: previous,
        },
        data: { externalUserId: next },
    });
}

/**
 * `user_preferences`: Meta's Stop or Resume on marketing sets the person's
 * WHATSAPP_MARKETING consent (DEC-306). The person is found through their
 * conversation, else an exact phone; one with no customer records nothing.
 * An older event never overwrites a newer answer.
 */
export async function applyUserPreferences(change: FieldChange): Promise<void> {
    for (const p of list(obj(change.value).user_preferences)) {
        if (text(p.category) !== "marketing_messages") continue;
        const choice = text(p.value);
        if (choice !== "stop" && choice !== "resume") continue;
        const status = choice === "stop" ? "REVOKED" : "GRANTED";
        const at = sentAt(p.timestamp);
        const contactId = await contactOf(
            change,
            text(p.user_id),
            text(p.wa_id),
        );
        if (!contactId) continue;
        await prisma.$transaction(async (tx) => {
            const current = await tx.consent.findUnique({
                where: {
                    contactId_channel: {
                        contactId,
                        channel: "WHATSAPP_MARKETING",
                    },
                },
                select: { updatedAt: true },
            });
            if (current && current.updatedAt > at) return;
            await tx.consent.upsert({
                where: {
                    contactId_channel: {
                        contactId,
                        channel: "WHATSAPP_MARKETING",
                    },
                },
                create: {
                    organizationId: change.organizationId,
                    contactId,
                    channel: "WHATSAPP_MARKETING",
                    status,
                    source: "whatsapp_user_preferences",
                    updatedAt: at,
                },
                update: {
                    status,
                    source: "whatsapp_user_preferences",
                    updatedAt: at,
                },
            });
        });
    }
}

async function contactOf(
    change: FieldChange,
    bsuid: string,
    waId: string,
): Promise<string | null> {
    const keys = [bsuid, waId].filter(Boolean);
    if (keys.length > 0) {
        const conversation = await prisma.conversation.findFirst({
            where: {
                channelId: change.channelId,
                externalUserId: { in: keys },
                contactId: { not: null },
            },
            select: { contactId: true },
        });
        if (conversation?.contactId) return conversation.contactId;
    }
    const phone = e164Of(waId);
    if (!phone) return null;
    return contactByPhone(prisma, change.organizationId, phone);
}

const MEDIA_KINDS: Readonly<Record<string, ConversationMessageKind>> = {
    image: "IMAGE",
    document: "DOCUMENT",
    audio: "AUDIO",
    video: "VIDEO",
    sticker: "STICKER",
};

/** What the message holds, as stored: plain text and Meta's media id, never the file. */
export function contentOf(m: Obj): {
    kind: ConversationMessageKind;
    body: string | null;
    media: Prisma.InputJsonValue | null;
} {
    const type = text(m.type);
    const part = obj(m[type]);
    const mediaKind = MEDIA_KINDS[type] as ConversationMessageKind | undefined;
    if (mediaKind) {
        return {
            kind: mediaKind,
            body: text(part.caption) || null,
            media: {
                id: text(part.id),
                mimeType: text(part.mime_type),
                ...(text(part.filename)
                    ? { filename: text(part.filename) }
                    : {}),
            },
        };
    }
    switch (type) {
        case "text":
            return { kind: "TEXT", body: text(part.body) || null, media: null };
        case "reaction":
            return {
                kind: "REACTION",
                body: text(part.emoji) || null,
                media: null,
            };
        case "location":
            return {
                kind: "LOCATION",
                body: text(part.name) || text(part.address) || null,
                media: {
                    latitude: Number(part.latitude) || 0,
                    longitude: Number(part.longitude) || 0,
                },
            };
        case "button":
            return {
                kind: "INTERACTIVE",
                body: text(part.text) || null,
                media: null,
            };
        case "interactive": {
            const reply = obj(part.button_reply ?? part.list_reply);
            return {
                kind: "INTERACTIVE",
                body: text(reply.title) || null,
                media: null,
            };
        }
        case "system":
            return {
                kind: "SYSTEM",
                body: text(part.body) || null,
                media: null,
            };
        default:
            return { kind: "UNSUPPORTED", body: null, media: null };
    }
}

/** Meta's unix-seconds `timestamp`, never later than now (the window can't open ahead). */
export function sentAt(ts: unknown): Date {
    const now = new Date();
    const seconds = Number(typeof ts === "number" ? ts : text(ts));
    const at =
        Number.isFinite(seconds) && seconds > 0
            ? new Date(seconds * 1000)
            : now;
    return at > now ? now : at;
}

function later(a: Date | null, b: Date): Date {
    return a && a > b ? a : b;
}

function earlier(a: Date | null, b: Date): Date {
    return a && a < b ? a : b;
}

function obj(v: unknown): Obj {
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {};
}

function list(v: unknown): Obj[] {
    return Array.isArray(v)
        ? v.map(obj).filter((o) => Object.keys(o).length)
        : [];
}

function text(v: unknown): string {
    return typeof v === "string" ? v : "";
}

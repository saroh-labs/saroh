import type { QuickReply } from "@/lib/messages-settings/queries";

/**
 * Messages › Inbox (WA2, DEC-306, DEC-259): the shapes the API sends
 * (`messages/inbox/inbox.service.ts`) and the words the screen says; the
 * reads are in `queries.ts`. Client-safe: no fetching here.
 */

export type InboxKind = "WHATSAPP" | "WEBCHAT" | "SITE";
export type InboxView = "all" | "mine" | "unassigned";
export type ConversationStatus = "OPEN" | "DONE";

export interface Person {
    userId: string;
    name: string;
}

export interface InboxRow {
    kind: InboxKind;
    id: string;
    contactId: string | null;
    name: string;
    phone: string | null;
    preview: { body: string | null; kind: string; mine: boolean } | null;
    lastMessageAt: string;
    unread: boolean;
    status: ConversationStatus;
    assignee: Person | null;
    windowClosesAt: string | null;
}

export interface InboxPage {
    rows: InboxRow[];
    next: string | null;
    team: Person[];
    me: string;
    canWrite: boolean;
    connected: boolean;
}

export interface InboxMessage {
    id: string;
    direction: "IN" | "OUT" | "NOTE";
    kind: string;
    body: string | null;
    media: { mimeType: string | null; filename: string | null } | null;
    template: string | null;
    status: string;
    errorCode: number | null;
    source: string;
    by: string | null;
    mine: boolean;
    at: string;
}

export interface Conversation {
    id: string;
    /** WEBCHAT: a website chat, with no reply window and no templates. */
    channel: "WHATSAPP" | "WEBCHAT";
    name: string;
    phone: string | null;
    email: string | null;
    contactId: string | null;
    status: ConversationStatus;
    assignee: Person | null;
    windowClosesAt: string | null;
    consent: "GRANTED" | "REVOKED" | null;
    messages: InboxMessage[];
    earlier: boolean;
    canWrite: boolean;
}

/** How often the list and an open chat are read while the tab is in front. */
export const LIST_POLL_MS = 10_000;
export const CHAT_POLL_MS = 5_000;

/**
 * The reply window in words (WA2): "Reply freely for 3 h 15 m." while
 * open; null once it has shut (the composer becomes the template picker).
 */
export function windowLeft(closesAt: string | null, now: Date): string | null {
    if (!closesAt) return null;
    const ms = new Date(closesAt).getTime() - now.getTime();
    if (ms <= 0) return null;
    const minutes = Math.max(1, Math.floor(ms / 60_000));
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h > 0 ? `${h} h ${m} m` : `${m} m`;
}

const KIND_WORDS: Record<string, string> = {
    IMAGE: "Photo",
    DOCUMENT: "File",
    AUDIO: "Voice message",
    VIDEO: "Video",
    STICKER: "Sticker",
    LOCATION: "Location",
    REACTION: "Reaction",
    INTERACTIVE: "Button reply",
    UNSUPPORTED: "A message WhatsApp doesn't show here",
    SYSTEM: "WhatsApp notice",
};

/** A message's words for the list and the chat: its text, else what it is. */
export function messageWords(m: { body: string | null; kind: string }): string {
    const text = m.body?.trim();
    if (text) return text;
    return m.kind in KIND_WORDS ? KIND_WORDS[m.kind] : "Message";
}

/** "Template · Follow up" for a template, else the words. */
export function previewWords(p: InboxRow["preview"]): string {
    if (!p) return "No messages yet";
    const words = messageWords(p);
    if (p.kind === "TEMPLATE") return `Template · ${words}`;
    return p.mine ? `You: ${words}` : words;
}

/** A send's state as the tick under it says it. */
export function sendState(status: string, errorCode: number | null): string {
    switch (status) {
        case "QUEUED":
            return "Sending";
        case "SENT":
            return "Sent";
        case "DELIVERED":
            return "Delivered";
        case "READ":
            return "Read";
        case "FAILED":
            return errorCode
                ? `Not sent (WhatsApp error ${errorCode})`
                : "Not sent";
        default:
            return "";
    }
}

/** The inbox's two keys for one row: a chat's own, or a site thread's. */
export const rowKey = (r: Pick<InboxRow, "kind" | "id">): string =>
    `${r.kind}:${r.id}`;

/** The quick replies a "/word" draft asks for; null when it isn't one. */
export function slashMatches(
    draft: string,
    replies: readonly QuickReply[],
): QuickReply[] | null {
    const m = /^\/(\S*)$/.exec(draft);
    if (!m) return null;
    const q = m[1].toLowerCase();
    return replies.filter((r) => r.shortcut.startsWith(q)).slice(0, 6);
}

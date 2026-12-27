/**
 * A customer's Messages tab (WA14): every channel in one timeline, and how
 * they hear from you. Client-safe types and words; the API decides what is
 * in them (`customers/:contactId/messages`, `customers/:contactId/consents`).
 */

import { isStuck, STUCK } from "@/lib/emails/send-words";

export const TIMELINE_CHANNELS = [
    "WHATSAPP",
    "INSTAGRAM",
    "MESSENGER",
    "THREADS",
    "WEBCHAT",
    "WEBSITE",
    "EMAIL",
] as const;
export type TimelineChannel = (typeof TIMELINE_CHANNELS)[number];

export interface TimelineItem {
    source: "conversation" | "thread" | "message";
    id: string;
    channel: TimelineChannel;
    direction: "IN" | "OUT" | "NOTE";
    status: string | null;
    template: string | null;
    subject: string | null;
    body: string | null;
    author: string | null;
    at: string;
}

export interface TimelinePage {
    items: TimelineItem[];
    /** The next older page's `before`; null at the start. */
    next: string | null;
}

/** EMAIL is every email to them; the _MARKETING ones, offers and news alone. */
export type ConsentChannel =
    "EMAIL" | "EMAIL_MARKETING" | "WHATSAPP" | "WHATSAPP_MARKETING";

export interface ConsentView {
    status: "GRANTED" | "REVOKED";
    source: string | null;
    at: string;
    /** They stopped it themselves: only they can turn it back on. */
    theirs: boolean;
}

export interface CustomerConsents {
    phone: string | null;
    email: string | null;
    channels: Record<
        Exclude<ConsentChannel, "EMAIL_MARKETING">,
        ConsentView | null
    > & {
        /** Absent from an API before offers were apart from all emails. */
        EMAIL_MARKETING?: ConsentView | null;
    };
    emailStops: { kind: string; emails: string; at: string }[];
    canChange: boolean;
}

/** "via WhatsApp" — what each item's channel is called. */
export const CHANNEL_NAMES: Record<TimelineChannel, string> = {
    WHATSAPP: "WhatsApp",
    INSTAGRAM: "Instagram",
    MESSENGER: "Messenger",
    THREADS: "Threads",
    WEBCHAT: "Website chat",
    WEBSITE: "Website",
    EMAIL: "Email",
};

/** The filter chips: only channels this customer has messages on, plus All. */
export function channelChips(
    items: readonly Pick<TimelineItem, "channel">[],
): TimelineChannel[] {
    const seen = new Set(items.map((i) => i.channel));
    return TIMELINE_CHANNELS.filter((c) => seen.has(c));
}

/** The line under an item: who and how. */
export function itemFrom(item: TimelineItem, firstName: string): string {
    if (item.direction === "NOTE") {
        return item.author ? `Note by ${item.author}` : "Team note";
    }
    if (item.direction === "IN") {
        return item.channel === "WEBSITE"
            ? `${firstName} · on their account`
            : firstName;
    }
    if (item.channel === "EMAIL") return item.author ?? "Sent by Saroh";
    if (item.author) return item.author;
    return item.template ? "Sent automatically" : "Your business";
}

const STATUS_WORDS: Record<string, string> = {
    QUEUED: "Sending",
    SENT: "Sent",
    DELIVERED: "Delivered",
    READ: "Read",
    FAILED: "Didn't go",
    BOUNCED: "Bounced",
    SUPPRESSED: "Not sent: they stopped these",
    COMPLAINED: "Marked as spam",
    DELAYED: "Delayed",
    CANCELLED: "Not sent: out of date by then",
};

/**
 * What happened to something sent, in words; null when there's nothing to
 * say. One still waiting to go an hour on reads as not sent yet, never as
 * sending (Emails' rule, `isStuck`).
 */
export function statusWords(
    item: TimelineItem,
    now: Date = new Date(),
): string | null {
    if (item.direction !== "OUT" || !item.status) return null;
    if (isStuck(item.status, item.at, now)) return STUCK.label;
    return STATUS_WORDS[item.status] ?? null;
}

/** "Yes · 12 Nov" / "Stopped · 3 Dec" / "Not asked". */
export function consentWords(
    c: ConsentView | null,
    date: (iso: string) => string,
): string {
    if (!c) return "Not asked";
    return c.status === "GRANTED"
        ? `Yes · ${date(c.at)}`
        : `Stopped · ${date(c.at)}`;
}

/** Why a consent is what it is, when that can be said. */
export function consentSource(
    c: Pick<ConsentView, "status" | "source"> | null,
): string | null {
    if (!c) return null;
    switch (c.source) {
        case "whatsapp_user_preferences":
            return c.status === "REVOKED"
                ? "They pressed Stop in WhatsApp. Only they can turn it back on."
                : "They pressed Resume in WhatsApp.";
        case "site-account":
            return c.status === "REVOKED"
                ? "They turned it off in their account. Only they can turn it back on."
                : "They turned it on in their account.";
        case "email-complaint":
            return "They marked an email as spam. Only they can turn it back on.";
        case "email-bounce":
            return "Emails to this address bounced. Correct the address, or turn this on to try it again.";
        case "team":
            return "Set by your team.";
        default:
            return null;
    }
}

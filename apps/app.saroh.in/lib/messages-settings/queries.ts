import { defineRead } from "@/lib/query/define-read";
import type { DomainKey } from "@/lib/query/keys";
import { domainKey } from "@/lib/query/keys";

/**
 * Messages › Settings' reads (DEC-259, DEC-306, U4). Client-safe: types,
 * keys and routes; the services are paired in `settings-access.ts`.
 */

export interface QuickReply {
    id: string;
    /** Without the slash: drawn "/trial". */
    shortcut: string;
    body: string;
    updatedAt: string;
}

export interface QuickReplies {
    replies: QuickReply[];
    /** `comms:manage`: add, edit and delete. */
    canChange: boolean;
}

export type AssignMode = "NONE" | "ROTATION" | "STICKY";

export interface MessagesSettings {
    assignMode: AssignMode;
    /** Null: nobody is told about a chat nobody answered. */
    alertAfterMinutes: number | null;
    awayOn: boolean;
    awayMessage: string | null;
    /** Everyone who may answer messages; new chats go round those in turn (WA16). */
    people: { userId: string; name: string; inRotation: boolean }[];
    canChange: boolean;
}

export interface OptIn {
    connected: boolean;
    number: string | null;
    /** `https://wa.me/…?text=…`; null without a number. */
    link: string | null;
    text: string;
}

/** Every Messages settings read of a business: what a save there reads again. */
export const messagesSettingsKeys = (orgId: string): DomainKey =>
    domainKey("messages", orgId, "settings");

export const quickRepliesRead = defineRead<QuickReplies>()({
    key: (orgId) => domainKey("messages", orgId, "settings", "quick-replies"),
    route: { path: "/api/messages/quick-replies", params: {} },
    tier: "settings",
});

export const messagesSettingsRead = defineRead<MessagesSettings>()({
    key: (orgId) => domainKey("messages", orgId, "settings", "team"),
    route: { path: "/api/messages/settings", params: {} },
    tier: "settings",
});

export const optInRead = defineRead<OptIn>()({
    key: (orgId) => domainKey("messages", orgId, "settings", "opt-in"),
    route: { path: "/api/messages/opt-in", params: {} },
    tier: "settings",
});

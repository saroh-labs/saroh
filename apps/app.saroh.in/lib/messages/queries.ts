import { z } from "zod";

import { defineRead } from "@/lib/query/define-read";
import type { DomainKey } from "@/lib/query/keys";
import { domainKey } from "@/lib/query/keys";

import type { CustomerThread } from "@/lib/customer-workspace/thread";
import type { MessagesChannels } from "./channels";

import type { LinkSuggestions } from "./conversation-link";
import type { WhatsAppHealth } from "./health";
import type { Conversation, InboxPage } from "./inbox";

/**
 * Messages' reads (DEC-306, DEC-259). Client-safe: keys and routes; the
 * services are paired on the server.
 */

/** Every Messages read of a business. */
export const messagesKeys = (orgId: string): DomainKey =>
    domainKey("messages", orgId);

export const messagesChannelsRead = defineRead<MessagesChannels>()({
    key: (orgId) => domainKey("messages", orgId, "channels"),
    route: { path: "/api/messages/channels", params: {} },
    tier: "settings",
});

/** WA15: the WhatsApp number's health and what needs the business. */
export const whatsAppHealthRead = defineRead<WhatsAppHealth>()({
    key: (orgId) => domainKey("messages", orgId, "whatsapp-health"),
    route: { path: "/api/messages/whatsapp-health", params: {} },
    tier: "settings",
});

/** "Who is this?" (WA17): who a chat may be. */
export const linkSuggestionsRead = defineRead<LinkSuggestions>()({
    key: (orgId, { id }) =>
        domainKey("messages", orgId, "link-suggestions", id),
    route: {
        path: "/api/messages/conversations/[id]/link-suggestions",
        params: { id: z.string().regex(/^[\w-]{1,64}$/) },
    },
    tier: "records",
});

/** Every inbox read of a business: what a send or a change reads again. */
export const inboxKeys = (orgId: string): DomainKey =>
    domainKey("messages", orgId, "inbox");

/** A chat or customer id in an inbox read's address. */
const chatId = z.string().regex(/^[\w-]{1,64}$/);

export const inboxListRead = defineRead<InboxPage>()({
    key: (orgId, ask) => domainKey("messages", orgId, "inbox", "list", ask),
    route: {
        path: "/api/messages/conversations",
        params: {
            view: z.enum(["all", "mine", "unassigned"]).optional(),
            status: z.enum(["OPEN", "DONE"]).optional(),
            channel: z.enum(["WHATSAPP", "WEBCHAT", "SITE"]).optional(),
        },
    },
    tier: "live",
});

export type InboxAsk = Parameters<typeof inboxListRead.options>[1];

export const conversationRead = defineRead<Conversation>()({
    key: (orgId, ask) => domainKey("messages", orgId, "inbox", "chat", ask.id),
    route: { path: "/api/messages/conversations/[id]", params: { id: chatId } },
    tier: "live",
});

/** A site-account thread, opened through Customer Detail's thread (A13). */
export const siteThreadRead = defineRead<CustomerThread | null>()({
    key: (orgId, ask) =>
        domainKey("messages", orgId, "inbox", "thread", ask.contactId),
    route: {
        path: "/api/messages/threads/[contactId]",
        params: { contactId: chatId },
    },
    tier: "live",
});

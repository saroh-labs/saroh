import { z } from "zod";

import { defineRead } from "@/lib/query/define-read";
import type { DomainKey } from "@/lib/query/keys";
import { domainKey } from "@/lib/query/keys";

import type { MessagesChannels } from "./channels";
import type { LinkSuggestions } from "./conversation-link";
import type { WhatsAppHealth } from "./health";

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

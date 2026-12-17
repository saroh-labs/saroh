import { defineRead } from "@/lib/query/define-read";
import { domainKey } from "@/lib/query/keys";

import type { MessagesChannels } from "./channels";

/** Messages' reads (DEC-259, DEC-306). Client-safe: keys and routes. */
export const messagesChannelsRead = defineRead<MessagesChannels>()({
    key: (orgId) => domainKey("messages", orgId, "channels"),
    route: { path: "/api/messages/channels", params: {} },
    tier: "settings",
});

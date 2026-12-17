import "server-only";

import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type { MessagesChannels } from "./channels";
import { readMessagesChannels } from "./channels-service";
import { messagesChannelsRead } from "./queries";

/** Who may read Messages (`message:read`), as the layout decides. */
export async function mayReadMessages(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "message:read");
}

export const messagesChannelsServer: ServerRead<
    Parameters<typeof messagesChannelsRead.options>[1],
    MessagesChannels
> = {
    read: messagesChannelsRead,
    service: readMessagesChannels,
};

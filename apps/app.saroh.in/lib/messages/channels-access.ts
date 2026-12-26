import "server-only";

import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type { MessagesChannels } from "./channels";
import { readMessagesChannels, readWhatsAppHealth } from "./channels-service";
import type { WhatsAppHealth } from "./health";
import { messagesChannelsRead, whatsAppHealthRead } from "./queries";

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

export const whatsAppHealthServer: ServerRead<
    Parameters<typeof whatsAppHealthRead.options>[1],
    WhatsAppHealth
> = {
    read: whatsAppHealthRead,
    service: readWhatsAppHealth,
};

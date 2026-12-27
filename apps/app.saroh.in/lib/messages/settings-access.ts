import "server-only";

import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type {
    MessagesSettings,
    OptIn,
    QuickReplies,
} from "@/lib/messages-settings/queries";
import {
    messagesSettingsRead,
    optInRead,
    quickRepliesRead,
} from "@/lib/messages-settings/queries";
import {
    readMessagesSettings,
    readOptIn,
    readQuickReplies,
} from "./settings-service";

/**
 * Messages › Settings on the server (DEC-259, DEC-306): what
 * `/api/messages/{quick-replies,settings,opt-in}` answer, to whoever may
 * read messages, as the Messages layout decides. The API checks the same.
 */
export async function mayReadMessages(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "message:read");
}

type NoAsk = Parameters<typeof quickRepliesRead.options>[1];

export const quickRepliesServer: ServerRead<NoAsk, QuickReplies> = {
    read: quickRepliesRead,
    service: readQuickReplies,
};

export const messagesSettingsServer: ServerRead<NoAsk, MessagesSettings> = {
    read: messagesSettingsRead,
    service: readMessagesSettings,
};

export const optInServer: ServerRead<NoAsk, OptIn> = {
    read: optInRead,
    service: readOptIn,
};

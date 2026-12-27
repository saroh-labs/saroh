import "server-only";

import type { CrmResult } from "@/lib/api/http";
import { destroy, getJson, mutate, orgBase } from "@/lib/api/http";
import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type { LinkSuggestions } from "./conversation-link";
import { linkSuggestionsRead } from "./queries";

/**
 * The inbox's link API (WA17), under `inbox/` (Communications holds
 * `messages/:id`): suggestions with `message:read`; link and unlink with
 * `message:write`, adding a customer also `contact:write`. The API decides.
 */
const path = (id: string) => `/inbox/conversations/${encodeURIComponent(id)}`;

export async function mayReadLinkSuggestions(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "message:read");
}

export const linkSuggestionsServer: ServerRead<
    Parameters<typeof linkSuggestionsRead.options>[1],
    LinkSuggestions
> = {
    read: linkSuggestionsRead,
    service: async ({ id }) => {
        const base = await orgBase();
        return base
            ? getJson<LinkSuggestions>(`${base}${path(id)}/link-suggestions`)
            : null;
    },
};

export type LinkBody =
    { contactId: string } | { newCustomer: { name: string; phone?: string } };

export interface Linked {
    conversationId: string;
    contactId: string | null;
}

export const linkConversationApi = (
    id: string,
    body: LinkBody,
): Promise<CrmResult<Linked>> =>
    mutate<Linked>(
        `${path(id)}/link`,
        "POST",
        body,
        "Couldn't link that chat. Try again.",
    );

export const unlinkConversationApi = (id: string): Promise<CrmResult<Linked>> =>
    destroy<Linked>(`${path(id)}/link`, "Couldn't undo that. Try again.");

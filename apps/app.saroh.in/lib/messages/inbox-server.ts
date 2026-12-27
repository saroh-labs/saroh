import "server-only";

import type { CrmResult } from "@/lib/api/http";
import { apiFetch, getJson, mutate, orgBase } from "@/lib/api/http";
import { getThread } from "@/lib/customer-workspace/service";
import type { CustomerThread } from "@/lib/customer-workspace/thread";
import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type {
    Conversation,
    ConversationStatus,
    InboxMessage,
    InboxPage,
    Person,
} from "./inbox";
import type { InboxAsk } from "./queries";
import { conversationRead, inboxListRead, siteThreadRead } from "./queries";

/**
 * Messages › Inbox on the API (WA2, DEC-306), under `inbox/` (Communications
 * holds `messages/:id`): reads with `message:read`, the rest with
 * `message:write`. The API decides both.
 */
const chat = (id: string) => `/inbox/conversations/${encodeURIComponent(id)}`;

export async function mayReadInbox(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "message:read");
}

export const inboxListServer: ServerRead<InboxAsk, InboxPage> = {
    read: inboxListRead,
    service: async (ask) => {
        const base = await orgBase();
        if (!base) return null;
        const q = new URLSearchParams();
        for (const [k, v] of Object.entries(ask)) {
            if (typeof v === "string") q.set(k, v);
        }
        const qs = q.toString();
        return getJson<InboxPage>(
            `${base}/inbox/conversations${qs ? `?${qs}` : ""}`,
        );
    },
};

export const conversationServer: ServerRead<{ id: string }, Conversation> = {
    read: conversationRead,
    service: async ({ id }) => {
        const base = await orgBase();
        return base
            ? getJson<Conversation>(`${base}${chat(id)}/messages`)
            : null;
    },
};

export const siteThreadServer: ServerRead<
    { contactId: string },
    CustomerThread | null
> = {
    read: siteThreadRead,
    service: ({ contactId }) => getThread(contactId),
};

const SEND_FAILED = "Couldn't send that. Try again.";
const SAVE_FAILED = "Couldn't save that. Try again.";

export const sendTextApi = (
    id: string,
    body: string,
): Promise<CrmResult<InboxMessage>> =>
    mutate<InboxMessage>(`${chat(id)}/messages`, "POST", { body }, SEND_FAILED);

export const sendTemplateApi = (
    id: string,
    input: { templateId: string; variables: Record<string, string> },
): Promise<CrmResult<InboxMessage>> =>
    mutate<InboxMessage>(`${chat(id)}/templates`, "POST", input, SEND_FAILED);

export const addNoteApi = (
    id: string,
    body: string,
): Promise<CrmResult<InboxMessage>> =>
    mutate<InboxMessage>(`${chat(id)}/notes`, "POST", { body }, SAVE_FAILED);

export const updateConversationApi = (
    id: string,
    input: { assigneeUserId?: string | null; status?: ConversationStatus },
): Promise<
    CrmResult<{ status: ConversationStatus; assignee: Person | null }>
> => mutate(chat(id), "PATCH", input, SAVE_FAILED);

export const markConversationReadApi = (
    id: string,
): Promise<CrmResult<{ unread: false }>> =>
    mutate(`${chat(id)}/read`, "POST", {}, SAVE_FAILED);

/** A customer's file from Meta, through the API, for the app's own file route. */
export async function getInboxMedia(messageId: string): Promise<
    | {
          ok: true;
          body: ReadableStream<Uint8Array>;
          type: string;
          disposition: string;
      }
    | { ok: false; status: number }
> {
    const base = await orgBase();
    if (!base) return { ok: false, status: 404 };
    const res = await apiFetch(
        `${base}/inbox/media/${encodeURIComponent(messageId)}`,
    );
    if (!res.ok || !res.body)
        return { ok: false, status: res.ok ? 502 : res.status };
    return {
        ok: true,
        body: res.body,
        type: res.headers.get("content-type") ?? "application/octet-stream",
        disposition: res.headers.get("content-disposition") ?? "attachment",
    };
}

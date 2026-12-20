"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";

import type { ConversationStatus } from "./inbox";
import {
    addNoteApi,
    markConversationReadApi,
    sendTemplateApi,
    sendTextApi,
    updateConversationApi,
} from "./inbox-server";

/**
 * Messages › Inbox writes (WA2), from a React Query screen with the tab's
 * business last (DEC-259). Thin: the API decides who may, the reply window
 * and consent.
 */

export async function sendInboxText(id: string, body: string, orgId: string) {
    return writeAsOrg(orgId, () => sendTextApi(id, body));
}

export async function sendInboxTemplate(
    id: string,
    input: { templateId: string; variables: Record<string, string> },
    orgId: string,
) {
    return writeAsOrg(orgId, () => sendTemplateApi(id, input));
}

export async function addInboxNote(id: string, body: string, orgId: string) {
    return writeAsOrg(orgId, () => addNoteApi(id, body));
}

export async function updateInboxConversation(
    id: string,
    input: { assigneeUserId?: string | null; status?: ConversationStatus },
    orgId: string,
) {
    return writeAsOrg(orgId, () => updateConversationApi(id, input));
}

export async function markInboxRead(id: string, orgId: string) {
    return writeAsOrg(orgId, () => markConversationReadApi(id));
}

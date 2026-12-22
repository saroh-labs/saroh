"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";

import type { LinkBody } from "./conversation-link-server";
import {
    linkConversationApi,
    unlinkConversationApi,
} from "./conversation-link-server";

/**
 * "Who is this?" writes (WA17), from a React Query screen with the tab's
 * business last (DEC-259). Thin: the API decides who may and checks the
 * customer is this business's.
 */
export async function linkConversation(
    id: string,
    body: LinkBody,
    orgId: string,
) {
    return writeAsOrg(orgId, () => linkConversationApi(id, body));
}

export async function unlinkConversation(id: string, orgId: string) {
    return writeAsOrg(orgId, () => unlinkConversationApi(id));
}

"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";

import type { AssignMode } from "@/lib/messages-settings/queries";
import {
    deleteQuickReply,
    patchQuickReply,
    postQuickReply,
    putMessagesSettings,
} from "./settings-service";

/**
 * Messages › Settings' writes (DEC-306, U4), each from a React Query
 * screen: the tab's business last, refused when it moved; nothing
 * revalidated (the screen reads its queries again). Thin: the API decides
 * who may (`comms:manage`) and what is valid.
 */

export async function saveQuickReply(
    input: { id: string | null; shortcut: string; body: string },
    orgId: string,
) {
    const reply = { shortcut: input.shortcut, body: input.body };
    return writeAsOrg(orgId, () =>
        input.id ? patchQuickReply(input.id, reply) : postQuickReply(reply),
    );
}

export async function removeQuickReply(id: string, orgId: string) {
    return writeAsOrg(orgId, () => deleteQuickReply(id));
}

export async function saveMessagesSettings(
    input: {
        assignMode: AssignMode;
        alertAfterMinutes: number | null;
        awayOn: boolean;
        awayMessage: string | null;
        notInRotation: string[];
    },
    orgId: string,
) {
    return writeAsOrg(orgId, () => putMessagesSettings(input));
}

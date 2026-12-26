"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";
import type { BroadcastInput } from "@/lib/messages-broadcasts/service";
import {
    cancelBroadcastApi,
    createBroadcastApi,
    deleteBroadcastApi,
    sendBroadcastApi,
    sendBroadcastTestApi,
    updateBroadcastApi,
} from "@/lib/messages-broadcasts/service";

/**
 * Messages › Broadcasts' writes (WA4, U6), from React Query screens with
 * the tab's business last (DEC-259). Thin: the API decides who may
 * (`comms:manage`), which template and blanks are valid, and who gets it.
 */
export async function saveBroadcast(
    id: string | null,
    input: BroadcastInput,
    orgId: string,
) {
    return writeAsOrg(orgId, () =>
        id ? updateBroadcastApi(id, input) : createBroadcastApi(input),
    );
}

/** `at`: an ISO time; null sends now. */
export async function sendBroadcast(
    id: string,
    at: string | null,
    orgId: string,
) {
    return writeAsOrg(orgId, () => sendBroadcastApi(id, at));
}

/** "Send me a test": to the member's own verified phone; never counted. */
export async function sendBroadcastTest(id: string, orgId: string) {
    return writeAsOrg(orgId, () => sendBroadcastTestApi(id));
}

export async function cancelBroadcast(id: string, orgId: string) {
    return writeAsOrg(orgId, () => cancelBroadcastApi(id));
}

export async function deleteBroadcast(id: string, orgId: string) {
    return writeAsOrg(orgId, () => deleteBroadcastApi(id));
}

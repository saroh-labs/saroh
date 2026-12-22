import "server-only";

import type { CrmResult } from "@/lib/api/http";
import { destroy, getJson, mutate, orgBase } from "@/lib/api/http";

import type {
    AssignMode,
    MessagesSettings,
    OptIn,
    QuickReplies,
    QuickReply,
} from "@/lib/messages-settings/queries";

/**
 * Messages › Settings on the API (DEC-306, U4): reads need `message:read`,
 * writes `comms:manage`; the API decides both.
 */
const PATH = "/inbox";

async function read<T>(path: string): Promise<T | null> {
    const base = await orgBase();
    return base ? getJson<T>(`${base}${PATH}${path}`) : null;
}

export const readQuickReplies = () => read<QuickReplies>("/quick-replies");
export const readMessagesSettings = () => read<MessagesSettings>("/settings");
export const readOptIn = () => read<OptIn>("/opt-in");

const SAVE_FAILED = "Couldn't save that. Try again.";

export function postQuickReply(input: {
    shortcut: string;
    body: string;
}): Promise<CrmResult<QuickReply>> {
    return mutate<QuickReply>(
        `${PATH}/quick-replies`,
        "POST",
        input,
        SAVE_FAILED,
    );
}

export function patchQuickReply(
    id: string,
    input: { shortcut: string; body: string },
): Promise<CrmResult<QuickReply>> {
    return mutate<QuickReply>(
        `${PATH}/quick-replies/${encodeURIComponent(id)}`,
        "PATCH",
        input,
        SAVE_FAILED,
    );
}

export function deleteQuickReply(id: string): Promise<CrmResult<unknown>> {
    return destroy(
        `${PATH}/quick-replies/${encodeURIComponent(id)}`,
        "Couldn't delete that quick reply. Try again.",
    );
}

export function putMessagesSettings(input: {
    assignMode: AssignMode;
    alertAfterMinutes: number | null;
    awayOn: boolean;
    awayMessage: string | null;
    notInRotation: string[];
}): Promise<CrmResult<MessagesSettings>> {
    return mutate<MessagesSettings>(
        `${PATH}/settings`,
        "PUT",
        input,
        SAVE_FAILED,
    );
}

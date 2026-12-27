"use server";

import type { EmailLook } from "@saroh/email-blocks";
import { emailLookSchema } from "@saroh/email-blocks";

import { writeAsOrg } from "@/lib/api/assert-active-org";

import {
    patchEmailSender,
    resetEmailWording,
    saveLook,
    sendTestEmail,
} from "./service";

/**
 * The Emails area's writes (DEC-303), each from a React Query screen: the
 * tab's business last, refused when it moved; nothing revalidated (the
 * screen reads its queries again). Thin: the API decides who may
 * (`comms:manage`) and what is valid.
 */

export async function saveEmailLook(
    input: { look: EmailLook; revision: number },
    orgId: string,
) {
    const look = emailLookSchema.safeParse(input.look);
    if (!look.success) {
        return { ok: false as const, error: "That look can't be saved." };
    }
    return writeAsOrg(orgId, () => saveLook(look.data, input.revision));
}

export async function sendEmailTest(
    input: { key: string; message: string; memberUserId?: string },
    orgId: string,
) {
    return writeAsOrg(orgId, () =>
        sendTestEmail(input.key, input.message, input.memberUserId),
    );
}

export async function resetEmail(
    input: { key: string; message: string },
    orgId: string,
) {
    return writeAsOrg(orgId, () => resetEmailWording(input.key, input.message));
}

/** `null` or "" puts a field back to its default. */
export async function saveEmailSender(
    change: { fromName?: string | null; replyTo?: string | null },
    orgId: string,
) {
    return writeAsOrg(orgId, () => patchEmailSender(change));
}

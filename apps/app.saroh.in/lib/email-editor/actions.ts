"use server";

import type { EmailDocument, EmailLook } from "@saroh/email-blocks";

import { writeAsOrg } from "@/lib/api/assert-active-org";

import * as api from "./service";

/**
 * The email editor's Server Actions (U12). Thin: the API checks the
 * document, the locked blocks, `comms:manage` and the revision. Each
 * carries the business the editor opened in, so a save never lands in
 * another business opened in another tab.
 */
export async function saveEmailDraft(
    orgId: string,
    key: string,
    message: string,
    doc: EmailDocument,
    revision: number,
) {
    return writeAsOrg(orgId, () =>
        api.saveEmailDraft(key, message, doc, revision),
    );
}

export async function publishEmail(
    orgId: string,
    key: string,
    message: string,
) {
    return writeAsOrg(orgId, () => api.publishEmail(key, message));
}

export async function sendEmailTest(
    orgId: string,
    key: string,
    message: string,
    memberUserId?: string,
) {
    return writeAsOrg(orgId, () =>
        api.sendEmailTest(key, message, memberUserId),
    );
}

export async function saveLookDraft(
    orgId: string,
    look: EmailLook,
    revision: number,
) {
    return writeAsOrg(orgId, () => api.saveLookDraft(look, revision));
}

export async function publishLook(orgId: string) {
    return writeAsOrg(orgId, () => api.publishLook());
}

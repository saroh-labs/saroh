"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";

import type { WebchatSettings } from "./channels";
import type {
    ConnectWhatsAppInput,
    ManualWhatsAppInput,
} from "./channels-service";
import {
    deleteWhatsApp,
    postConnectWhatsApp,
    postManualWhatsApp,
    putWebchat,
} from "./channels-service";

import type { SendMessageInput, SetConsentInput } from "./service";
import {
    sendMessage as sendMessageApi,
    setConsent as setConsentApi,
} from "./service";

/**
 * Server Actions for lead messaging (S6-002). Thin wrappers that forward the
 * session cookie + active-org header to the S6-001 communications API (via the
 * service); the api resolves the caller from the session and enforces
 * `message:write` / `consent:write`, the consent gate, and provider state.
 * Client components call these — never the api or the DB directly. Each
 * takes the tab's business last (DEC-259, `writeAsOrg`).
 */

export async function sendMessage(input: SendMessageInput, orgId: string) {
    return writeAsOrg(orgId, () => sendMessageApi(input));
}

export async function setConsent(input: SetConsentInput, orgId: string) {
    return writeAsOrg(orgId, () => setConsentApi(input));
}

/**
 * Messages › WhatsApp (DEC-306, U2): connecting the business's own number
 * with what Embedded Signup gave the browser, the developer's pasted
 * details, and disconnecting. The API asks `comms:manage`.
 */
export async function connectWhatsApp(
    input: ConnectWhatsAppInput,
    orgId: string,
) {
    return writeAsOrg(orgId, () => postConnectWhatsApp(input));
}

export async function connectWhatsAppManually(
    input: ManualWhatsAppInput,
    orgId: string,
) {
    return writeAsOrg(orgId, () => postManualWhatsApp(input));
}

export async function disconnectWhatsApp(orgId: string) {
    return writeAsOrg(orgId, () => deleteWhatsApp());
}

/** Messages › Website chat (WA13, U12): on or off, and its words. */
export async function saveWebchat(input: WebchatSettings, orgId: string) {
    return writeAsOrg(orgId, () => putWebchat(input));
}

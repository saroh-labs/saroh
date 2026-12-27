import type { CrmResult } from "@/lib/api/http";
import { apiFetch, destroy, getJson, mutate, orgBase } from "@/lib/api/http";

import type {
    MessagesChannels,
    WebchatSettings,
    WhatsAppChannel,
} from "./channels";
import type { WhatsAppHealth } from "./health";

/**
 * Messages › Channels on the API (DEC-306). Server-only through `http.ts`
 * (next/headers), as `./service.ts`, so the actions file stays importable in
 * tests. Reads need `message:read`,
 * connecting and disconnecting `comms:manage`; the API decides both.
 */
export async function readMessagesChannels(): Promise<MessagesChannels | null> {
    const base = await orgBase();
    if (!base) return null;
    const channels = await getJson<Omit<MessagesChannels, "signup">>(
        `${base}/inbox/channels`,
    );
    if (!channels) return null;
    // 503 while Embedded Signup isn't set up: no ids, not a failure.
    const res = channels.connect.signup
        ? await apiFetch(`${base}/inbox/whatsapp/signup-config`)
        : null;
    const signup = res?.ok
        ? ((await res.json()) as { appId: string; configId: string })
        : null;
    return { ...channels, signup };
}

/**
 * Whether Website chat is released for the business (`MESSAGES_WEBCHAT`):
 * its settings read answers 404 while the switch is off.
 */
export async function readWebchatReleased(): Promise<boolean> {
    const base = await orgBase();
    if (!base) return false;
    return (await getJson<WebchatSettings>(`${base}/inbox/webchat`)) !== null;
}

/** WA15: the number's health; `message:read`. */
export async function readWhatsAppHealth(): Promise<WhatsAppHealth | null> {
    const base = await orgBase();
    if (!base) return null;
    return getJson<WhatsAppHealth>(`${base}/inbox/whatsapp/health`);
}

export interface ConnectWhatsAppInput {
    code: string;
    wabaId: string;
    phoneNumberId: string;
    businessId?: string;
    coexistence?: boolean;
}

export interface ManualWhatsAppInput {
    token: string;
    wabaId: string;
    phoneNumberId: string;
}

export function postConnectWhatsApp(
    input: ConnectWhatsAppInput,
): Promise<CrmResult<WhatsAppChannel>> {
    return mutate<WhatsAppChannel>(
        "/inbox/whatsapp/connect",
        "POST",
        input,
        "WhatsApp didn't accept the connection. Try again in a minute.",
    );
}

export function postManualWhatsApp(
    input: ManualWhatsAppInput,
): Promise<CrmResult<WhatsAppChannel>> {
    return mutate<WhatsAppChannel>(
        "/inbox/whatsapp/manual",
        "POST",
        input,
        "Couldn't connect with those details. Check them and try again.",
    );
}

export function deleteWhatsApp(): Promise<CrmResult<unknown>> {
    return destroy("/inbox/whatsapp", "Couldn't disconnect. Try again.");
}

/** Website chat (WA13): on or off and its words; `comms:manage`. */
export function putWebchat(
    input: WebchatSettings,
): Promise<CrmResult<WebchatSettings>> {
    return mutate<WebchatSettings>(
        "/inbox/webchat",
        "PUT",
        input,
        "Couldn't save the website chat. Try again.",
    );
}

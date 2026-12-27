/**
 * Messages › Channels (DEC-306, WA1, WA10). Client-safe: types, the read
 * and its key; the service is paired in `channels-access.ts`.
 */

/** A connected WhatsApp number, as the API answers it. */
export interface WhatsAppChannel {
    status: "CONNECTED" | "ATTENTION";
    address: string | null;
    name: string | null;
    coexistence: boolean;
    currency: string | null;
    /** GREEN | YELLOW | RED | UNKNOWN. */
    quality: string | null;
    /** TIER_250 … UNLIMITED. */
    messagingLimit: string | null;
    accountId: string | null;
    connectedAt: string;
}

/** Website chat's settings (WA13), as the API answers and saves them. */
export interface WebchatSettings {
    on: boolean;
    greeting: string;
    askName: boolean;
    askContact: boolean;
    offerWhatsApp: boolean;
}

export const GREETING_MAX = 300;

export interface MessagesChannels {
    whatsapp: WhatsAppChannel | null;
    /** Null while Website chat's release switch (`MESSAGES_WEBCHAT`) is off: hidden. */
    webchat: WebchatSettings | null;
    /** `comms:manage`: may connect and disconnect. */
    canManage: boolean;
    connect: { signup: boolean; manual: boolean };
    /** Embedded Signup's public ids; null while it isn't set up. */
    signup: { appId: string; configId: string } | null;
}

/** Meta's quality rating in the merchant's words. */
export function qualityWords(q: string | null): string | null {
    switch (q) {
        case "GREEN":
            return "High";
        case "YELLOW":
            return "Medium";
        case "RED":
            return "Low";
        default:
            return null;
    }
}

/** Meta's messaging tier as "250 new people a day". */
export function limitWords(tier: string | null): string | null {
    if (tier === "UNLIMITED") return "No daily limit";
    const m = /^TIER_(\d+)(K?)$/.exec(tier ?? "");
    if (!m) return null;
    return `${m[1]}${m[2] ? ",000" : ""} new people a day`;
}

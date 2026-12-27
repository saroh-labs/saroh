import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Website chat (WA13, DEC-306 U12): the chat's settings as stored on its
 * `MessageChannel(WEBCHAT).settings`, and the visitor's token.
 *
 * **The token** names one site and one conversation, and is signed, so a
 * visitor can read and write only the chat they started, on the site they
 * started it on:
 *
 *     v1.<conversation id>.<base64url(sig)>
 *
 * `sig` is HMAC-SHA256 over `webchat-visitor\nv1\n<site id>\n<conversation id>`,
 * keyed with the site sign-in code secret (`site-secrets.ts`); the purpose
 * line keeps it apart from every other HMAC under that key, as
 * `waitlist-claim.ts`. Nothing is stored. It never expires: the chat is the
 * visitor's for as long as their browser keeps it, and the server keeps it
 * in an HttpOnly cookie on the site's own host.
 */

const VERSION = "v1";
const PURPOSE = "webchat-visitor";
const TOKEN = /^v1\.([a-z0-9]{8,40})\.([A-Za-z0-9_-]{43})$/;

/** The greeting's longest. */
export const GREETING_MAX = 300;
/** A visitor's message: as long as a site thread's. */
export const VISITOR_TEXT_MAX = 2000;

export interface WebchatSettings {
    greeting: string;
    /** Ask for a name before the first message. */
    askName: boolean;
    /** Ask for an email or phone, to answer after they leave. */
    askContact: boolean;
    /** "Prefer WhatsApp? Chat there", while a number is connected. */
    offerWhatsApp: boolean;
}

export const DEFAULT_SETTINGS: WebchatSettings = {
    greeting: "Hi! How can we help?",
    askName: true,
    askContact: true,
    offerWhatsApp: true,
};

/** The stored JSON as settings; anything missing or odd is the default. */
export function settingsOf(raw: unknown): WebchatSettings {
    const s =
        raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const bool = (k: "askName" | "askContact" | "offerWhatsApp"): boolean => {
        const v = s[k];
        return typeof v === "boolean" ? v : DEFAULT_SETTINGS[k];
    };
    const greeting =
        typeof s.greeting === "string" && s.greeting.trim()
            ? s.greeting.trim().slice(0, GREETING_MAX)
            : DEFAULT_SETTINGS.greeting;
    return {
        greeting,
        askName: bool("askName"),
        askContact: bool("askContact"),
        offerWhatsApp: bool("offerWhatsApp"),
    };
}

function signature(secret: string, siteId: string, id: string): Buffer {
    return createHmac("sha256", secret)
        .update(`${PURPOSE}\n${VERSION}\n${siteId}\n${id}`)
        .digest();
}

export function signVisitorToken(
    secret: string,
    siteId: string,
    conversationId: string,
): string {
    const sig = signature(secret, siteId, conversationId).toString("base64url");
    return [VERSION, conversationId, sig].join(".");
}

/** The conversation a token names on this site; null when forged or another site's. */
export function verifyVisitorToken(
    secret: string,
    siteId: string,
    token: unknown,
): string | null {
    if (typeof token !== "string" || token.length > 120) return null;
    const m = TOKEN.exec(token);
    if (!m) return null;
    const given = Buffer.from(m[2], "base64url");
    const expected = signature(secret, siteId, m[1]);
    return given.length === expected.length && timingSafeEqual(given, expected)
        ? m[1]
        : null;
}

/** "Prefer WhatsApp?": the number as a wa.me link; null without digits. */
export function waLink(address: string | null): string | null {
    const digits = address?.replace(/\D/g, "") ?? "";
    return digits.length >= 6 ? `https://wa.me/${digits}` : null;
}

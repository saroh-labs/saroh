/**
 * Website chat on a merchant's site (WA13, DEC-306 U12): the shapes the API
 * answers, narrowed rather than cast (#264), and the cookie the visitor's
 * chat token lives in. Client-safe: nothing here reads a request.
 */

export interface ChatConfig {
    business: string;
    greeting: string;
    askName: boolean;
    askContact: boolean;
    whatsapp: string | null;
}

export interface ChatMessage {
    id: string;
    from: "visitor" | "business";
    body: string;
    at: string;
}

export type ChatResult<T> =
    | { ok: true; data: T }
    | {
          ok: false;
          reason: "gone" | "busy" | "invalid" | "error";
          message: string;
      };

/**
 * The visitor's chat token: HttpOnly, so no script on the page can read it,
 * and `__Host-`, so it belongs to this one host and no other merchant's
 * site ever receives it (as `customer-session.ts`). A year: the chat is
 * theirs while their browser keeps it.
 */
export const CHAT_COOKIE = "__Host-saroh_chat";
export const CHAT_COOKIE_MAX_AGE_S = 365 * 24 * 60 * 60;
export const CHAT_TOKEN_HEADER = "x-chat-token";
/** A token's shape (`v1.<id>.<sig>`), checked by shape only: the API verifies it. */
export const CHAT_TOKEN = /^v1\.[a-z0-9]{8,40}\.[A-Za-z0-9_-]{43}$/;
export const CHAT_TEXT_MAX = 2000;
/** How often an open chat asks for replies. */
export const CHAT_POLL_MS = 4000;

const str = (v: unknown): v is string => typeof v === "string";

export function isChatConfig(v: unknown): v is ChatConfig {
    if (!v || typeof v !== "object") return false;
    const c = v as Record<string, unknown>;
    return (
        str(c.business) &&
        str(c.greeting) &&
        typeof c.askName === "boolean" &&
        typeof c.askContact === "boolean" &&
        (c.whatsapp === null ||
            (str(c.whatsapp) && c.whatsapp.startsWith("https://wa.me/")))
    );
}

export function chatMessagesOf(v: unknown): ChatMessage[] | null {
    if (!Array.isArray(v)) return null;
    const out: ChatMessage[] = [];
    for (const m of v) {
        if (!m || typeof m !== "object") return null;
        const r = m as Record<string, unknown>;
        if (
            !str(r.id) ||
            !str(r.body) ||
            !str(r.at) ||
            (r.from !== "visitor" && r.from !== "business")
        ) {
            return null;
        }
        out.push({ id: r.id, from: r.from, body: r.body, at: r.at });
    }
    return out;
}

/** New messages after the ones held, without repeats, oldest first. */
export function mergeMessages(
    held: ChatMessage[],
    fresh: ChatMessage[],
): ChatMessage[] {
    const seen = new Set(held.map((m) => m.id));
    return [...held, ...fresh.filter((m) => !seen.has(m.id))];
}

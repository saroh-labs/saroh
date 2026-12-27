import { serverApiUrl, serverReadSignal } from "./api-url";

/**
 * A customer's stop for one kind of a business's emails (DEC-305). Server
 * side only: read and written server-to-server, as the review page is,
 * since a browser here can't reach the API (CORS). The API decides
 * everything from the token; the address never reaches this page.
 */
const API_URL = serverApiUrl();

export interface EmailStopView {
    business: string;
    /** "back-in-stock emails" */
    emails: string;
    stopped: boolean;
    theme: Record<string, string> | null;
}

export type EmailStopLookup =
    | { ok: true; stop: EmailStopView }
    | { ok: false; reason: "missing" | "unavailable" };

function isView(v: unknown): v is EmailStopView {
    if (typeof v !== "object" || v === null) return false;
    const o = v as Record<string, unknown>;
    return (
        typeof o.business === "string" &&
        typeof o.emails === "string" &&
        typeof o.stopped === "boolean" &&
        typeof o.theme === "object"
    );
}

const url = (token: string) =>
    `${API_URL}/public/email-stops/${encodeURIComponent(token)}`;

export async function getEmailStop(token: string): Promise<EmailStopLookup> {
    try {
        const res = await fetch(url(token), {
            cache: "no-store",
            headers: { accept: "application/json" },
            signal: serverReadSignal(),
        });
        if (res.status === 404) return { ok: false, reason: "missing" };
        const body: unknown = await res.json().catch(() => null);
        return res.ok && isView(body)
            ? { ok: true, stop: body }
            : { ok: false, reason: "unavailable" };
    } catch {
        return { ok: false, reason: "unavailable" };
    }
}

/** Stop (`true`) or start again (`false`); the page's own words on failure. */
export async function setEmailStop(
    token: string,
    stop: boolean,
): Promise<{ ok: true } | { ok: false; message: string }> {
    try {
        const res = await fetch(url(token), {
            method: stop ? "POST" : "DELETE",
            cache: "no-store",
            headers: { accept: "application/json" },
        });
        if (res.ok) return { ok: true };
        if (res.status === 429) {
            return {
                ok: false,
                message:
                    "That's a lot at once. Wait a few minutes and try again.",
            };
        }
        if (res.status === 404) {
            return { ok: false, message: "This link no longer works." };
        }
    } catch {
        // Said below.
    }
    return {
        ok: false,
        message: "Something went wrong on our side. Try again.",
    };
}

"use server";

import { cookies, headers } from "next/headers";

import { sitesFetch } from "@/lib/customer-session";
import { servedHost, siteOrigin } from "@/lib/origin";
import { getSiteForHost } from "@/lib/publication";
import type { ChatMessage, ChatResult } from "@/lib/site-chat";
import {
    CHAT_COOKIE,
    CHAT_COOKIE_MAX_AGE_S,
    CHAT_TEXT_MAX,
    CHAT_TOKEN,
    chatMessagesOf,
} from "@/lib/site-chat";
import { testMode } from "@/lib/test-release";

/**
 * Website chat on a merchant's site (WA13, DEC-306 U12): start a chat,
 * write in it, and read it. Each runs on this server: the site comes from
 * the host this request is on (never from the browser), every call
 * carries the signed relay, and the visitor's token lives in an HttpOnly
 * `__Host-` cookie this server sets and reads, so no script on the page
 * can take it. Every action checks `Origin` first; a test release sends
 * nothing.
 */

const ERROR = {
    ok: false as const,
    reason: "error" as const,
    message: "We couldn't send that. Check your connection and try again.",
};
const GONE = {
    ok: false as const,
    reason: "gone" as const,
    message: "This chat isn't open any more.",
};
const BUSY = {
    ok: false as const,
    reason: "busy" as const,
    message: "That's a lot of messages at once. Wait a minute and try again.",
};
const INVALID = {
    ok: false as const,
    reason: "invalid" as const,
    message: "Write a message first.",
};

async function hostSiteId(): Promise<string | null> {
    const resolved = await getSiteForHost(servedHost(await headers()));
    return resolved?.siteId ?? null;
}

async function token(): Promise<string | null> {
    const value = (await cookies()).get(CHAT_COOKIE)?.value;
    return value && CHAT_TOKEN.test(value) ? value : null;
}

async function keep(value: string): Promise<void> {
    (await cookies()).set({
        name: CHAT_COOKIE,
        value,
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
        maxAge: CHAT_COOKIE_MAX_AGE_S,
    });
}

async function forget(): Promise<void> {
    (await cookies()).set({
        name: CHAT_COOKIE,
        value: "",
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
        expires: new Date(0),
    });
}

const text = (v: unknown, max: number): string | null => {
    if (typeof v !== "string") return null;
    const t = v.trim();
    return t && t.length <= max ? t : null;
};

/** What the answer says, as a result; a 404 forgets the chat. */
async function messagesOf(res: Response): Promise<ChatResult<ChatMessage[]>> {
    if (res.status === 404) {
        await forget();
        return GONE;
    }
    if (res.status === 429) return BUSY;
    if (!res.ok) return ERROR;
    const list = chatMessagesOf(await res.json().catch(() => null));
    return list ? { ok: true, data: list } : ERROR;
}

/** Start a chat with its first message; who to answer is optional. */
export async function startChat(
    input: unknown,
): Promise<ChatResult<ChatMessage[]>> {
    if (!(await siteOrigin())) return ERROR;
    if (await testMode()) return ERROR;
    const r =
        typeof input === "object" && input !== null
            ? (input as Record<string, unknown>)
            : {};
    const body = text(r.body, CHAT_TEXT_MAX);
    if (!body) return INVALID;
    const siteId = await hostSiteId();
    if (!siteId) return ERROR;
    const sent: Record<string, string> = { body };
    const name = text(r.name, 80);
    const contact = text(r.contact, 120);
    if (name) sent.name = name;
    if (contact) sent.contact = contact;
    const call = await sitesFetch(`${encodeURIComponent(siteId)}/chat`, {
        method: "POST",
        body: sent,
    });
    if (!call.ok) return ERROR;
    if (call.res.status === 429) return BUSY;
    if (!call.res.ok) return ERROR;
    const answer = (await call.res.json().catch(() => null)) as {
        token?: unknown;
        messages?: unknown;
    } | null;
    const list = chatMessagesOf(answer?.messages);
    if (
        typeof answer?.token !== "string" ||
        !CHAT_TOKEN.test(answer.token) ||
        !list
    ) {
        return ERROR;
    }
    await keep(answer.token);
    return { ok: true, data: list };
}

/** Write again in the chat this browser holds. */
export async function sendChat(
    input: unknown,
): Promise<ChatResult<ChatMessage[]>> {
    if (!(await siteOrigin())) return ERROR;
    if (await testMode()) return ERROR;
    const body = text(input, CHAT_TEXT_MAX);
    if (!body) return INVALID;
    const held = await token();
    if (!held) return GONE;
    const siteId = await hostSiteId();
    if (!siteId) return ERROR;
    const call = await sitesFetch(
        `${encodeURIComponent(siteId)}/chat/messages`,
        {
            method: "POST",
            body: { body },
            chatToken: held,
        },
    );
    return call.ok ? messagesOf(call.res) : ERROR;
}

/**
 * The chat this browser holds, after the last message the panel has; an
 * empty list and no error when there is no chat yet.
 */
export async function chatMessages(
    after: unknown,
): Promise<ChatResult<ChatMessage[]> & { held?: boolean }> {
    if (!(await siteOrigin())) return ERROR;
    const held = await token();
    if (!held) return { ok: true, data: [], held: false };
    const siteId = await hostSiteId();
    if (!siteId) return ERROR;
    const q =
        typeof after === "string" && /^[\w-]{1,40}$/.test(after)
            ? `?after=${encodeURIComponent(after)}`
            : "";
    const call = await sitesFetch(
        `${encodeURIComponent(siteId)}/chat/messages${q}`,
        { chatToken: held },
    );
    if (!call.ok) return ERROR;
    const result = await messagesOf(call.res);
    return result.ok ? { ...result, held: true } : result;
}

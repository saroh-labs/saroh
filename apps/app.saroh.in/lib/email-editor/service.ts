import "server-only";

import type { EmailDocument, EmailLook } from "@saroh/email-blocks";

import { apiFetch, getJson, orgBase, readError } from "@/lib/api/http";

import type { EmailLookView, EmailView, EmailWrite } from "./types";

/**
 * The email editor's reads and writes (ADR-012, U12) against
 * `…/customer-emails`. Each write reads its own answer so a 409 (someone
 * saved since this editor opened) is told from any other refusal.
 */
const BASE = "/customer-emails";

/** One email, or null when this business doesn't send it (404). */
export async function readEmail(key: string): Promise<EmailView | null> {
    const base = await orgBase();
    if (!base) return null;
    return getJson<EmailView>(`${base}${BASE}/${encodeURIComponent(key)}`);
}

/** Who the email is from, for the From line; null when it couldn't be read. */
export async function readEmailSender(): Promise<{
    fromName: string | null;
    replyTo: string | null;
} | null> {
    const base = await orgBase();
    if (!base) return null;
    const res = await apiFetch(`${base}${BASE}/sender`).catch(() => null);
    if (!res?.ok) return null;
    return (await res.json().catch(() => null)) as {
        fromName: string | null;
        replyTo: string | null;
    } | null;
}

async function write<T>(
    path: string,
    method: "PUT" | "POST",
    body: unknown,
    fallback: string,
): Promise<EmailWrite<T>> {
    const base = await orgBase();
    if (!base) {
        return {
            ok: false,
            error: "No business is open. Choose one and try again.",
        };
    }
    const res = await apiFetch(`${base}${BASE}${path}`, {
        method,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data: unknown = await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: data as T };
    return {
        ok: false,
        error:
            res.status >= 500 ? fallback : readError(data as never, fallback),
        ...(res.status === 409 ? { conflict: true } : {}),
    };
}

const msg = (key: string, message: string) =>
    `/${encodeURIComponent(key)}/messages/${encodeURIComponent(message)}`;

export function saveEmailDraft(
    key: string,
    message: string,
    doc: EmailDocument,
    revision: number,
) {
    return write<EmailView>(
        `${msg(key, message)}/draft`,
        "PUT",
        { doc, revision },
        "Couldn't save.",
    );
}

export function publishEmail(key: string, message: string) {
    return write<EmailView>(
        `${msg(key, message)}/publish`,
        "POST",
        undefined,
        "Couldn't publish. Try again.",
    );
}

export function sendEmailTest(
    key: string,
    message: string,
    memberUserId?: string,
) {
    return write<{ sentTo: string; via: "business" | "saroh" }>(
        `${msg(key, message)}/test`,
        "POST",
        memberUserId ? { memberUserId } : undefined,
        "Couldn't send the test. Try again.",
    );
}

export function saveLookDraft(look: EmailLook, revision: number) {
    return write<Omit<EmailLookView, "brand"> & Partial<EmailLookView>>(
        "/look/draft",
        "PUT",
        { look, revision },
        "Couldn't save.",
    );
}

export function publishLook() {
    return write<EmailLookView>(
        "/look/publish",
        "POST",
        undefined,
        "Couldn't publish the look. Try again.",
    );
}

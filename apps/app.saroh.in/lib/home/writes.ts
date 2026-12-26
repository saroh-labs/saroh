import type { ApiResult } from "@/lib/api/failure";
import { toFailure } from "@/lib/api/failure";
import { apiFetch, orgBase } from "@/lib/api/http";

import type { HomeDoneItem } from "./cards-model";

/**
 * Home's own writes (DEC-307): Snooze, done today, and the Send prices
 * draft. Server-only HTTP; `actions.ts` wraps each for the client.
 */

const NO_BUSINESS = "No business is open. Choose one and try again.";

async function call<T>(
    path: string,
    init: { method: "GET" | "POST" | "DELETE"; body?: unknown },
    fallback: string,
): Promise<ApiResult<T>> {
    const base = await orgBase();
    if (!base) return { ok: false, error: NO_BUSINESS };
    const res = await apiFetch(`${base}/home${path}`, {
        method: init.method,
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
    const data: unknown = await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: (data ?? {}) as T };
    return toFailure(data, fallback);
}

/** Snooze a row till tomorrow morning, for this person only. */
export function snoozeNeed(
    needId: string,
): Promise<ApiResult<{ needId: string; until: string }>> {
    return call(
        "/snooze",
        { method: "POST", body: { needId } },
        "It couldn't be snoozed.",
    );
}

/** Bring a snoozed row back now. */
export function unsnoozeNeed(needId: string): Promise<ApiResult<unknown>> {
    return call(
        `/snooze/${encodeURIComponent(needId)}`,
        { method: "DELETE" },
        "It couldn't be brought back.",
    );
}

export interface DoneInput {
    action: string;
    needId: string;
    recordId: string;
    label: string;
}

/** A Home action finished: counted in done today. */
export function recordDone(input: DoneInput): Promise<ApiResult<HomeDoneItem>> {
    return call(
        "/done",
        { method: "POST", body: input },
        "It couldn't be added to done today.",
    );
}

/** Take one of your own off done today (it was undone). */
export function removeDone(id: string): Promise<ApiResult<unknown>> {
    return call(
        `/done/${encodeURIComponent(id)}`,
        { method: "DELETE" },
        "It couldn't be taken off done today.",
    );
}

/** Send prices: a draft reply listing the business's priced services. */
export function readPriceReply(
    contactId: string,
): Promise<ApiResult<{ text: string; services: number }>> {
    return call(
        `/price-reply?contactId=${encodeURIComponent(contactId)}`,
        { method: "GET" },
        "The prices couldn't be read.",
    );
}

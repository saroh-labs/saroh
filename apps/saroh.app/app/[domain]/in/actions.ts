"use server";

import { isScanAnswer, scanKeysOf } from "@/lib/check-in";
import { accountFetch } from "@/lib/customer-session";
import { siteOrigin } from "@/lib/origin";
import { testMode } from "@/lib/test-release";
import type { CheckInResult } from "@saroh/site-blocks";

const CHOICE = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * The member taps Check in (DEC-313): the API decides and saves, once.
 * `Origin` is checked first, as every action on a site is.
 */
export interface CheckInInput {
    k?: string;
    t?: string;
    choice?: string;
}

export async function checkInNow(input: CheckInInput): Promise<CheckInResult> {
    if (!(await siteOrigin())) return { ok: false, reason: "offline" };
    if (await testMode()) return { ok: false, reason: "test-release" };
    const keys = scanKeysOf({ k: input.k, t: input.t });
    const choice =
        typeof input.choice === "string" && CHOICE.test(input.choice)
            ? input.choice
            : undefined;
    const call = await accountFetch("check-in", {
        method: "POST",
        body: { ...keys, ...(choice ? { choice } : {}) },
    });
    if (!call) return { ok: false, reason: "signed-out" };
    if (!call.ok) return { ok: false, reason: "offline" };
    if (call.res.status === 401) return { ok: false, reason: "signed-out" };
    if (call.res.status === 429) return { ok: false, reason: "busy" };
    if (!call.res.ok) return { ok: false, reason: "offline" };
    const body: unknown = await call.res.json().catch(() => null);
    return isScanAnswer(body)
        ? { ok: true, answer: body }
        : { ok: false, reason: "offline" };
}

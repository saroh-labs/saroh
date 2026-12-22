"use server";

import type {
    BatchJoinBody,
    BatchJoined,
    BookingResult,
    MemberBatches,
} from "@saroh/site-blocks";
import {
    isBatchJoined,
    isMemberBatches,
    OFFLINE_RESULT,
    resultOf,
    TEST_RELEASE_MESSAGE,
    TEST_RELEASE_REASON,
} from "@saroh/site-blocks";

import { accountFetch } from "@/lib/customer-session";
import { siteOrigin } from "@/lib/origin";
import { testMode } from "@/lib/test-release";

import { batchJoinBody } from "@/lib/batch-join";

/*
 * Weekly batches on a merchant's site (DEC-315): the signed-in member's
 * standing, and joining a batch or its waitlist, through this server with
 * the customer's session (`public/site-accounts/batches`). Origin first,
 * like every action here; a test release joins nobody (DEC-071).
 */

const TROUBLE = "Something went wrong on our side. Please try again.";
const ID = /^[A-Za-z0-9_-]{1,64}$/;

export async function batchStanding(): Promise<BookingResult<MemberBatches>> {
    if (!(await siteOrigin())) {
        return { ok: false, status: 403, message: TROUBLE };
    }
    const call = await accountFetch("batches");
    if (!call) {
        return {
            ok: false,
            status: 401,
            message: "Sign in first.",
            reason: "signed-out",
        };
    }
    if (!call.ok) return OFFLINE_RESULT;
    return resultOf(
        call.res.status,
        await call.res.json().catch(() => null),
        isMemberBatches,
    );
}

export async function joinBatch(
    batchId: unknown,
    request: unknown,
    waitlist: unknown,
): Promise<BookingResult<BatchJoined>> {
    if (!(await siteOrigin())) {
        return { ok: false, status: 403, message: TROUBLE };
    }
    if (await testMode()) {
        return {
            ok: false,
            status: 409,
            message: TEST_RELEASE_MESSAGE,
            reason: TEST_RELEASE_REASON,
        };
    }
    const body: BatchJoinBody | null = batchJoinBody(request);
    if (typeof batchId !== "string" || !ID.test(batchId) || !body) {
        return { ok: false, status: 400, message: TROUBLE };
    }
    const call = await accountFetch(
        `batches/${batchId}/${waitlist === true ? "waitlist" : "join"}`,
        { method: "POST", body },
    );
    if (!call) {
        return {
            ok: false,
            status: 401,
            message: "Sign in to join.",
            reason: "signed-out",
        };
    }
    if (!call.ok) return OFFLINE_RESULT;
    return resultOf(
        call.res.status,
        await call.res.json().catch(() => null),
        isBatchJoined,
    );
}

/** Leave a batch (DEC-315): this week's classes stay booked, later ones go. */
export async function leaveBatch(
    batchId: unknown,
): Promise<BookingResult<{ keptUntil: string }>> {
    if (!(await siteOrigin())) {
        return { ok: false, status: 403, message: TROUBLE };
    }
    if (await testMode()) {
        return {
            ok: false,
            status: 409,
            message: TEST_RELEASE_MESSAGE,
            reason: TEST_RELEASE_REASON,
        };
    }
    if (typeof batchId !== "string" || !ID.test(batchId)) {
        return { ok: false, status: 400, message: TROUBLE };
    }
    const call = await accountFetch(`batches/${batchId}/leave`, {
        method: "POST",
    });
    if (!call) {
        return {
            ok: false,
            status: 401,
            message: "Sign in to leave the batch.",
            reason: "signed-out",
        };
    }
    if (!call.ok) return OFFLINE_RESULT;
    return resultOf(
        call.res.status,
        await call.res.json().catch(() => null),
        (v): v is { keptUntil: string } =>
            typeof v === "object" &&
            v !== null &&
            typeof (v as { keptUntil?: unknown }).keptUntil === "string",
    );
}

/** Take the batch place held for the member (BATCH_PLACE_OFFER, DEC-315). */
export async function takeBatchPlace(
    batchId: unknown,
): Promise<BookingResult<{ booked: number }>> {
    if (!(await siteOrigin())) {
        return { ok: false, status: 403, message: TROUBLE };
    }
    if (await testMode()) {
        return {
            ok: false,
            status: 409,
            message: TEST_RELEASE_MESSAGE,
            reason: TEST_RELEASE_REASON,
        };
    }
    if (typeof batchId !== "string" || !ID.test(batchId)) {
        return { ok: false, status: 400, message: TROUBLE };
    }
    const call = await accountFetch(`batches/${batchId}/take`, {
        method: "POST",
    });
    if (!call) {
        return {
            ok: false,
            status: 401,
            message: "Sign in to take your place.",
            reason: "signed-out",
        };
    }
    if (!call.ok) return OFFLINE_RESULT;
    return resultOf(
        call.res.status,
        await call.res.json().catch(() => null),
        (v): v is { booked: number } =>
            typeof v === "object" &&
            v !== null &&
            typeof (v as { booked?: unknown }).booked === "number",
    );
}

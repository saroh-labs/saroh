"use server";

import type {
    BookingLookup,
    BookingResult,
    BookResult,
    CreditAnswer,
    OwnStarts,
    SignedInBookRequest,
    WaitlistJoined,
    WaitlistPlaces,
} from "@saroh/site-blocks";
import {
    isBookResult,
    isCreditAnswer,
    isOwnStarts,
    isWaitlistJoined,
    isWaitlistLeft,
    isWaitlistPlaces,
    OFFLINE_RESULT,
    resultOf,
    TEST_RELEASE_MESSAGE,
    TEST_RELEASE_REASON,
} from "@saroh/site-blocks";

import { getBooking } from "@/lib/account-area";
import { accountBookingBody } from "@/lib/account-booking";
import { accountFetch } from "@/lib/customer-session";
import { siteOrigin } from "@/lib/origin";
import { testMode } from "@/lib/test-release";

/**
 * Booking on a merchant's site, signed in (round-2 plan A, A9; ADR-011).
 * Sign-in is always on, so this is how every booking page books: through
 * this server, with the customer's session from its host-only cookie and
 * the signed relay, to `POST public/site-accounts/bookings`. The booker is
 * the account's; the page never sends an email or a phone.
 *
 * It answers the page in the page's own terms (`resultOf`): the booking, or
 * words for the customer with the API's reason ("already-booked",
 * "signed-out"). Checks `Origin` first, like every action here.
 */

const TROUBLE = "Something went wrong on our side. Please try again.";

/**
 * A test release (DEC-071, T6): nothing is booked, held or joined, and
 * nothing is sent. The page shows its stop for this reason.
 */
const TEST_REFUSAL = {
    ok: false as const,
    status: 409,
    message: TEST_RELEASE_MESSAGE,
    reason: TEST_RELEASE_REASON,
};

export async function bookSignedIn(
    request: SignedInBookRequest,
): Promise<BookingResult<BookResult>> {
    if (!(await siteOrigin())) {
        return { ok: false, status: 403, message: TROUBLE };
    }
    if (await testMode()) return TEST_REFUSAL;
    const body = accountBookingBody(request);
    if (!body) return { ok: false, status: 400, message: TROUBLE };
    const call = await accountFetch("bookings", { method: "POST", body });
    // No session cookie at all: sign in first.
    if (!call) {
        return {
            ok: false,
            status: 401,
            message: "Sign in to book.",
            reason: "signed-out",
        };
    }
    if (!call.ok) return OFFLINE_RESULT;
    return resultOf(
        call.res.status,
        await call.res.json().catch(() => null),
        isBookResult,
    );
}

const MAX_ID = 64;

const REF = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * One of the signed-in customer's own bookings by its reference (U9): the
 * booking page's booked step, read again after Back and Forward. Through
 * the customer's session only (`me/bookings/:ref`): signed out, or someone
 * else's, it is "missing". No public read by reference exists.
 */
export async function findMyBooking(ref: unknown): Promise<BookingLookup> {
    if (!(await siteOrigin())) return { ok: false, reason: "unavailable" };
    if (typeof ref !== "string" || !REF.test(ref)) {
        return { ok: false, reason: "missing" };
    }
    return getBooking(ref);
}

/**
 * The class credit the signed-in customer could pay with (round-2 A10), for
 * the pay step: `GET public/site-accounts/bookings/credit` with the session.
 * The API decides what is on offer; the page books with what this returns.
 * Without a session there is no credit to offer — not an error. Its
 * argument comes from the browser, so it is read as unknown.
 */
export async function creditFor(
    request: unknown,
): Promise<BookingResult<CreditAnswer>> {
    if (!(await siteOrigin())) {
        return { ok: false, status: 403, message: TROUBLE };
    }
    const r = (request && typeof request === "object" ? request : {}) as Record<
        string,
        unknown
    >;
    const serviceId = typeof r.serviceId === "string" ? r.serviceId.trim() : "";
    const startAt = typeof r.startAt === "string" ? r.startAt.trim() : "";
    if (
        !serviceId ||
        serviceId.length > MAX_ID ||
        !startAt ||
        Number.isNaN(Date.parse(startAt))
    ) {
        return { ok: false, status: 400, message: TROUBLE };
    }
    const query = new URLSearchParams({ serviceId, startAt });
    const call = await accountFetch(`bookings/credit?${query}`);
    if (!call) return { ok: true, value: { credit: null } };
    if (!call.ok) return OFFLINE_RESULT;
    return resultOf(
        call.res.status,
        await call.res.json().catch(() => null),
        isCreditAnswer,
    );
}

/**
 * The signed-in customer's own confirmed bookings and live holds of one
 * service over the times on show (plan 2026-12-07-001 KTD-9), so the page
 * marks them before the press: `GET public/site-accounts/bookings/mine`
 * with the session. Signed out there are none — not an error. The API caps
 * the range and the rate; any failure is the page's, which then marks
 * nothing. Its argument comes from the browser, so it is read as unknown.
 */
export async function ownStartsFor(
    request: unknown,
): Promise<BookingResult<OwnStarts>> {
    if (!(await siteOrigin())) {
        return { ok: false, status: 403, message: TROUBLE };
    }
    const r = (request && typeof request === "object" ? request : {}) as Record<
        string,
        unknown
    >;
    const serviceId = typeof r.serviceId === "string" ? r.serviceId.trim() : "";
    const from = typeof r.from === "string" ? r.from.trim() : "";
    const to = typeof r.to === "string" ? r.to.trim() : "";
    if (
        !serviceId ||
        serviceId.length > MAX_ID ||
        Number.isNaN(Date.parse(from)) ||
        Number.isNaN(Date.parse(to))
    ) {
        return { ok: false, status: 400, message: TROUBLE };
    }
    const query = new URLSearchParams({ serviceId, from, to });
    const call = await accountFetch(`bookings/mine?${query}`);
    if (!call) return { ok: true, value: { starts: [] } };
    if (!call.ok) return OFFLINE_RESULT;
    return resultOf(
        call.res.status,
        await call.res.json().catch(() => null),
        isOwnStarts,
    );
}

// ── A full class's waitlist (round-2 A12) ────────────────────────────────

/** A session named by the browser: a service id and an instant. */
function sessionOf(
    request: unknown,
): { serviceId: string; startAt: string } | null {
    const r = (request && typeof request === "object" ? request : {}) as Record<
        string,
        unknown
    >;
    const serviceId = typeof r.serviceId === "string" ? r.serviceId.trim() : "";
    const startAt = typeof r.startAt === "string" ? r.startAt.trim() : "";
    if (
        !serviceId ||
        serviceId.length > MAX_ID ||
        !startAt ||
        Number.isNaN(Date.parse(startAt))
    ) {
        return null;
    }
    return { serviceId, startAt };
}

/**
 * The signed-in customer's places in line for one service's classes:
 * `GET public/site-accounts/waitlist`. Without a session they hold none —
 * not an error.
 */
export async function waitlistFor(
    request: unknown,
): Promise<BookingResult<WaitlistPlaces>> {
    if (!(await siteOrigin())) {
        return { ok: false, status: 403, message: TROUBLE };
    }
    const r = (request && typeof request === "object" ? request : {}) as Record<
        string,
        unknown
    >;
    const serviceId = typeof r.serviceId === "string" ? r.serviceId.trim() : "";
    if (!serviceId || serviceId.length > MAX_ID) {
        return { ok: false, status: 400, message: TROUBLE };
    }
    const query = new URLSearchParams({ serviceId });
    const call = await accountFetch(`waitlist?${query}`);
    if (!call) return { ok: true, value: { places: [] } };
    if (!call.ok) return OFFLINE_RESULT;
    return resultOf(
        call.res.status,
        await call.res.json().catch(() => null),
        isWaitlistPlaces,
    );
}

/** Join a full class's line: `POST public/site-accounts/waitlist`. */
export async function joinWaitlist(
    request: unknown,
): Promise<BookingResult<WaitlistJoined>> {
    if (!(await siteOrigin())) {
        return { ok: false, status: 403, message: TROUBLE };
    }
    if (await testMode()) return TEST_REFUSAL;
    const session = sessionOf(request);
    if (!session) return { ok: false, status: 400, message: TROUBLE };
    // The name typed in Your details fills a contact that has none.
    const typed = (request as { bookerName?: unknown }).bookerName;
    const bookerName =
        typeof typed === "string" ? typed.trim().slice(0, 128) : "";
    const body = bookerName ? { ...session, bookerName } : session;
    const call = await accountFetch("waitlist", { method: "POST", body });
    if (!call) {
        return {
            ok: false,
            status: 401,
            message: "Sign in to join the waitlist.",
            reason: "signed-out",
        };
    }
    if (!call.ok) return OFFLINE_RESULT;
    return resultOf(
        call.res.status,
        await call.res.json().catch(() => null),
        isWaitlistJoined,
    );
}

/** Leave it: `POST public/site-accounts/waitlist/leave`. */
export async function leaveWaitlist(
    request: unknown,
): Promise<BookingResult<{ left: boolean }>> {
    if (!(await siteOrigin())) {
        return { ok: false, status: 403, message: TROUBLE };
    }
    if (await testMode()) return TEST_REFUSAL;
    const body = sessionOf(request);
    if (!body) return { ok: false, status: 400, message: TROUBLE };
    const call = await accountFetch("waitlist/leave", { method: "POST", body });
    if (!call) {
        return {
            ok: false,
            status: 401,
            message: "Sign in again to leave the waitlist.",
            reason: "signed-out",
        };
    }
    if (!call.ok) return OFFLINE_RESULT;
    return resultOf(
        call.res.status,
        await call.res.json().catch(() => null),
        isWaitlistLeft,
    );
}

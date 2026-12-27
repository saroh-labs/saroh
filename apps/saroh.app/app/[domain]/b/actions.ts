"use server";

import { headers } from "next/headers";

import type {
    AccountCancelAnswer,
    AccountMoveAnswer,
    AccountTimesAnswer,
} from "@saroh/site-blocks";
import { TEST_RELEASE_REFUSAL } from "@saroh/site-blocks";

import {
    cancelResult,
    isBookingRow,
    timesResult,
} from "@/lib/account-bookings-shape";
import { refusalMessage } from "@/lib/account-shape";
import { BOOKING_LINK_TOKEN } from "@/lib/booking-link";
import { sitesFetch } from "@/lib/customer-session";
import { servedHost, siteOrigin } from "@/lib/origin";
import { getSiteForHost } from "@/lib/publication";
import { testMode } from "@/lib/test-release";

/**
 * A reminder's link for one booking (DEC-314): its free times, a move and
 * a cancel, each a press on `/b/‹token›`, never on opening. Each runs on
 * this server for the site this request is on (never one the browser
 * names), carries the signed relay, checks `Origin` first, and refuses on
 * a test release before anything is sent. The API's own words reach the
 * member where they were written for them (a 409's "That time has gone").
 */

const OFFLINE =
    "Couldn't reach the business. Nothing changed. Check your connection and try again.";
const GONE = "This link doesn't open a booking any more.";

async function siteAndToken(token: unknown): Promise<string | null> {
    if (typeof token !== "string" || !BOOKING_LINK_TOKEN.test(token)) {
        return null;
    }
    const resolved = await getSiteForHost(servedHost(await headers()));
    return resolved?.siteId
        ? `${encodeURIComponent(resolved.siteId)}/booking-link/${encodeURIComponent(token)}`
        : null;
}

async function call<T>(
    token: unknown,
    path: string,
    init: { method?: string; body?: unknown },
    read: (body: unknown) => T | null,
): Promise<{ ok: true; value: T } | { ok: false; message: string }> {
    const base = await siteAndToken(token);
    if (!base) return { ok: false, message: GONE };
    const res = await sitesFetch(`${base}${path}`, init);
    if (!res.ok) return { ok: false, message: OFFLINE };
    const body: unknown = await res.res.json().catch(() => null);
    if (res.res.ok) {
        const value = read(body);
        return value === null
            ? { ok: false, message: OFFLINE }
            : { ok: true, value };
    }
    if (res.res.status === 404) return { ok: false, message: GONE };
    return {
        ok: false,
        message: refusalMessage(res.res.status, body, OFFLINE),
    };
}

export async function linkTimes(token: string): Promise<AccountTimesAnswer> {
    if (!(await siteOrigin())) return { ok: false, message: OFFLINE };
    const got = await call(token, "/times", {}, timesResult);
    return got.ok ? { ok: true, times: got.value } : got;
}

export async function linkMove(
    token: string,
    startAt: string,
): Promise<AccountMoveAnswer> {
    if (!(await siteOrigin())) return { ok: false, message: OFFLINE };
    if (await testMode()) return TEST_RELEASE_REFUSAL;
    const at = new Date(typeof startAt === "string" ? startAt : "");
    if (Number.isNaN(at.getTime())) return { ok: false, message: OFFLINE };
    const got = await call(
        token,
        "/move",
        { method: "POST", body: { startAt: at.toISOString() } },
        (b) => (isBookingRow(b) ? b : null),
    );
    return got.ok ? { ok: true, booking: got.value, told: true } : got;
}

export async function linkCancel(token: string): Promise<AccountCancelAnswer> {
    if (!(await siteOrigin())) return { ok: false, message: OFFLINE };
    if (await testMode()) return TEST_RELEASE_REFUSAL;
    const got = await call(token, "/cancel", { method: "POST" }, cancelResult);
    return got.ok ? { ok: true, result: got.value } : got;
}

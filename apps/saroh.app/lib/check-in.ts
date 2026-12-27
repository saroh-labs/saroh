import type { Metadata } from "next";

import type { ScanAnswer, ScanKeys } from "@saroh/site-blocks";

import { accountFetch, checkInFetch } from "./customer-session";

export type { ScanAnswer, ScanKeys };

/*
 * The desk poster's scan page (DEC-313, FD-VG2-2-Scan-Flow): what the API
 * says a scan would do, read on this server with the signed relay, and the
 * member's own session when there is one.
 */

const KEY = /^[A-Za-z0-9_-]{1,64}$/;

/** The poster's key and the tablet's code from the address, checked. */
export function scanKeysOf(
    params: Record<string, string | string[] | undefined>,
): ScanKeys {
    const one = (v: string | string[] | undefined) =>
        typeof v === "string" && KEY.test(v) ? v : undefined;
    return { k: one(params.k), t: one(params.t) };
}

function query(keys: ScanKeys & { choice?: string }): string {
    const q = new URLSearchParams();
    if (keys.k) q.set("k", keys.k);
    if (keys.t) q.set("t", keys.t);
    if (keys.choice) q.set("choice", keys.choice);
    return q.toString();
}

export function isScanAnswer(v: unknown): v is ScanAnswer {
    return (
        !!v &&
        typeof v === "object" &&
        typeof (v as { state?: unknown }).state === "string" &&
        typeof (v as { business?: unknown }).business === "string"
    );
}

/** Signed out: is the poster still good? Null when the API can't say. */
export async function readPosterState(
    keys: ScanKeys,
): Promise<{ state: "ok" | "off" | "old"; business: string } | null> {
    const call = await checkInFetch(`poster?${query(keys)}`);
    if (!call.ok || !call.res.ok) return null;
    const body = (await call.res.json().catch(() => null)) as {
        state?: unknown;
        business?: unknown;
    } | null;
    if (
        !body ||
        (body.state !== "ok" && body.state !== "off" && body.state !== "old") ||
        typeof body.business !== "string"
    ) {
        return null;
    }
    return { state: body.state, business: body.business };
}

/**
 * Signed in: what a tap would do. `signed-out` when there is no session
 * (or it ended), `failed` when the API can't say.
 */
export async function readScanPreview(
    keys: ScanKeys,
): Promise<ScanAnswer | "signed-out" | "failed"> {
    const call = await accountFetch(`check-in?${query(keys)}`);
    if (!call) return "signed-out";
    if (!call.ok) return "failed";
    if (call.res.status === 401) return "signed-out";
    if (!call.res.ok) return "failed";
    const body: unknown = await call.res.json().catch(() => null);
    return isScanAnswer(body) ? body : "failed";
}

/** The tablet's code now, or why there is none. */
export async function readTablet(key: string): Promise<{
    state: "ok" | "off" | "old";
    code: string | null;
    changesInMs: number;
    business: string;
} | null> {
    if (!KEY.test(key)) return null;
    const call = await checkInFetch(`tablet?key=${encodeURIComponent(key)}`);
    if (!call.ok || !call.res.ok) return null;
    const body = (await call.res.json().catch(() => null)) as {
        state?: unknown;
        code?: unknown;
        changesInMs?: unknown;
        business?: unknown;
    } | null;
    if (
        !body ||
        (body.state !== "ok" && body.state !== "off" && body.state !== "old") ||
        typeof body.business !== "string"
    ) {
        return null;
    }
    return {
        state: body.state,
        code: typeof body.code === "string" ? body.code : null,
        changesInMs:
            typeof body.changesInMs === "number" ? body.changesInMs : 60_000,
        business: body.business,
    };
}

/** The scan page and the tablet: "Check in", never indexed. */
export const CHECK_IN_METADATA: Metadata = {
    title: "Check in",
    robots: { index: false, follow: false },
};

/** What Next hands the scan page and the tablet. */
export interface CheckInPageProps {
    params: Promise<{ domain: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}

import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const state = vi.hoisted(
    (): {
        on: boolean;
        signedIn: boolean;
        lookup: unknown;
        asked: string[];
    } => ({ on: true, signedIn: true, lookup: null, asked: [] }),
);

vi.mock("@/lib/account-area", () => ({
    accountAreaOn: () => state.on,
    getAccount: () =>
        Promise.resolve(
            state.signedIn
                ? { ok: true, account: {} }
                : { ok: false, reason: "signed-out" },
        ),
    getBooking: vi.fn((ref: string) => {
        state.asked.push(ref);
        return Promise.resolve(state.lookup);
    }),
}));
vi.mock("@/lib/account-site", () => ({
    getAccountSite: () =>
        Promise.resolve({
            siteId: "site_1",
            snapshot: { site: { name: "Kavi Dental" } },
        }),
    businessPlace: () => Promise.resolve("12 MG Road, Bengaluru"),
}));

const ROW = {
    ref: "bk_1",
    service: "Check-up",
    serviceRef: "svc_9",
    startAt: "2026-10-15T04:30:00.000Z",
    endAt: "2026-10-15T05:00:00.000Z",
    timezone: "Asia/Kolkata",
    staff: "Dr. Rao",
    online: false,
    state: "booked",
    kind: "one",
    visit: null,
    cancelledLate: false,
    move: "sheet",
    cancel: null,
};

function get(ref = "bk_1") {
    return GET(
        new Request(`https://kavi.saroh.app/account/bookings/${ref}/ics`, {
            headers: { host: "kavi.saroh.app" },
        }),
        {
            params: Promise.resolve({
                domain: "kavi.saroh.app",
                bookingRef: ref,
            }),
        },
    );
}

beforeEach(() => {
    state.on = true;
    state.signedIn = true;
    state.asked = [];
    state.lookup = { ok: true, booking: ROW };
});

describe("Add to calendar (U13)", () => {
    it("serves the customer's own booking as a file, never kept", async () => {
        const res = await get();
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toBe(
            "text/calendar; charset=utf-8",
        );
        expect(res.headers.get("content-disposition")).toMatch(/^attachment;/);
        expect(res.headers.get("cache-control")).toBe("no-store");
        const text = (await res.text()).replace(/\r\n /g, "");
        expect(text).toContain("SUMMARY:Check-up\\, Kavi Dental\r\n");
        expect(text).toContain("DTSTART:20261015T043000Z\r\n");
        expect(text).toContain("DTEND:20261015T050000Z\r\n");
        expect(text).toContain("LOCATION:12 MG Road\\, Bengaluru\r\n");
        expect(text).toContain(
            "URL:https://kavi.saroh.app/account/bookings/bk_1\r\n",
        );
        expect(state.asked).toEqual(["bk_1"]);
    });

    it("a video call says so where", async () => {
        state.lookup = { ok: true, booking: { ...ROW, online: true } };
        const text = await (await get()).text();
        expect(text).toContain("LOCATION:Video call\r\n");
    });

    it("another customer's booking, or signed out, is not found", async () => {
        state.lookup = { ok: false, reason: "missing" };
        const res = await get("bk_theirs");
        expect(res.status).toBe(404);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(await res.text()).not.toMatch(/VCALENDAR/);
        state.signedIn = false;
        state.lookup = { ok: true, booking: ROW };
        expect((await get()).status).toBe(404);
    });

    it("a cancelled booking, and the area switched off, are not found", async () => {
        state.lookup = { ok: true, booking: { ...ROW, state: "cancelled" } };
        expect((await get()).status).toBe(404);
        state.on = false;
        state.lookup = { ok: true, booking: ROW };
        expect((await get()).status).toBe(404);
        expect(state.asked).toEqual(["bk_1"]);
    });

    it("a booking that couldn't be read says try again, never a file", async () => {
        state.lookup = { ok: false, reason: "unavailable" };
        const res = await get();
        expect(res.status).toBe(503);
        expect(res.headers.get("cache-control")).toBe("no-store");
    });
});

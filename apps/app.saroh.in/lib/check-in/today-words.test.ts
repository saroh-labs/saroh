import { describe, expect, it } from "vitest";

import { classMeta, initials, rowSub, standingWords } from "./today-words";
import type { TodayClass, TodayRow } from "./types";

const zone = "Asia/Kolkata";
const row = (over: Partial<TodayRow>): TodayRow => ({
    bookingId: "b1",
    visitId: null,
    contactId: "c1",
    name: "Kavya Iyer",
    standing: { kind: "PACK", name: "10 classes", left: 2 },
    state: "none",
    at: null,
    how: null,
    markedBy: null,
    flagged: false,
    ...over,
});

describe("Today at the desk (DEC-313)", () => {
    it("says what a row is, and how they came in", () => {
        expect(rowSub(row({}), zone)).toBe("Pack · 2 left");
        expect(
            rowSub(
                row({ state: "in", at: "2026-12-21T00:54:00Z", how: "QR" }),
                zone,
            ),
        ).toBe("6:24 · QR");
        expect(
            rowSub(
                row({
                    state: "in",
                    at: "2026-12-21T01:01:00Z",
                    how: "STAFF",
                    markedBy: "Kabir",
                }),
                zone,
            ),
        ).toBe("6:31 · marked by Kabir");
        expect(
            rowSub(
                row({ state: "in", at: "2026-12-21T01:15:00Z", how: "QR" }),
                zone,
                true,
            ),
        ).toBe("Gym visit · 6:45 · QR");
        expect(standingWords({ kind: "NONE" })).toBe("No membership");
    });

    it("says when a class starts, and when Didn't come opens", () => {
        const c: TodayClass = {
            key: "k",
            serviceId: "s",
            name: "Powerlifting",
            startAt: "2026-12-21T02:00:00Z",
            endAt: "2026-12-21T03:00:00Z",
            staffName: "Coach Kabir",
            rows: [],
        };
        expect(classMeta(c, new Date("2026-12-21T01:42:00Z"), zone)).toBe(
            "Coach Kabir · starts in 18 min · Didn’t come opens at 7:30 am",
        );
        expect(classMeta(c, new Date("2026-12-21T02:05:00Z"), zone)).toBe(
            "Coach Kabir · started 5 min ago",
        );
        expect(initials("Arjun Nair")).toBe("AN");
    });
});

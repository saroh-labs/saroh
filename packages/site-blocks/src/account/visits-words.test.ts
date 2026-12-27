import { describe, expect, it } from "vitest";

import type { AccountPlan } from "./model";
import { daysLeftWords, visitsWords, visitWhen } from "./visits-words";

const ZONE = "Asia/Kolkata";
const NOW = "2026-12-21T04:00:00.000Z"; // Mon 21 Dec, 9:30 am in India

describe("visitsWords", () => {
    it("says the 30-day count and the two newest, today first", () => {
        expect(
            visitsWords(
                {
                    last30: 9,
                    visits: [
                        "2026-12-21T00:54:00.000Z",
                        "2026-12-19T03:32:00.000Z",
                        "2026-12-17T03:32:00.000Z",
                    ],
                    timezone: ZONE,
                },
                NOW,
            ),
        ).toEqual({
            count: "9 in the last 30 days",
            last: "Last: today, 6:24 am · Sat 19 Dec, 9:02 am",
        });
    });

    it("is nothing with no visit in the 3 months", () => {
        expect(
            visitsWords({ last30: 0, visits: [], timezone: ZONE }, NOW),
        ).toBeNull();
    });

    it("reads today in the business's zone, not UTC", () => {
        // 20 Dec 23:00 UTC is 21 Dec 4:30 am in India.
        expect(visitWhen("2026-12-20T23:00:00.000Z", ZONE, NOW)).toBe(
            "today, 4:30 am",
        );
    });
});

describe("daysLeftWords", () => {
    const plan = (p: Partial<AccountPlan>): AccountPlan =>
        ({
            status: "ACTIVE",
            renewsAt: null,
            endsAt: null,
            ...p,
        }) as AccountPlan;

    it("counts days to the renewal, or to the end when it ends", () => {
        expect(
            daysLeftWords(plan({ renewsAt: "2027-01-08T04:00:00.000Z" }), NOW),
        ).toBe("18 days left");
        expect(
            daysLeftWords(plan({ endsAt: "2026-12-22T04:00:00.000Z" }), NOW),
        ).toBe("1 day left");
    });

    it("says nothing when paused or with no date", () => {
        expect(
            daysLeftWords(plan({ status: "PAUSED", renewsAt: NOW }), NOW),
        ).toBeNull();
        expect(daysLeftWords(plan({}), NOW)).toBeNull();
    });
});

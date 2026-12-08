import { describe, expect, it } from "vitest";

import { fullSessionText, ordinal, waitlistReachText } from "./waitlist";

/**
 * The words a full class's waitlist uses (round-2 A12): where the customer
 * stands in line, and only the way they will really hear. Joining and
 * leaving in the booking flow itself are drawn in `classic-switch.test.tsx`.
 */

const START = "2026-10-05T13:00:00.000Z";

describe("the waitlist's words", () => {
    it("says places in line as ordinals", () => {
        expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual([
            "1st",
            "2nd",
            "3rd",
            "4th",
            "11th",
            "12th",
            "13th",
            "21st",
            "22nd",
        ]);
    });

    it("labels a full session by where the customer stands", () => {
        const zone = "Asia/Kolkata";
        expect(fullSessionText(undefined, zone)).toBe(
            "Full. Join the waitlist",
        );
        expect(
            fullSessionText(
                {
                    startAt: START,
                    status: "WAITING",
                    placeInLine: 2,
                    offeredUntil: null,
                },
                zone,
            ),
        ).toBe("On the waitlist · 2nd");
        expect(
            fullSessionText(
                {
                    startAt: START,
                    status: "OFFERED",
                    placeInLine: null,
                    offeredUntil: "2026-10-05T09:30:00.000Z",
                },
                zone,
            ),
        ).toBe("Held for you until 3:00 pm");
    });

    it("promises only the way they will really hear", () => {
        expect(waitlistReachText("EMAIL", "a@x.in")).toContain("email a@x.in");
        expect(waitlistReachText("ACCOUNT", "a@x.in")).toContain(
            "your account on this site",
        );
        const none = waitlistReachText("NONE", "a@x.in");
        expect(none).not.toMatch(/email|text|SMS|WhatsApp/i);
        expect(none).toContain("Come back to this page");
    });
});

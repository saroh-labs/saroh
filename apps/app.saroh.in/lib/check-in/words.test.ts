import { describe, expect, it } from "vitest";

import {
    allRecommended,
    flipWay,
    RECOMMENDED_RULES,
    summaryOf,
    valueOf,
} from "./words";

describe("check-in settings words (DEC-313)", () => {
    it("starts on the recommended setup", () => {
        expect(allRecommended(RECOMMENDED_RULES)).toBe(true);
        expect(valueOf("marks", RECOMMENDED_RULES)).toBe(
            "Yes, if it starts within 60 min or started up to 15 min ago",
        );
        expect(summaryOf(RECOMMENDED_RULES)).toBe(
            "Members check in with: the desk QR poster, staff by hand. A scan marks their class if it starts within 60 min. Ended memberships are let in and flagged.",
        );
    });

    it("refuses the last way off, and hand back on lets staff mark", () => {
        const one = { ...RECOMMENDED_RULES, byHand: false };
        expect(flipWay(one, "poster")).toEqual({
            refusal:
                "Keep at least one way on. Members need a way to check in.",
        });
        const scan = {
            ...RECOMMENDED_RULES,
            byHand: false,
            whoMarks: "SCAN" as const,
        };
        expect(flipWay(scan, "byHand")).toEqual({
            change: { byHand: true, whoMarks: "STAFF" },
        });
    });

    it("offers the board's choices for the member's email and the owner's notice", () => {
        expect(
            valueOf("memberEmail", {
                ...RECOMMENDED_RULES,
                memberEmail: "WRONG",
            }),
        ).toBe("Only when something is wrong");
        expect(
            valueOf("ownerNotice", {
                ...RECOMMENDED_RULES,
                ownerNotice: "DAILY",
            }),
        ).toBe("One email each evening");
        expect(valueOf("ownerNotice", RECOMMENDED_RULES)).toBe("In the app");
    });
});

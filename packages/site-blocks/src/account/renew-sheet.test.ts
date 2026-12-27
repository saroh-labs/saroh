import { describe, expect, it } from "vitest";

import { renewWords } from "./renew-sheet";

describe("Renew now's confirm (DEC-316)", () => {
    it("says the amount, the period and the next renewal", () => {
        const words = renewWords({
            kind: "NEXT",
            planName: "Monthly membership",
            periodStart: "2027-01-04T00:00:00.000Z",
            periodEnd: "2027-02-04T00:00:00.000Z",
            nextRenewal: "2027-02-04T00:00:00.000Z",
            amount: "2500.00",
            currency: "INR",
            timezone: "UTC",
        });
        expect(words).toMatch(
            /^You pay .*2,500.* for 4 Jan.* to 4 Feb.*\. Your next renewal is 4 Feb/,
        );
    });
});

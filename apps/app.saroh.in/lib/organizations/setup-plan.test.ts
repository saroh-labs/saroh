import { describe, expect, it } from "vitest";

import { defaultGoal } from "./setup-plan";

describe("defaultGoal", () => {
    it("starts a gym on Bookings, its classes (DEC-311)", () => {
        expect(defaultGoal("BUSINESS", "gym")).toBe("APPOINTMENTS");
        expect(defaultGoal("SOLO", "gym")).toBe("APPOINTMENTS");
    });

    it("keeps the kind's first goal for any other trade, or none", () => {
        expect(defaultGoal("BUSINESS")).toBe("COMMERCE");
        expect(defaultGoal("BUSINESS", "salon")).toBe("COMMERCE");
        expect(defaultGoal("WORK", null)).toBe("WEBSITE");
    });
});

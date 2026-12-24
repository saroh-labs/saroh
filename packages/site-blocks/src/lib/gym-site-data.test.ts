import { describe, expect, it } from "vitest";

import { planFeatures } from "./plans-read";
import { disciplinesOf, levelWords } from "./timetable-read";

describe("the gym looks' data (DEC-318)", () => {
    it("says a level in words, and nothing for none or an unknown one", () => {
        expect(levelWords("ALL_LEVELS")).toBe("All levels");
        expect(levelWords("BEGINNER")).toBe("Beginner");
        expect(levelWords(null)).toBeNull();
        expect(levelWords("EXPERT")).toBeNull();
    });

    it("lists each discipline once, as first typed, in order", () => {
        expect(
            disciplinesOf([
                { category: "Strength" },
                { category: null },
                { category: " strength " },
                { category: "Powerlifting" },
                {},
            ]),
        ).toEqual(["Strength", "Powerlifting"]);
    });

    it("reads a plan's feature lines, none from an older API", () => {
        expect(planFeatures({ features: ["Gym floor", "Lockers"] })).toEqual([
            "Gym floor",
            "Lockers",
        ]);
        expect(planFeatures({})).toEqual([]);
    });
});

import { describe, expect, it } from "vitest";

import { featureLines, featuresProblem } from "./site-card";

describe("a plan's feature lines (DEC-318)", () => {
    it("reads one line a row, trimmed, without blanks or repeats", () => {
        expect(featureLines(" Gym floor \n\nLockers\nGym floor\n")).toEqual([
            "Gym floor",
            "Lockers",
        ]);
    });

    it("refuses more than eight lines, and a line over eighty characters", () => {
        const nine = Array.from({ length: 9 }, (_, i) => `Line ${i}`);
        expect(featuresProblem(nine)).toBe("8 lines is the most. Remove 1.");
        expect(featuresProblem(["x".repeat(81)])).toBe(
            "Keep each line to 80 characters.",
        );
        expect(featuresProblem(["Gym floor"])).toBeNull();
    });
});

import { describe, expect, it } from "vitest";

import { shipsFromWords } from "./items";

describe("a pre-order line's ships-from day (U9)", () => {
    it("reads the day in a neutral format, and nothing without one", () => {
        expect(shipsFromWords("2027-01-09")).toBe("Ships from 9 Jan 2027");
        expect(shipsFromWords(null)).toBeNull();
        expect(shipsFromWords(undefined)).toBeNull();
        expect(shipsFromWords("not a day")).toBeNull();
    });
});

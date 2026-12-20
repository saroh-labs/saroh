import { describe, expect, it } from "vitest";

import { limitWords, qualityWords } from "./channels";

describe("channel words", () => {
    it("says Meta's quality plainly", () => {
        expect(qualityWords("GREEN")).toBe("High");
        expect(qualityWords("RED")).toBe("Low");
        expect(qualityWords("UNKNOWN")).toBeNull();
    });

    it("says the messaging tier as people a day", () => {
        expect(limitWords("TIER_250")).toBe("250 new people a day");
        expect(limitWords("TIER_10K")).toBe("10,000 new people a day");
        expect(limitWords("UNLIMITED")).toBe("No daily limit");
        expect(limitWords(null)).toBeNull();
    });
});

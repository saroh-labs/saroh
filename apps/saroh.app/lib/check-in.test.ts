import { describe, expect, it, vi } from "vitest";

vi.mock("./customer-session", () => ({
    accountFetch: vi.fn(),
    checkInFetch: vi.fn(),
}));

import { isScanAnswer, scanKeysOf } from "./check-in";
import { isPrivateSitePath } from "./private-paths";

describe("the scan page's address (DEC-313)", () => {
    it("keeps only a well-formed poster key and tablet code", () => {
        expect(scanKeysOf({ k: "abc_DEF-1", t: "x".repeat(65) })).toEqual({
            k: "abc_DEF-1",
            t: undefined,
        });
        expect(scanKeysOf({ k: ["a", "b"], t: "<script>" })).toEqual({
            k: undefined,
            t: undefined,
        });
    });

    it("is a private path: never cached, never indexed", () => {
        expect(isPrivateSitePath("/in")).toBe(true);
        expect(isPrivateSitePath("/in/tablet")).toBe(true);
        expect(isPrivateSitePath("/indoor-cycling")).toBe(false);
    });

    it("takes only an answer with a state and a business", () => {
        expect(isScanAnswer({ state: "class", business: "Ironworks" })).toBe(
            true,
        );
        expect(isScanAnswer({ state: "class" })).toBe(false);
    });
});

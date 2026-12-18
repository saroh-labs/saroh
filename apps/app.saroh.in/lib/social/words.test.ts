import { describe, expect, it } from "vitest";

import { POST_WORDS } from "./words";

describe("where a post's thing is live", () => {
    it("names Saroh's page while the site is shown", () => {
        expect(POST_WORDS.liveWhere("product")).toBe("live on your shop");
        expect(POST_WORDS.liveWhere("service")).toBe(
            "live on your booking page",
        );
    });

    it("never points at Saroh's pages while the business uses its own website", () => {
        expect(POST_WORDS.liveWhere("product", true)).toBe(
            "on your own website",
        );
        expect(POST_WORDS.liveWhere("book", true)).toBe("on your own website");
    });
});

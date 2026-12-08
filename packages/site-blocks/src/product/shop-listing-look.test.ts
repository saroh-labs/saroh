import { describe, expect, it } from "vitest";

import { categoryOfHash, parseLeft, sortHref } from "./shop-listing-look";

describe("parseLeft (review #21)", () => {
    it("reads the slim stock answer into slug → left", () => {
        expect(
            parseLeft({
                items: [
                    {
                        slug: "mango-pickle",
                        listingId: "l1",
                        variantId: null,
                        left: 2,
                        soldOut: false,
                    },
                    {
                        slug: "lime-pickle",
                        listingId: "l2",
                        variantId: "v1",
                        left: null,
                        soldOut: false,
                    },
                ],
            }),
        ).toEqual({ "mango-pickle": 2, "lime-pickle": null });
    });

    it("treats anything else as a bad answer", () => {
        expect(parseLeft(null)).toBeUndefined();
        expect(parseLeft({ products: [] })).toBeUndefined();
        expect(parseLeft({ items: [{ left: 1 }] })).toBeUndefined();
    });
});

describe("the picked category survives a sort", () => {
    it("reads #category= and ignores an empty or missing one", () => {
        expect(categoryOfHash("#category=Mugs+%26+cups")).toBe("Mugs & cups");
        expect(categoryOfHash("#category=")).toBeNull();
        expect(categoryOfHash("")).toBeNull();
        expect(categoryOfHash("#top")).toBeNull();
    });

    it("sortHref keeps the hash, so the chip comes back after the reload", () => {
        expect(
            sortHref("https://a.test/shop?all=1#category=Mugs", "newest"),
        ).toBe("/shop?all=1&sort=newest#category=Mugs");
    });
});

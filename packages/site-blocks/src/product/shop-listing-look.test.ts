import { describe, expect, it } from "vitest";

import { shopCategoryOf } from "./shop-category";
import {
    categoryHref,
    categoryOfHash,
    parseLeft,
    sortHref,
} from "./shop-listing-look";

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

    it("sortHref keeps ?category=, so the server draws the chip after the reload", () => {
        expect(
            sortHref("https://a.test/shop?all=1&category=Mugs", "newest"),
        ).toBe("/shop?all=1&category=Mugs&sort=newest");
    });

    it("categoryHref puts the chip in ?category=, keeping the sort and dropping an old hash", () => {
        expect(
            categoryHref(
                "https://a.test/shop?sort=newest#category=Mugs",
                "Mugs & cups",
            ),
        ).toBe("/shop?sort=newest&category=Mugs+%26+cups");
        expect(
            categoryHref(
                "https://a.test/shop?category=Mugs&sort=newest#top",
                null,
            ),
        ).toBe("/shop?sort=newest#top");
    });

    it("shopCategoryOf takes only a category the shop files something under", () => {
        const products = [{ categoryName: "Mugs" }, { categoryName: null }];
        expect(shopCategoryOf("Mugs", products)).toBe("Mugs");
        expect(shopCategoryOf("Plates", products)).toBeNull();
        expect(shopCategoryOf("", products)).toBeNull();
        expect(shopCategoryOf(["Mugs"], products)).toBeNull();
    });
});

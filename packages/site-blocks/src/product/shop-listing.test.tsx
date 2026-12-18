import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { categoriesOf } from "./shop-category";
import type { ShopListingCard } from "./shop-listing";
import { cardSaving, ShopUnavailable } from "./shop-listing";

/**
 * What the shop's cards share (G11). The grid itself is `LookShopListing`
 * (`shop-listing-look.test.ts`, `shop-page-look.test.tsx`,
 * `looks-shop.test.tsx`), for every look and Classic (DEC-289).
 */

const sourdough: ShopListingCard = {
    slug: "sourdough",
    name: "Sourdough",
    currency: "INR",
    price: "250.00",
    mrp: null,
    priceFrom: true,
    image: { url: "https://img.test/loaf.jpg", alt: "A dark rye loaf" },
    variantTitles: ["Small", "Large"],
    optionName: "Size",
    blurb: "Slow rye. Baked at dawn.",
    soldOut: false,
};

describe("categoriesOf", () => {
    const card = (categoryName: string | null | undefined) => ({
        categoryName,
    });

    it("names each category once, trimmed, in the order first seen", () => {
        expect(
            categoriesOf([
                card("Bread"),
                card("Pastry"),
                card(" Bread "),
                card(null),
            ]),
        ).toEqual(["Bread", "Pastry"]);
    });

    it("has none where no product is filed under one", () => {
        expect(categoriesOf([card(null), card(undefined)])).toEqual([]);
    });
});

/**
 * GST is part of MRP (12 Oct 2026): a card strikes an MRP through only
 * where it is above the amount to pay, GST and all, as the API says.
 */
describe("cardSaving", () => {
    const card = (over: Partial<ShopListingCard>) => ({
        ...sourdough,
        priceFrom: false,
        price: "1000.00",
        mrp: "1475.00",
        ...over,
    });

    it("takes the API's saving under both ways of carrying GST", () => {
        expect(
            cardSaving(card({ saving: { mrp: "1475.00", percent: 32 } })),
        ).toEqual({ mrp: "1475.00", percent: 32 });
        expect(
            cardSaving(
                card({
                    gstAdded: true,
                    saving: { mrp: "1475.00", percent: 20 },
                }),
            ),
        ).toEqual({ mrp: "1475.00", percent: 20 });
    });

    it("claims none where the API says there is none", () => {
        expect(
            cardSaving(card({ mrp: "1180.00", gstAdded: true, saving: null })),
        ).toBeNull();
    });

    it("with no answer from the API, claims none beside a price GST is still to be added to", () => {
        expect(cardSaving(card({ gstAdded: true }))).toBeNull();
        expect(cardSaving(card({}))).not.toBeNull();
    });

    it("a From price shows no MRP, whatever is sent", () => {
        expect(
            cardSaving(
                card({
                    priceFrom: true,
                    saving: { mrp: "1475.00", percent: 32 },
                }),
            ),
        ).toBeNull();
    });
});

describe("a shop that could not be read", () => {
    it("says a failed read as a failure, never as an empty shop, and offers another go", () => {
        render(
            <ShopUnavailable
                business="Northwind Supply"
                retryHref="/shop"
                reach={{ phone: "+918040992210", whatsapp: null }}
            />,
        );
        const alert = screen.getByRole("alert");
        expect(alert).toHaveAttribute("data-page-state", "failed");
        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "We couldn't open the shop",
            }),
        ).toBeInTheDocument();
        expect(alert).not.toHaveTextContent("No products yet");
        expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute(
            "href",
            "/shop",
        );
        expect(screen.getByRole("link", { name: /^Call / })).toBeVisible();
    });

    it("draws nothing to press when it was given no way on", () => {
        render(<ShopUnavailable business="Northwind Supply" />);
        expect(screen.queryByRole("link")).toBeNull();
        expect(screen.queryByRole("button")).toBeNull();
    });
});

import type { RenderedHero } from "@saroh/block-contract";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { ShopListingCard } from "../product/shop-listing";
import { readBag } from "../shop/bag-store";
import { ShelfPanel } from "./hero-shelf";

/**
 * The hero Shelf's rows add to the bag in place where the site takes
 * orders (D22, board FTT-Hero E): the product grid's own Add, then its
 * stepper. A product with options, a sold-out one, or a site not taking
 * orders keeps View.
 */

const SITE = "site-kiln";

function card(over: Partial<ShopListingCard>): ShopListingCard {
    return {
        slug: "mug",
        name: "Stoneware mug",
        currency: "INR",
        price: "450.00",
        mrp: null,
        priceFrom: false,
        image: null,
        blurb: null,
        soldOut: false,
        listingId: "l-mug",
        variantTitles: [],
        optionName: null,
        ...over,
    } as unknown as ShopListingCard;
}

const HERO = { heading: "Hi", panel: { kind: "shelf" } } as RenderedHero;

function draw(products: ShopListingCard[], bagSite: string | null = SITE) {
    return render(
        <ShelfPanel
            content={HERO}
            look="folio"
            load={{ kind: "ready", products }}
            canvas={false}
            bagSite={bagSite}
        />,
    );
}

afterEach(() => {
    cleanup();
    window.localStorage.clear();
});

describe("the hero shelf's rows", () => {
    it("adds a product with nothing to choose, then shows how many", async () => {
        draw([card({})]);
        expect(screen.queryByRole("link", { name: /View/ })).toBeNull();
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", {
                    name: "Add Stoneware mug to your bag",
                }),
            );
        });
        expect(readBag(SITE)).toEqual([
            { listingId: "l-mug", variantId: null, quantity: 1 },
        ]);
        expect(
            screen.queryByRole("button", {
                name: "Add Stoneware mug to your bag",
            }),
        ).toBeNull();
    });

    it("keeps View for options, sold out, and a site not taking orders", () => {
        draw([
            card({
                slug: "bowl",
                name: "Bowl",
                listingId: "l-bowl",
                variantTitles: ["Small", "Large"],
                optionName: "Size",
            }),
            card({
                slug: "jug",
                name: "Jug",
                listingId: "l-jug",
                soldOut: true,
            }),
        ]);
        expect(screen.getByRole("link", { name: "View Bowl" })).toBeVisible();
        expect(screen.getByRole("link", { name: "View Jug" })).toBeVisible();
        expect(
            screen.queryByRole("button", { name: /to your bag/ }),
        ).toBeNull();
        cleanup();
        draw([card({})], null);
        expect(
            screen.getByRole("link", { name: "View Stoneware mug" }),
        ).toBeVisible();
    });
});

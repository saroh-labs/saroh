import type { LookId } from "@saroh/block-contract";
import { LOOK_IDS } from "@saroh/block-contract";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import ProductGridSection from "../blocks/product-grid";
import { readBag } from "../shop/bag-store";
import type { ShopListingCard } from "./shop-listing";
import { LookShopListing, preOrderWords, sortHref } from "./shop-listing-look";
import { SHOP_GRID, ShopListingSkeleton, shopSortOf } from "./shop-sort";

/**
 * The shop page of plan U6 (board FTS-Shop A): the bar with chips, count
 * and sort; quick-add; the empty and ask-about states. Every look, and no
 * look at all (Classic's frame, U16), which `/shop` does not route to yet.
 */

const SITE = "site-u6";

afterEach(() => {
    cleanup();
    window.localStorage.clear();
});

const card = (over: Partial<ShopListingCard> = {}): ShopListingCard => ({
    slug: "linen-shirt",
    name: "Linen shirt",
    currency: "INR",
    price: "1200.00",
    mrp: null,
    priceFrom: false,
    image: null,
    variantTitles: [],
    blurb: "Washed linen, relaxed fit",
    categoryName: "Shirts",
    soldOut: false,
    listingId: "l-shirt",
    bagVariantId: null,
    bagLeft: null,
    ...over,
});

const SIZED = card({
    slug: "cotton-kurta",
    name: "Cotton kurta",
    listingId: "l-kurta",
    variantTitles: ["S", "M", "L"],
    optionName: "Size",
    priceFrom: true,
    quickAdd: [
        { id: "v-s", name: "S", price: "900.00", inStock: true },
        { id: "v-m", name: "M", price: "900.00", inStock: false },
        { id: "v-l", name: "L", price: "950.00", inStock: true },
    ],
});

const LOOKS: (LookId | undefined)[] = [...LOOK_IDS, undefined];

describe.each(LOOKS)("the shop page under %s", (look) => {
    it("draws the bar: chips with 2+ categories, the count and the sort", () => {
        render(
            <LookShopListing
                look={look}
                products={[card(), { ...SIZED, categoryName: "Kurtas" }]}
                bagSite={SITE}
                sort="price-asc"
            />,
        );
        const chips = screen.getByRole("radiogroup", { name: "Category" });
        expect(within(chips).getAllByRole("radio")).toHaveLength(3);
        expect(screen.getByText("2 items")).toBeInTheDocument();
        const sort = screen.getByRole<HTMLSelectElement>("combobox", {
            name: "Sort",
        });
        expect(sort.value).toBe("price-asc");
        expect(
            within(sort)
                .getAllByRole("option")
                .map((o) => o.textContent),
        ).toEqual([
            "Our picks",
            "Newest",
            "Price, low to high",
            "Price, high to low",
        ]);
        // The grid's columns: 2 on a phone, 4 at a desk.
        expect(screen.getByRole("list")).toHaveClass(...SHOP_GRID.split(" "));
    });

    it("draws the server's ?category= chip on the first paint", () => {
        render(
            <LookShopListing
                look={look}
                products={[card(), { ...SIZED, categoryName: "Kurtas" }]}
                bagSite={SITE}
                category="Kurtas"
            />,
        );
        expect(screen.getByRole("radio", { name: "Kurtas" })).toBeChecked();
        expect(screen.getByText("1 item")).toBeInTheDocument();
    });

    it("keeps the picked chip in ?category=, and still opens an old #category= link", () => {
        window.history.replaceState(null, "", "/shop#category=Kurtas");
        render(
            <LookShopListing
                look={look}
                products={[card(), { ...SIZED, categoryName: "Kurtas" }]}
                bagSite={SITE}
            />,
        );
        expect(screen.getByRole("radio", { name: "Kurtas" })).toBeChecked();
        expect(screen.getByText("1 item")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("radio", { name: "Shirts" }));
        expect(window.location.search).toBe("?category=Shirts");
        expect(window.location.hash).toBe("");
        fireEvent.click(screen.getByRole("radio", { name: "Everything" }));
        expect(window.location.search).toBe("");
        expect(screen.getByText("2 items")).toBeInTheDocument();
        window.history.replaceState(null, "", "/");
    });

    it("has no chips with one category, and still sorts", () => {
        render(
            <LookShopListing
                look={look}
                products={[card(), card({ slug: "b", name: "Belt" })]}
                bagSite={SITE}
            />,
        );
        expect(screen.queryByRole("radiogroup")).toBeNull();
        expect(
            screen.getByRole<HTMLSelectElement>("combobox", { name: "Sort" })
                .value,
        ).toBe("");
    });

    it("quick-adds a size: that option goes in the bag and the card says Added", () => {
        render(
            <LookShopListing look={look} products={[SIZED]} bagSite={SITE} />,
        );
        const open = screen.getByRole("button", {
            name: "Choose size for Cotton kurta",
        });
        expect(open).toHaveAttribute("aria-expanded", "false");
        fireEvent.click(open);
        expect(open).toHaveAttribute("aria-expanded", "true");
        // A size that can't be sold says so and can't be pressed.
        expect(
            screen.getByRole("button", { name: "M, sold out" }),
        ).toBeDisabled();
        fireEvent.click(
            screen.getByRole("button", {
                name: "Add L Cotton kurta to your bag",
            }),
        );
        expect(readBag(SITE)).toEqual([
            { listingId: "l-kurta", variantId: "v-l", quantity: 1 },
        ]);
        expect(screen.getByRole("status")).toHaveTextContent("Added L");
        expect(
            screen.queryByRole("button", { name: /Add S Cotton kurta/ }),
        ).toBeNull();
    });

    it("lets a pre-order take a sold-out size, and says when it ships", () => {
        render(
            <LookShopListing
                look={look}
                products={[{ ...SIZED, preOrder: { shipsFrom: "2027-01-20" } }]}
                bagSite={SITE}
            />,
        );
        expect(
            screen.getByText("Pre-order, ships from 20 Jan"),
        ).toBeInTheDocument();
        fireEvent.click(
            screen.getByRole("button", {
                name: "Choose size for Cotton kurta",
            }),
        );
        fireEvent.click(
            screen.getByRole("button", {
                name: "Add M Cotton kurta to your bag",
            }),
        );
        expect(readBag(SITE)[0]?.variantId).toBe("v-m");
    });

    it("says what is left in words, and From for a price that varies", () => {
        render(
            <LookShopListing
                look={look}
                products={[card({ bagLeft: 2 }), SIZED]}
                bagSite={SITE}
            />,
        );
        // Live reads its counts in the browser instead.
        if (look === "live") {
            expect(screen.queryByText("Only 2 left")).toBeNull();
        } else {
            expect(screen.getByText("Only 2 left")).toBeInTheDocument();
        }
        expect(screen.getByText(/^From /)).toBeInTheDocument();
    });

    it("with no products: says so, with Call, WhatsApp and Message", () => {
        render(
            <LookShopListing
                look={look}
                products={[]}
                bagSite={SITE}
                business="Indigo Loom"
                askHref="/contact#enquiry"
                reach={{
                    phone: "+918040992210",
                    whatsapp: "https://wa.me/918040992210",
                }}
            />,
        );
        expect(
            screen.getByRole("heading", { level: 2, name: "No products yet" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Call" })).toHaveAttribute(
            "href",
            "tel:+918040992210",
        );
        expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveAttribute(
            "href",
            "https://wa.me/918040992210",
        );
        expect(screen.getByRole("link", { name: "Message" })).toHaveAttribute(
            "href",
            "/contact#enquiry",
        );
        expect(screen.queryByRole("combobox")).toBeNull();
    });

    it("not taking orders online: each card asks about ordering instead", () => {
        render(
            <LookShopListing
                look={look}
                products={[card(), SIZED]}
                bagSite={null}
                askAbout
                askHref="/contact"
            />,
        );
        expect(
            screen.getByRole("link", {
                name: "Ask about ordering Linen shirt",
            }),
        ).toHaveAttribute("href", "/contact?about=Linen%20shirt#enquiry");
        expect(
            screen.queryByRole("button", { name: /to your bag/ }),
        ).toBeNull();
        expect(screen.queryByRole("button", { name: /Choose/ })).toBeNull();
    });

    it("stopped taking orders: nothing on the cards to press", () => {
        render(
            <LookShopListing
                look={look}
                products={[card()]}
                bagSite={null}
                askHref="/contact"
            />,
        );
        expect(
            screen.queryByRole("link", { name: /Ask about ordering/ }),
        ).toBeNull();
        expect(screen.queryByRole("button", { name: /bag/ })).toBeNull();
    });
});

describe("the sort in the address", () => {
    it("keeps the rest of the address and drops the shop's own order", () => {
        expect(sortHref("https://a.test/shop", "price-asc")).toBe(
            "/shop?sort=price-asc",
        );
        expect(sortHref("https://a.test/shop?all=1", "newest")).toBe(
            "/shop?all=1&sort=newest",
        );
        expect(sortHref("https://a.test/shop?all=1&sort=newest", "")).toBe(
            "/shop?all=1",
        );
    });

    it("knows only its own sorts", () => {
        expect(shopSortOf("price-desc")).toBe("price-desc");
        expect(shopSortOf("nonsense")).toBeNull();
        expect(shopSortOf("")).toBeNull();
        expect(shopSortOf(["newest"])).toBeNull();
        expect(shopSortOf(undefined)).toBeNull();
    });
});

describe("a pre-order's words", () => {
    it("name the day, or just Pre-order without a good one", () => {
        expect(preOrderWords({ shipsFrom: "2027-03-05" }, "INR")).toBe(
            "Pre-order, ships from 5 Mar",
        );
        expect(preOrderWords({ shipsFrom: null }, "INR")).toBe("Pre-order");
        expect(preOrderWords({ shipsFrom: "soon" }, "INR")).toBe("Pre-order");
    });
});

describe("the shop while it loads", () => {
    it("is the grid's own columns, eight cards, said to be loading", () => {
        render(<ShopListingSkeleton />);
        const busy = document.querySelector("[data-shop-skeleton]");
        expect(busy).toHaveAttribute("aria-busy", "true");
        const grid = screen.getByRole("list");
        expect(grid).toHaveClass(...SHOP_GRID.split(" "));
        expect(within(grid).getAllByRole("listitem")).toHaveLength(8);
    });
});

describe("the product grid block's quick-add", () => {
    it("adds a size from a card when Add from the card is on", () => {
        render(
            <ProductGridSection
                content={{ title: "New in", addInPlace: true }}
                feed={{ products: [SIZED], bagSite: SITE, basePath: "/shop" }}
            />,
        );
        fireEvent.click(
            screen.getByRole("button", {
                name: "Choose size for Cotton kurta",
            }),
        );
        fireEvent.click(
            screen.getByRole("button", {
                name: "Add S Cotton kurta to your bag",
            }),
        );
        expect(readBag(SITE)).toEqual([
            { listingId: "l-kurta", variantId: "v-s", quantity: 1 },
        ]);
        expect(screen.getByRole("status")).toHaveTextContent("Added S");
    });
});

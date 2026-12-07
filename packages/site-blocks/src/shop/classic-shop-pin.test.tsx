import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { ProductPageData } from "../product/product-page";
import ProductPage from "../product/product-page";
import type { ShopCheckoutApi } from "./api";
import { EMPTY_DRAFT } from "./checkout-helpers";
import { LookAddToBag } from "./look-add-to-bag";
import { LookBagSheet } from "./look-bag";

/**
 * Classic's shop, pinned (DEC-172, plan U11, #1102). A site with no look
 * draws its product page, its Add to bag and its bag drawer in Classic's
 * shapes: since the Classic switch (DEC-289, plan 2026-12-07-001 U17) the
 * shared parts with no look, as the owner saw them on 7 Dec. A change here
 * is a change to every live Classic shop.
 */

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    usePathname: () => "/shop",
}));

const SITE = "site-pin";

const product: ProductPageData = {
    name: "Country sourdough",
    currency: "INR",
    price: "280.00",
    mrp: "320.00",
    categoryName: "Bread",
    description: "Slow, three-day loaf.",
    keyPoints: ["Wild yeast"],
    howToUse: null,
    materials: null,
    maker: null,
    warranty: null,
    returns: null,
    images: [
        {
            id: "img-1",
            kind: "photo",
            url: "https://example.com/bread.jpg",
            alt: "A loaf",
        },
    ],
    optionName: "Whole or sliced",
    variants: [
        {
            id: "v-whole",
            title: "Whole",
            price: null,
            mrp: null,
            imageId: null,
            stock: "IN_STOCK",
            left: null,
        },
        {
            id: "v-sliced",
            title: "Sliced",
            price: null,
            mrp: null,
            imageId: null,
            stock: "IN_STOCK",
            left: null,
        },
    ],
    stock: null,
    rating: null,
    reviews: [],
};

describe("Classic's shop is pinned", () => {
    it("the product page, with a photo and options", () => {
        expect(
            renderToStaticMarkup(
                <ProductPage
                    product={product}
                    preview={false}
                    action={<LookAddToBag site={SITE} listingId="l-loaf" />}
                />,
            ),
        ).toMatchSnapshot();
    });

    it("the product page, with no photo", () => {
        expect(
            renderToStaticMarkup(
                <ProductPage
                    product={{ ...product, images: [] }}
                    preview={false}
                />,
            ),
        ).toMatchSnapshot();
    });

    it("the bag's drawer", () => {
        const api = {
            quote: () => new Promise(() => undefined),
        } as unknown as ShopCheckoutApi;
        expect(
            renderToStaticMarkup(
                <LookBagSheet
                    site={SITE}
                    items={[
                        { listingId: "l-loaf", variantId: null, quantity: 1 },
                    ]}
                    api={api}
                    draft={EMPTY_DRAFT}
                    onDraft={() => undefined}
                    checkoutHref="/checkout"
                    onClose={() => undefined}
                />,
            ),
        ).toMatchSnapshot();
    });
});

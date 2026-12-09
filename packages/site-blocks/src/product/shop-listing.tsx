"use client";

import type { LookId } from "@saroh/block-contract";

import type { MrpSaving } from "../lib/mrp-saving";
import { shownSaving } from "../lib/mrp-saving";
import type { BusinessReach } from "../reach-links";
import { SitePageState } from "../shop/page-state";

/**
 * The shop's cards as the public catalogue serves them (round-2 G11), and
 * what every grid that draws them shares. `/shop` is `LookShopListing`
 * (`shop-listing-look.tsx`), for every look and Classic (DEC-289).
 */

/**
 * The MRP a card strikes through, or null: the API's saving, which compares
 * the MRP with the amount to pay (`lib/mrp-saving.ts`). A card with "From"
 * before its price shows none, since the MRP is one option's. With no
 * answer from the API, a price GST is still to be added to is not the
 * amount to pay, so no saving is claimed beside it.
 */
export function cardSaving(
    card: Pick<
        ShopListingCard,
        "price" | "mrp" | "priceFrom" | "gstAdded" | "saving"
    >,
): MrpSaving | null {
    if (card.priceFrom) return null;
    return shownSaving(
        card.saving,
        card.gstAdded === true ? null : card.price,
        card.mrp,
    );
}

/** One product on the shop, as the public catalogue serves it. */
export interface ShopListingCard {
    slug: string;
    name: string;
    currency: string;
    price: string;
    mrp: string | null;
    /** The price is the lowest of several: "From ₹250". */
    priceFrom: boolean;
    /**
     * GST comes on top of the price: the card says "+ GST" after it, so
     * the amount to pay is no surprise. Absent from an older API: no.
     */
    gstAdded?: boolean;
    /**
     * The saving against the MRP at what is paid for that price, GST and
     * all, worked out by the API; null for none. Absent from an older API:
     * the card then strikes an MRP through only beside a price that is
     * itself the amount to pay (`cardSaving`).
     */
    saving?: MrpSaving | null;
    /** Its photo; its own width, blur and copies' widths when made at upload (DEC-246). */
    image: {
        url: string;
        alt: string;
        width?: number | null;
        placeholder?: string | null;
        widths?: readonly number[] | null;
    } | null;
    variantTitles: string[];
    /**
     * What the options are ("Size", DEC-073 #12). Absent from an API before
     * it; the card then says "2 options".
     */
    optionName?: string | null;
    blurb: string | null;
    /**
     * The category the merchant filed it under; the shop offers these as
     * chips. Null for none; absent from an older API.
     */
    categoryName?: string | null;
    soldOut: boolean;
    /** The listing at the site's storefront: what the bag holds (G13). */
    listingId?: string;
    /**
     * The option the card's Add to bag adds; null for none. Read only for
     * a product with one option on offer: with several, the card sends the
     * customer to the product page to choose.
     */
    bagVariantId?: string | null;
    /**
     * How many of that option can go in the bag, where the product page
     * would say "Only N left"; null or absent when it isn't counted out.
     * Add another stops there (UX-058), as the product page's does.
     */
    bagLeft?: number | null;
    /**
     * The options to add straight from the card (plan U6, R5), when the
     * product has 2 to 6 offered; null otherwise, absent from an older API.
     */
    quickAdd?: QuickAddOption[] | null;
    /**
     * Takes pre-orders (KTD-6), with the day it ships from (YYYY-MM-DD) when
     * set; null for every other product, absent from an older API.
     */
    preOrder?: { shipsFrom: string | null } | null;
}

/** One option a card adds straight to the bag (U3's `quickAdd`). */
export interface QuickAddOption {
    id: string;
    name: string;
    price: string;
    inStock: boolean;
}

/**
 * The categories a list of products is filed under, each once, in the
 * order they first appear. A product with none is in no category, and
 * shows under "All".
 */
export function categoriesOf(
    products: readonly Pick<ShopListingCard, "categoryName">[],
): string[] {
    const names: string[] = [];
    for (const p of products) {
        const name = p.categoryName?.trim();
        if (name && !names.includes(name)) names.push(name);
    }
    return names;
}

/**
 * The visitor's category (`?category=`), when it names one the shop files
 * something under; null otherwise. The server draws the shop with it, so
 * the first paint already shows the chip's products.
 */
export function shopCategoryOf(
    value: unknown,
    products: readonly Pick<ShopListingCard, "categoryName">[],
): string | null {
    return typeof value === "string" && categoriesOf(products).includes(value)
        ? value
        : null;
}

/**
 * The shop, or one of its products, when the catalogue could not be read:
 * said plainly, in the site's palette, with a way to ask again and the ways
 * to reach the business. A shop that isn't open is a 404, never this.
 */
export function ShopUnavailable({
    business,
    retryHref = null,
    reach = null,
    look,
}: {
    business: string;
    /** The page's own address: "Try again" asks for it afresh. */
    retryHref?: string | null;
    /** A call and a message, when the site shows them. */
    reach?: BusinessReach | null;
    /** Folio, Quiet or Live (DEC-172, U15); absent is Classic. */
    look?: LookId;
}) {
    return (
        <SitePageState
            title="We couldn't open the shop"
            failed
            retryHref={retryHref}
            reach={reach}
            look={look}
        >
            Something went wrong on our side. Try again in a moment, or get in
            touch with {business} to order.
        </SitePageState>
    );
}

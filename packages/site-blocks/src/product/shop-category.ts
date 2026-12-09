import type { ShopListingCard } from "./shop-listing";

// No "use client": the shop page's server component calls shopCategoryOf,
// and every export of a "use client" module is a client reference there,
// which throws when called (D46, 9 Dec: `/shop?all=1` failed to load).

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

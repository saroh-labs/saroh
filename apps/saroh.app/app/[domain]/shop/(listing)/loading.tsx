import { ShopListingSkeleton } from "@saroh/site-blocks";

/**
 * `/shop` while it loads (audit #7, plan U6): the shop grid's own columns
 * under the site's header, which the layout has already drawn. In its own
 * route group so a product page (`/shop/<product>`) never shows a grid.
 */
export default function ShopLoading() {
    return <ShopListingSkeleton />;
}

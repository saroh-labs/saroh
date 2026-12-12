import { PlacedSkeleton } from "@saroh/site-blocks";

/**
 * `/shop/order/<ref>` while it loads (plan U10): the mark, title, steps
 * and receipt in the page's one column, under the header the layout drew.
 */
export default function ShopOrderLoading() {
    return (
        <main className="w-full">
            <PlacedSkeleton />
        </main>
    );
}

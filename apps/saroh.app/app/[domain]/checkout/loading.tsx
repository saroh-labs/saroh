import { CheckoutSkeleton } from "@saroh/site-blocks";

/**
 * `/checkout` while it loads (audit #7, plan U9): the three steps and the
 * order in the page's own columns, under the header the layout has drawn.
 */
export default function CheckoutLoading() {
    return (
        <main className="w-full">
            <CheckoutSkeleton />
        </main>
    );
}

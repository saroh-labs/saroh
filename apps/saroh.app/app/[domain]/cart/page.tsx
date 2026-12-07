import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CartOpener } from "@/components/cart-opener";
import { moduleRoute } from "@/lib/module-pages";
import { dontCachePage } from "@/lib/page-cache/site-rules";
import { getSiteForPage } from "@/lib/publication";

import ShopPage from "../shop/(listing)/page";

/**
 * `/cart` (plan 2026-12-07-001 KTD-3, R2): the shop with the bag open over
 * it. A look opens its drawer, whose Check out leads to `/checkout`;
 * Classic opens its own bag sheet, as its header button does, until the
 * Classic switch. Closing the bag leaves for the page the visitor came
 * from, else `/shop` (`components/cart-opener.tsx`).
 *
 * The shop underneath is `/shop` itself, so a site whose shop is off or
 * missing answers 404 here as `/shop` would, and a Shop page whose module
 * is off is a 404 too: there is no bag to open. The QR tag (`?src=`) is
 * read by the header's bag from this address and carried to Check out.
 * A private path: never indexed, never kept by the page cache
 * (`lib/private-paths.ts`).
 */

export const metadata: Metadata = {
    title: "Your bag",
    robots: { index: false, follow: false },
};

export default async function CartPage({
    params,
}: {
    params: Promise<{ domain: string }>;
}) {
    const { domain } = await params;
    const resolved = await getSiteForPage(domain);
    if (!resolved) notFound();
    const route = moduleRoute(
        resolved.snapshot.pages,
        resolved.modules,
        "SHOP",
    );
    if (route.draw === "unavailable") notFound();
    // One visitor's bag: never kept.
    dontCachePage("cart");
    return (
        <>
            <CartOpener />
            {/* The shop as `/shop` draws it, without the visitor's query. */}
            <ShopPage
                params={Promise.resolve({ domain })}
                searchParams={Promise.resolve({})}
            />
        </>
    );
}

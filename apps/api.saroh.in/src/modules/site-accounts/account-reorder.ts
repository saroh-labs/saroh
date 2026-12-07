import { prisma } from "@saroh/database";

import { keptByCut } from "../billing/over-limit";
import { overLimit } from "../billing/over-limit.service";
import type { ShelfRow } from "../products/public-catalogue.serialize";
import { publicStock, shelfFor } from "../products/public-catalogue.serialize";
import { effectiveStorefront } from "../sites/sells-from";
import { businessTracksStock } from "../stock/tracking";

/**
 * Order again on the account's order (plan 2026-12-07-001, U2): which of
 * an order's lines can go back in the bag on this site today.
 *
 * A line is offered only when the order's own storefront is still the one
 * this site sells from, and there the product is published (and not paused
 * over a plan limit), listed, its option still listed (or it still has no
 * options), and not sold out. The answer is the listing to add, never a
 * price: the bag re-quotes, so nothing is taken from the old order.
 * Pure but for {@link offeredListings}, which reads what it needs.
 */

export interface ReorderLine {
    productId: string | null;
    variantId: string | null;
}

/** What {@link offeredLine} needs of a listing at the order's storefront. */
export interface ReorderListing {
    id: string;
    productId: string;
    soldOutAt: Date | null;
    variants: { variantId: string }[];
    product: { stockTracked: boolean; variants: { id: string }[] };
}

/** The listing a line goes back in the bag as, or null when it can't. */
export function offeredLine(
    line: ReorderLine,
    listings: readonly ReorderListing[],
    rows: readonly ShelfRow[],
    businessTracks: boolean,
): string | null {
    if (!line.productId) return null;
    const listing = listings.find((l) => l.productId === line.productId);
    if (!listing) return null;
    const options = listing.product.variants;
    if (line.variantId === null) {
        // Bought without an option, so only while it still has none.
        if (options.length > 0) return null;
    } else if (
        !options.some((v) => v.id === line.variantId) ||
        !listing.variants.some((v) => v.variantId === line.variantId)
    ) {
        return null;
    }
    const stock = publicStock({
        tracked: listing.product.stockTracked && businessTracks,
        markedSoldOut: listing.soldOutAt !== null,
        row: shelfFor(rows, line.productId, line.variantId),
    });
    return stock.word === "SOLD_OUT" ? null : listing.id;
}

/**
 * For each line, in order, the listing it goes back in the bag as on this
 * site, or null. Scoped to the business; the order's storefront must be the
 * site's own sells-from storefront.
 */
export async function offeredListings(
    ctx: { organizationId: string; siteId: string },
    storeId: string,
    lines: readonly ReorderLine[],
): Promise<(string | null)[]> {
    const none = lines.map(() => null);
    const productIds = [
        ...new Set(
            lines.map((l) => l.productId).filter((id): id is string => !!id),
        ),
    ];
    if (productIds.length === 0) return none;
    const site = await prisma.site.findFirst({
        where: {
            id: ctx.siteId,
            organizationId: ctx.organizationId,
            deletedAt: null,
        },
        select: { organizationId: true, storefrontId: true },
    });
    const storefront = site ? await effectiveStorefront(prisma, site) : null;
    if (!storefront || storefront.id !== storeId) return none;

    const paused = await overLimit.pausedNow(ctx.organizationId);
    const [listings, rows, businessTracks] = await Promise.all([
        prisma.productListing.findMany({
            where: {
                organizationId: ctx.organizationId,
                storeId,
                productId: { in: productIds },
                product: {
                    status: "PUBLISHED",
                    ...keptByCut(paused?.products ?? null),
                },
            },
            select: {
                id: true,
                productId: true,
                soldOutAt: true,
                variants: { select: { variantId: true } },
                product: {
                    select: {
                        stockTracked: true,
                        variants: { select: { id: true } },
                    },
                },
            },
        }),
        prisma.stockLevel.findMany({
            where: {
                organizationId: ctx.organizationId,
                storeId,
                productId: { in: productIds },
            },
            select: {
                productId: true,
                variantId: true,
                onHand: true,
                promised: true,
                lowStockAlert: true,
            },
        }),
        businessTracksStock(prisma, ctx.organizationId),
    ]);
    return lines.map((l) => offeredLine(l, listings, rows, businessTracks));
}

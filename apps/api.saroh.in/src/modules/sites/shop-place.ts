import { prisma, runInOrgContext } from "@saroh/database";

import { effectiveStorefront } from "./sells-from";

/**
 * A shop the storefront API resolved (DEC-296 B): the business, the store
 * it sells from, and its site when it has one. The site's own checkout and
 * shop pass a site id instead.
 */
export interface ShopPlace {
    organizationId: string;
    storefront: { id: string; name: string };
    siteId: string | null;
}

/**
 * A public shop's business, site and store, from a site's id (its own shop
 * and checkout) or the API's {@link ShopPlace}. The site's store is read by
 * `storefront()`, inside the business's context. Null: no such site, or
 * its business uses its own website.
 */
export async function shopAt(at: string | ShopPlace): Promise<{
    organizationId: string;
    siteId: string | null;
    storefront: () => Promise<{ id: string; name: string } | null>;
} | null> {
    if (typeof at !== "string") {
        return { ...at, storefront: () => Promise.resolve(at.storefront) };
    }
    const site = await prisma.site.findFirst({
        // "Use my own website" (DEC-296 B): its Saroh shop is served nowhere.
        where: {
            id: at,
            deletedAt: null,
            organization: { usesOwnWebsite: false },
        },
        select: { organizationId: true, storefrontId: true },
    });
    return (
        site && {
            organizationId: site.organizationId,
            siteId: at,
            storefront: () => effectiveStorefront(prisma, site),
        }
    );
}

/**
 * A site's shop as a {@link ShopPlace}, whether or not its business uses its
 * own website: for share pictures only, which link to nothing. Null: no such
 * site, or no store it sells from.
 */
export async function pictureShopAt(siteId: string): Promise<ShopPlace | null> {
    const site = await prisma.site.findFirst({
        where: { id: siteId, deletedAt: null },
        select: { organizationId: true, storefrontId: true },
    });
    if (!site) return null;
    const storefront = await runInOrgContext(site.organizationId, () =>
        effectiveStorefront(prisma, site),
    );
    return (
        storefront && {
            organizationId: site.organizationId,
            storefront,
            siteId,
        }
    );
}

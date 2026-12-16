import { prisma } from "@saroh/database";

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
 * `storefront()`, inside the business's context. Null: no such site.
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
        where: { id: at, deletedAt: null },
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

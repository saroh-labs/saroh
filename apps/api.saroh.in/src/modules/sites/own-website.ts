import { prisma, runInOrgContext } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { authorize } from "../organizations/organization-policy";
import { enqueueBusinessSitesRevalidation } from "./page-cache-revalidate";

/**
 * "Use my own website" (DEC-296 B): while on, the business's Saroh site is
 * served on no host (`resolveCurrentPublication`, preview links, test
 * releases, moved addresses) and `siteOriginOf` hands out no link to it.
 * Publishing still works, and the public API still reads the shop and posts.
 *
 * Owner/Admin (`org:update`). A change queues every published site's pages
 * for revalidation on the same transaction, so a kept page stops (or starts)
 * being served at once.
 */
export async function setUsesOwnWebsite(
    ctx: OrganizationContext,
    on: boolean,
): Promise<{ usesOwnWebsite: boolean }> {
    authorize(ctx, "org:update");
    const { organizationId } = ctx;
    await runInOrgContext(organizationId, () =>
        prisma.$transaction(async (tx) => {
            const { count } = await tx.organization.updateMany({
                where: { id: organizationId, usesOwnWebsite: !on },
                data: { usesOwnWebsite: on },
            });
            if (count > 0) {
                await enqueueBusinessSitesRevalidation(
                    tx,
                    organizationId,
                    "own-website",
                );
            }
        }),
    );
    return { usesOwnWebsite: on };
}

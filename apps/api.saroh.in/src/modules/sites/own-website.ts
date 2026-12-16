import { ConflictException } from "@nestjs/common";
import { prisma, runInOrgContext } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { FeatureFlagService } from "../feature-flags/feature-flags.service";
import { FlagKey } from "../feature-flags/flags";
import { authorize } from "../organizations/organization-policy";
import { enqueueBusinessSitesRevalidation } from "./page-cache-revalidate";

/**
 * "Use my own website" (DEC-296 B): while on, the business's Saroh site is
 * served on no host (`resolveCurrentPublication`, preview links, test
 * releases, moved addresses) and `siteOriginOf` hands out no link to it.
 * Publishing still works, and the public API still reads the shop and posts.
 *
 * Turning it on needs the storefront API (`API_STOREFRONT`) on for the
 * business, or its site would go offline with nothing to read the shop.
 * Turning it off is always allowed.
 *
 * Owner/Admin (`org:update`). A change queues every published site's pages
 * for revalidation on the same transaction, so a kept page stops (or starts)
 * being served at once.
 */
// Stateless (it reads the flag rows on every call), as in `sells-from.ts`.
const flags = new FeatureFlagService();

/** Whether this business may turn "Use my own website" on. */
export function ownWebsiteAvailable(organizationId: string): Promise<boolean> {
    return flags.isEnabled(FlagKey.API_STOREFRONT, organizationId);
}

export async function setUsesOwnWebsite(
    ctx: OrganizationContext,
    on: boolean,
): Promise<{ usesOwnWebsite: boolean }> {
    authorize(ctx, "org:update");
    const { organizationId } = ctx;
    if (on && !(await ownWebsiteAvailable(organizationId))) {
        throw new ConflictException({
            message:
                "Using your own website needs the Saroh API for websites, and it isn't on for this business yet. Your Saroh site stays live.",
            details: { reason: "storefront_api_off" },
        });
    }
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

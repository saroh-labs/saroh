import { ConflictException } from "@nestjs/common";
import { prisma } from "@saroh/database";

/** Said when the business has no published site to link a post to. */
export const SITE_NOT_LIVE =
    "Your website isn't live yet. Put it live first: posts link to it.";

/** Said while "Use my own website" is on (DEC-296 B): the site is served nowhere. */
export const SITE_OFF_FOR_OWN_WEBSITE =
    "Posts link to your Saroh site, and it's off while you use your own website. Turn that off in Website settings to post.";

/**
 * A post needs a Saroh site to link to (`siteOriginOf` null): told apart,
 * the business that switched it off for its own website is told so, not
 * asked to publish a site it has.
 */
export async function siteNotLive(
    organizationId: string,
): Promise<ConflictException> {
    const org = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: { usesOwnWebsite: true },
    });
    return new ConflictException({
        message: org?.usesOwnWebsite ? SITE_OFF_FOR_OWN_WEBSITE : SITE_NOT_LIVE,
        details: { code: "SOCIAL_NOT_PUBLIC" },
    });
}

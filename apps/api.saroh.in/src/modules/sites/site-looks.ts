import { BadRequestException } from "@nestjs/common";
import { prisma } from "@saroh/database";
import type { SiteLookId } from "@saroh/templates";
import {
    defaultLookForTemplate,
    isGymLook,
    isLookOffered,
    LOOK_NOT_OFFERED,
    parseLook,
} from "@saroh/templates";

import { isTestRun } from "../../common/test-run";
import { declaredNodeEnv, env } from "../../env";
import { FeatureFlagService } from "../feature-flags/feature-flags.service";
import { FlagKey } from "../feature-flags/flags";
import type { SiteStyle } from "./site-style";

/**
 * Looks on a site (DEC-172, plan U2): Folio, Quiet or Live, behind the
 * `SITE_LOOKS` rollout flag (KD12). The flag gates CHOOSING a look, never
 * having one:
 *
 * - a style save that sets a look, or changes it to another, needs the
 *   flag on for the business ({@link assertLookAllowed});
 * - keeping the look the draft already has (or the live site's), and
 *   clearing it back to Classic, are always accepted, so turning the flag off never locks an
 *   owner out of Website › Style;
 * - a new site starts in its template's look only while the flag is on
 *   ({@link newSiteLook}), except a gym look's own template, which always
 *   carries its look, and so does switching to one ({@link templateOwnLook}).
 *
 * The renderer needs no flag: it draws what the publication says, and a
 * publication only carries a look this API accepted.
 *
 * Readers of `SITE_LOOKS`: this module's three functions (style saves,
 * site creation, the editor's `looksAvailable`).
 */

// Stateless (it reads the flag rows on every call), like `sells-from.ts`'s.
const flags = new FeatureFlagService();

/** The refusal's code, for a client to tell it from a bad value. */
export const LOOK_NOT_AVAILABLE = "look-not-available";

/** Whether this business may choose a look (`SITE_LOOKS`, fails closed). */
export function looksRolloutOn(organizationId: string): Promise<boolean> {
    return flags.isEnabled(FlagKey.SITE_LOOKS, organizationId);
}

/** The look a stored style has, or undefined (Classic, or unreadable). */
export function storedLook(stored: unknown): SiteLookId | undefined {
    if (stored === null || typeof stored !== "object") return undefined;
    const parsed = parseLook((stored as { look?: unknown }).look);
    return parsed.ok ? parsed.look : undefined;
}

/**
 * The look a publication's snapshot was published in, or undefined
 * (Classic, an older snapshot, or no publication).
 */
export function snapshotLook(snapshot: unknown): SiteLookId | undefined {
    if (snapshot === null || typeof snapshot !== "object") return undefined;
    return storedLook((snapshot as { site?: unknown }).site);
}

/** The hidden-look refusal's code (DEC-295). */
export const LOOK_HIDDEN = "look-not-offered";

/**
 * Refuse setting or changing a look while `SITE_LOOKS` is off for the
 * business: a 400 with `details.code` {@link LOOK_NOT_AVAILABLE}. A save
 * with the look the draft already has costs no read of the flag. The look
 * the live site is in is always accepted too (U16): an owner who went back
 * to Classic in the draft can undo that before publishing, flag or no flag.
 *
 * DEC-295: a hidden look (`HIDDEN_LOOKS`, Classic among them) is accepted
 * only while it is the site's own, in the draft or live; switching to one
 * is a 400 with `details.code` {@link LOOK_HIDDEN}.
 */
export async function assertLookAllowed(
    organizationId: string,
    siteId: string,
    next: Pick<SiteStyle, "look">,
): Promise<void> {
    const look = next.look ?? undefined;
    const site = await prisma.site.findFirst({
        where: { id: siteId, organizationId, deletedAt: null },
        select: { style: true },
    });
    if (storedLook(site?.style) === look) return;
    const offered = isLookOffered(look ?? "classic") || everyLookOffered();
    if (offered && (!look || (await looksRolloutOn(organizationId)))) return;
    // Only now the live snapshot, which is the larger read.
    const live = await prisma.site.findFirst({
        where: { id: siteId, organizationId, deletedAt: null },
        select: { currentPublication: { select: { snapshot: true } } },
    });
    if (
        live?.currentPublication &&
        snapshotLook(live.currentPublication.snapshot) === look
    ) {
        return;
    }
    throw new BadRequestException(
        offered
            ? {
                  message: "Looks aren't available for this business yet",
                  details: { field: "look", code: LOOK_NOT_AVAILABLE },
              }
            : {
                  message: LOOK_NOT_OFFERED,
                  details: { field: "look", code: LOOK_HIDDEN },
              },
    );
}

/**
 * The browser stack's switch (`LOOKS_ALL_OFFERED=1`, test only): a save may
 * switch to a hidden look, so a spec can set Folio or Live on a site.
 */
function everyLookOffered(): boolean {
    return (
        env.LOOKS_ALL_OFFERED === "1" &&
        isTestRun({ nodeEnvs: [declaredNodeEnv, env.NODE_ENV], ci: env.CI })
    );
}

/**
 * The look a template always carries, flag or not: a gym look's own
 * template (DEC-317, owner 22 Dec: the gym looks must be usable, so they
 * carry their look without the `SITE_LOOKS` switch). Undefined for every
 * other template, whose look stays behind the flag.
 */
export function templateOwnLook(templateId: string): SiteLookId | undefined {
    const look = defaultLookForTemplate(templateId);
    return isGymLook(look) ? look : undefined;
}

/**
 * The look a new site made from `templateId` starts in: a gym look's
 * template its own look always ({@link templateOwnLook}); any other its
 * industry default while `SITE_LOOKS` is on for the business, else none
 * (Classic).
 */
export async function newSiteLook(
    organizationId: string,
    templateId: string,
): Promise<SiteLookId | undefined> {
    const own = templateOwnLook(templateId);
    if (own) return own;
    if (!(await looksRolloutOn(organizationId))) return undefined;
    const look = defaultLookForTemplate(templateId);
    // A hidden look is never a new site's (DEC-295): Quiet is the one offered.
    return isLookOffered(look) ? look : "quiet";
}

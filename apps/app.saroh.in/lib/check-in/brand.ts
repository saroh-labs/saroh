import "server-only";

import { getPageDraft, getSite, listSites } from "@/lib/sites/service";
import { siteIconOf } from "@/lib/sites/site-icon";
import { resolveStyleVariables } from "@/lib/sites/style";

import type { PosterBrand } from "./types";

/** A hero's photo, from the section's own content; null without one. */
export function heroPhotoOf(
    sections: readonly { type: string; content: unknown; hidden?: boolean }[],
): string | null {
    const hero = sections.find((s) => s.type === "hero" && !s.hidden);
    const image = (hero?.content as { image?: { src?: unknown } } | undefined)
        ?.image;
    return typeof image?.src === "string" && image.src ? image.src : null;
}

/**
 * The business's site look for the poster and the scan page (DEC-313, "in
 * the business's look, never Saroh's"): its `--site-*` colours and faces,
 * its logo, and its home hero's photo. Null when there is no site, or this
 * person can't read it (a Staff member without Website): the poster is then
 * drawn plainly.
 */
export async function readPosterBrand(): Promise<PosterBrand | null> {
    try {
        const sites = await listSites();
        const first = sites[0];
        if (!first) return null;
        const site = await getSite(first.id);
        if (!site) return null;
        const home = site.pages.find((p) => p.isHome);
        const draft = home
            ? await getPageDraft(site.id, home.id).catch(() => null)
            : null;
        return {
            variables: resolveStyleVariables(site.style, site.styleOptions),
            look: site.style.look ?? null,
            logoUrl: siteIconOf(site).businessLogoUrl,
            photoUrl: draft ? heroPhotoOf(draft.sections) : null,
        };
    } catch {
        return null;
    }
}

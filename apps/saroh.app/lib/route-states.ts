import type { RouteModuleStates, SiteLookId } from "@saroh/block-contract";
import { builtInRoute, isGymLook } from "@saroh/block-contract";
import type { Section } from "@saroh/site-blocks";

import type { BookingPageLookup } from "./booking-page";
import { getBookingPage } from "./booking-page";
import type { CatalogueLookup } from "./catalogue";
import { getCatalogue } from "./catalogue";

/**
 * Whether the shop and bookings are on for a published page's hero and Big
 * button (KTD-9, audit finding 2), from the reads the header's main button
 * already makes (`headerAction`, shared through `cache`): a button to
 * `/shop` or `/checkout` goes while the shop doesn't serve, one to `/book`
 * while the booking page offers nothing.
 *
 * Asked only for the modules the page's buttons go to. A read that failed
 * says nothing ("unavailable"), and a module whose state isn't known keeps
 * its button: the site never guesses a module off.
 */

/** The modules a page's own buttons go to. */
export function routeModulesOf(
    sections: readonly Section[],
    look?: SiteLookId | null,
): Set<string> {
    const hrefs: unknown[] = [];
    for (const { type, content } of sections) {
        const c = (content ?? {}) as Record<string, unknown>;
        if (type === "hero") {
            hrefs.push(
                (c.cta as { href?: unknown } | undefined)?.href,
                (c.secondaryCta as { href?: unknown } | undefined)?.href,
            );
        } else if (type === "cta") {
            hrefs.push(c.href);
        } else if (type === "features") {
            hrefs.push((c.button as { href?: unknown } | undefined)?.href);
        }
    }
    const needs = new Set<string>();
    // A gym look's own coaches, classes and week offer Book themselves.
    if (look && isGymLook(look)) needs.add("BOOK");
    for (const href of hrefs) {
        const needed =
            typeof href === "string" ? builtInRoute(href)?.module : null;
        if (needed) needs.add(needed);
    }
    return needs;
}

/** The states, from the shop's and the booking page's reads. */
export function routeStatesOf(
    catalogue: CatalogueLookup<unknown> | null,
    booking: BookingPageLookup | null,
): RouteModuleStates {
    const out: RouteModuleStates = {};
    if (catalogue?.ok) out.SHOP = "on";
    // 404: the shop isn't open for this site.
    else if (catalogue?.reason === "missing") out.SHOP = "off";
    if (booking?.ok) {
        out.BOOK =
            booking.page.open && booking.page.services.length > 0
                ? "on"
                : "off";
    }
    return out;
}

export async function routeStatesFor(
    siteId: string | null,
    sections: readonly Section[],
    look?: SiteLookId | null,
): Promise<RouteModuleStates | null> {
    if (!siteId) return null;
    const needs = routeModulesOf(sections, look);
    if (needs.size === 0) return null;
    const [catalogue, booking] = await Promise.all([
        needs.has("SHOP") ? getCatalogue(siteId) : null,
        needs.has("BOOK") ? getBookingPage(siteId) : null,
    ]);
    return routeStatesOf(catalogue, booking);
}

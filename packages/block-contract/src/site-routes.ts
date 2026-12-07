/**
 * The site's own routes a button may go to without a page of its own
 * (KTD-9, audit finding 2), and the module each needs to be there.
 *
 * ONE TABLE, THREE READERS, so they can't disagree:
 * - the API's pre-publish check (`site-flags.ts`): a button to a route
 *   whose module is off is flagged; to one whose module is on, it isn't a
 *   page that doesn't exist;
 * - the editor's hint under a typed address (`cta-action-fields.tsx`);
 * - the site's hero and Big button, which drop a button whose route's
 *   module is off (`hero-actions.ts` in site-blocks).
 *
 * `/pay` and `/paid` (pay links, the return from paying online) are always
 * there. A module whose state isn't known counts as on: the site never
 * guesses a module off, as the workspace's module gate fails open.
 */

/** A module a route needs, keyed as the public site read keys its pages. */
export type RouteModule = "SHOP" | "BOOK";

/** Each module's state, as far as it is known. */
export type RouteModuleStates = Partial<Record<RouteModule, "on" | "off">>;

export interface BuiltInRoute {
    root: string;
    /** The module it needs; null for a route that is always there. */
    module: RouteModule | null;
    /** "your booking page", for the merchant's sentences. */
    name: string;
}

export const BUILT_IN_ROUTES: readonly BuiltInRoute[] = [
    { root: "/book", module: "BOOK", name: "your booking page" },
    { root: "/shop", module: "SHOP", name: "your online shop" },
    { root: "/checkout", module: "SHOP", name: "your checkout" },
    { root: "/cart", module: "SHOP", name: "your bag" },
    { root: "/pay", module: null, name: "your pay links" },
    { root: "/paid", module: null, name: "your payment page" },
];

/** What a module being off means, in the merchant's words. */
export const ROUTE_MODULE_OFF: Record<RouteModule, string> = {
    BOOK: "bookings are off",
    SHOP: "the shop is off",
};

/** The built-in route an address goes to ("/book?service=x"), or null. */
export function builtInRoute(href: string): BuiltInRoute | null {
    if (!href.startsWith("/")) return null;
    const path = trimTrailingSlashes(href.split(/[?#]/)[0]).toLowerCase();
    return (
        BUILT_IN_ROUTES.find(
            (r) => path === r.root || path.startsWith(`${r.root}/`),
        ) ?? null
    );
}

/**
 * The built-in route an address goes to, when the module it needs is off
 * now; null for any other address, or a module that is on or unknown.
 */
export function offRoute(
    href: string,
    modules: RouteModuleStates | null | undefined,
): (BuiltInRoute & { module: RouteModule }) | null {
    const route = builtInRoute(href);
    if (!route?.module || modules?.[route.module] !== "off") return null;
    return route as BuiltInRoute & { module: RouteModule };
}

/**
 * A path without its trailing slashes. A loop, not `/\/+$/`: that regex is
 * quadratic on a long run of slashes (CodeQL js/polynomial-redos), and these
 * addresses come from merchants. The API's `common/paths.ts` does the same.
 */
function trimTrailingSlashes(path: string): string {
    let end = path.length;
    while (end > 0 && path.charCodeAt(end - 1) === 47) end--;
    return end === path.length ? path : path.slice(0, end);
}

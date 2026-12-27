import type { RenderedHero, RouteModuleStates } from "@saroh/block-contract";
import { offRoute } from "@saroh/block-contract";

/**
 * A hero's buttons with the ones that go to a module that is off taken out
 * (KTD-9, audit finding 2; board FTT-Hero B2): "Shop the bouquets" goes with the
 * shop. The main button gone, the second one takes its place as the main
 * one ("Book a workshop" leads); with no second, the hero has no button. A
 * second button that is off is dropped on its own.
 *
 * `routes` absent (the editor's canvas, a template render, a site whose
 * module states weren't read): the content as it is, so nothing changes
 * where nothing is known. Pure, so the server draws it.
 */
export function heroWithLiveActions(
    content: RenderedHero,
    routes: RouteModuleStates | null | undefined,
): RenderedHero {
    if (!routes) return content;
    const off = (button: { href: string } | undefined) =>
        button !== undefined && offRoute(button.href, routes) !== null;
    const mainOff = off(content.cta);
    const secondOff = off(content.secondaryCta);
    if (!mainOff && !secondOff) return content;
    const { cta, secondaryCta, ...rest } = content;
    const second = secondOff ? undefined : secondaryCta;
    if (!mainOff) return { ...rest, cta };
    return second
        ? { ...rest, cta: { ...second, style: cta?.style ?? "primary" } }
        : rest;
}

/**
 * A section's content less its buttons to a module that is off, for every
 * drawing of it, a gym look's own included. Null: the section is one ask
 * (the Big button) and leaves the page.
 */
export function withLiveActions(
    type: string,
    content: unknown,
    routes: RouteModuleStates | null | undefined,
): unknown {
    if (!routes || content === null || typeof content !== "object") {
        return content;
    }
    if (type === "hero") {
        return heroWithLiveActions(content as RenderedHero, routes);
    }
    if (type === "cta") {
        const { href } = content as { href?: string };
        return href && buttonRouteOff({ href }, routes) ? null : content;
    }
    if (type === "features") {
        const { button, ...rest } = content as {
            button?: { href?: string };
        };
        return button?.href && buttonRouteOff({ href: button.href }, routes)
            ? rest
            : content;
    }
    return content;
}

/** Whether a lone button (the Big button) goes to a module that is off. */
export function buttonRouteOff(
    button: { href: string },
    routes: RouteModuleStates | null | undefined,
): boolean {
    return offRoute(button.href, routes) !== null;
}

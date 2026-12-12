import { describe, expect, it } from "vitest";

import type { SitePage } from "@/lib/sites/service";

import { BUILT_IN_ROUTES } from "@saroh/block-contract";

import {
    isMissingPage,
    routeOffHint,
    shownAction,
    withCtaLabel,
} from "./cta-action-fields";

/**
 * A button emptied back to nothing disappears; a button whose label is being
 * retyped keeps what it does (review of #255).
 */
describe("withCtaLabel", () => {
    it.each([
        ["a web address", { kind: "url", href: "" }],
        ["a call", { kind: "call", number: "" }],
        ["a WhatsApp message", { kind: "whatsapp", number: "" }],
        ["an email", { kind: "email", address: "" }],
        ["a page", { kind: "page", pageId: "" }],
    ] as const)("removes an emptied %s button", (_label, action) => {
        expect(withCtaLabel({ label: "Go", action }, "")).toBeUndefined();
    });

    it("keeps a button's number while its label is retyped", () => {
        const next = withCtaLabel(
            {
                label: "Call",
                action: { kind: "call", number: "+44 113 496 0000" },
            },
            "",
        );
        expect(next).toEqual({
            label: "",
            action: { kind: "call", number: "+44 113 496 0000" },
            style: "primary",
        });
    });

    it("lifts a v1 href into an action", () => {
        expect(
            withCtaLabel({ label: "Shop", href: "/products" }, "Shop now"),
        ).toEqual({
            label: "Shop now",
            action: { kind: "url", href: "/products" },
            style: "primary",
        });
    });
});

/** Raw paths are never shown to a merchant (editor audit, 21 Nov). */
describe("a typed link to the site's own page", () => {
    const pages = [
        { id: "p1", path: "/", isHome: true },
        { id: "p2", path: "/about" },
    ] as unknown as SitePage[];

    it("reads as that page", () => {
        expect(shownAction({ kind: "url", href: "/about/" }, pages)).toEqual({
            kind: "page",
            pageId: "p2",
        });
        expect(
            shownAction({ kind: "url", href: "/about#hours" }, pages),
        ).toEqual({ kind: "url", href: "/about#hours" });
    });

    it("says a page the site doesn't have is missing", () => {
        expect(isMissingPage({ kind: "url", href: "/products" }, pages)).toBe(
            true,
        );
        expect(isMissingPage({ kind: "url", href: "/about?x=1" }, pages)).toBe(
            false,
        );
        expect(
            isMissingPage({ kind: "url", href: "https://example.com" }, pages),
        ).toBe(false);
        // The site's own routes answer without a page.
        for (const href of [
            "/book",
            "/book?service=x",
            "/shop/mats",
            "/checkout",
            "/pay/abc",
        ]) {
            expect(isMissingPage({ kind: "url", href }, pages)).toBe(false);
        }
    });
});

/**
 * KTD-9: the hint and the API's pre-publish check read one table
 * (`BUILT_IN_ROUTES`) and one set of states (the site read's
 * `routeModules`), so a button the check lists is the one the hint names.
 * `site-flags.spec.ts` walks the same table on the API's side.
 */
describe("a button to a module that is off", () => {
    const pages = [
        { id: "p1", path: "/", isHome: true },
        { id: "p_book", path: "/book", kind: "BOOK" },
    ] as unknown as SitePage[];

    it("is named exactly when the route's module is off", () => {
        for (const route of BUILT_IN_ROUTES) {
            for (const state of ["on", "off"] as const) {
                const hint = routeOffHint(
                    { kind: "url", href: route.root },
                    pages,
                    { SHOP: state, BOOK: state },
                );
                expect([route.root, state, hint !== null]).toEqual([
                    route.root,
                    state,
                    route.module !== null && state === "off",
                ]);
            }
            expect(
                routeOffHint({ kind: "url", href: route.root }, pages, null),
            ).toBeNull();
        }
    });

    it("says why, in the owner's words", () => {
        expect(
            routeOffHint({ kind: "url", href: "/shop" }, pages, {
                SHOP: "off",
            }),
        ).toBe(
            "This goes to your online shop, but the shop is off, so the button won't show on your site.",
        );
    });

    it("covers a picked Book page too", () => {
        expect(
            routeOffHint({ kind: "page", pageId: "p_book" }, pages, {
                BOOK: "off",
            }),
        ).toContain("bookings are off");
        expect(
            routeOffHint({ kind: "page", pageId: "p1" }, pages, {
                BOOK: "off",
                SHOP: "off",
            }),
        ).toBeNull();
    });
});

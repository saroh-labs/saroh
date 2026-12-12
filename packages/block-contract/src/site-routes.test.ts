import { describe, expect, it } from "vitest";

import { BUILT_IN_ROUTES, builtInRoute, offRoute } from "./site-routes";

describe("the site's built-in routes (KTD-9)", () => {
    it("finds the route an address goes to, under it or with a query", () => {
        expect(builtInRoute("/book")?.module).toBe("BOOK");
        expect(builtInRoute("/book?service=x")?.module).toBe("BOOK");
        expect(builtInRoute("/shop///")?.module).toBe("SHOP");
        // A long run of slashes answers at once (no quadratic regex).
        const started = Date.now();
        expect(builtInRoute(`/${"/".repeat(50_000)}x`)).toBeNull();
        expect(Date.now() - started).toBeLessThan(200);
        expect(builtInRoute("/shop/mats/")?.module).toBe("SHOP");
        expect(builtInRoute("/Checkout")?.module).toBe("SHOP");
        expect(builtInRoute("/cart/")?.root).toBe("/cart");
        expect(builtInRoute("/cartography")).toBeNull();
        expect(builtInRoute("/pay/abc")?.module).toBeNull();
        expect(builtInRoute("/booking")).toBeNull();
        expect(builtInRoute("/products")).toBeNull();
        expect(builtInRoute("https://example.com/book")).toBeNull();
    });

    it("says a route is off only when its module is known to be off", () => {
        for (const route of BUILT_IN_ROUTES) {
            expect(offRoute(route.root, null)).toBeNull();
            expect(offRoute(route.root, {})).toBeNull();
            expect(offRoute(route.root, { SHOP: "on", BOOK: "on" })).toBeNull();
            const off = offRoute(route.root, { SHOP: "off", BOOK: "off" });
            expect(off?.root ?? null).toBe(route.module ? route.root : null);
        }
        expect(offRoute("/book", { SHOP: "off" })).toBeNull();
        expect(offRoute("/cart", { SHOP: "off" })?.module).toBe("SHOP");
        expect(offRoute("/checkout", { SHOP: "off" })?.module).toBe("SHOP");
    });
});

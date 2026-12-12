import { beforeEach, describe, expect, it, vi } from "vitest";

import { CartOpener } from "@/components/cart-opener";
import { dontCachePage } from "@/lib/page-cache/site-rules";

import ShopPage from "../shop/(listing)/page";
import CartPage, { metadata } from "./page";

const site = vi.hoisted((): { resolved: unknown; draw: string } => ({
    resolved: null,
    draw: "builtin",
}));

vi.mock("@/lib/publication", () => ({
    getSiteForPage: vi.fn(() => Promise.resolve(site.resolved)),
}));
vi.mock("@/lib/module-pages", () => ({
    moduleRoute: vi.fn(() => ({ draw: site.draw })),
}));
vi.mock("@/lib/page-cache/site-rules", () => ({ dontCachePage: vi.fn() }));
vi.mock("@/components/cart-opener", () => ({ CartOpener: vi.fn() }));
vi.mock("../shop/(listing)/page", () => ({ default: vi.fn() }));
vi.mock("next/navigation", () => ({
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
}));

const params = Promise.resolve({ domain: "northwind.saroh.dev" });

interface Drawn {
    type: unknown;
    props: { domain?: string; children?: Drawn[] } & Record<string, unknown>;
}

describe("/cart, the shop with the bag open (KTD-3)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        site.resolved = {
            siteId: "site_1",
            modules: [],
            snapshot: { site: { name: "Northwind Supply" }, pages: [] },
        };
        site.draw = "builtin";
    });

    it("draws the shop as /shop does, with the bag opened over it, and is never kept", async () => {
        const drawn = (await CartPage({ params })) as unknown as Drawn;
        const [opener, shop] = drawn.props.children as [Drawn, Drawn];
        expect(opener.type).toBe(CartOpener);
        expect(shop.type).toBe(ShopPage);
        expect(await (shop.props.searchParams as Promise<unknown>)).toEqual({});
        expect(dontCachePage).toHaveBeenCalledWith("cart");
    });

    it("is kept out of search", () => {
        expect(metadata.robots).toEqual({ index: false, follow: false });
    });

    it("is a 404 when the site is gone or its Shop page's module is off", async () => {
        site.draw = "unavailable";
        await expect(CartPage({ params })).rejects.toThrow("NEXT_NOT_FOUND");
        site.resolved = null;
        await expect(CartPage({ params })).rejects.toThrow("NEXT_NOT_FOUND");
    });
});

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as ModulePages from "@/lib/module-pages";

import { PublishedPage } from "@/components/published-page";
import { getCatalogue } from "@/lib/catalogue";
import { dontCachePage } from "@/lib/page-cache/site-rules";
import { getCheckoutOptions } from "@/lib/shop-checkout";
import { getProductGridFeeds } from "@/lib/site-product-grids";
import { LookShopListing, ShopUnavailable } from "@saroh/site-blocks";
import { redirect } from "next/navigation";

import ShopPage, { generateMetadata } from "./page";

interface Lookup {
    ok: boolean;
    reason?: string;
    data?: { products: { name: string; categoryName?: string }[] };
}

interface Drawn {
    type: unknown;
    props: Record<string, unknown>;
}

const site = vi.hoisted(() => {
    const state: {
        resolved: unknown;
        lookup: Lookup;
        draw: string;
        page: unknown;
        feeds: unknown;
        look: string | undefined;
    } = {
        resolved: null,
        lookup: { ok: true },
        draw: "builtin",
        page: null,
        feeds: undefined,
        look: undefined,
    };
    return state;
});

vi.mock("@/lib/publication", () => ({
    getSiteForHost: vi.fn(() => Promise.resolve(site.resolved)),
    getSiteForPage: vi.fn(() => Promise.resolve(site.resolved)),
    findPageByPath: vi.fn(() => null),
    postsPrefix: vi.fn(() => "blog"),
}));
vi.mock("@/lib/module-pages", async (importOriginal) => ({
    // The rule that keeps an empty page out of search is the real one.
    ...(await importOriginal<typeof ModulePages>()),
    findModulePage: vi.fn(() => null),
    isFreePage: vi.fn(() => false),
    moduleLabel: vi.fn(() => "Shop"),
    // A deep link (`?all=1`) goes past a Shop page, as the real one does.
    moduleRoute: vi.fn(
        (_pages: unknown, _modules: unknown, _kind: unknown, deep?: boolean) =>
            deep ? { draw: "builtin" } : { draw: site.draw, page: site.page },
    ),
}));
vi.mock("@/lib/site-contact", () => ({ getSiteContact: vi.fn() }));
vi.mock("@/lib/site-product-grids", () => ({
    getProductGridFeeds: vi.fn(() => Promise.resolve(site.feeds)),
}));
vi.mock("@/lib/api-url", () => ({ publicApiUrl: () => "https://api.test" }));
vi.mock("@/lib/catalogue", () => ({
    getCatalogue: vi.fn(() => Promise.resolve(site.lookup)),
}));
vi.mock("@/lib/test-metadata", () => ({
    shareable: vi.fn((_resolved: unknown, metadata: unknown) => metadata),
}));
vi.mock("@/lib/shop-checkout", () => ({ getCheckoutOptions: vi.fn() }));
vi.mock("@/lib/shop-checkout-shape", () => ({
    enquiryPagePath: vi.fn(() => null),
}));
vi.mock("@/lib/page-cache/site-rules", () => ({
    dontCachePage: vi.fn(),
    listsProducts: vi.fn(),
}));
vi.mock("@/components/published-page", () => ({ PublishedPage: vi.fn() }));
vi.mock("@saroh/site-blocks", () => ({
    LookShopListing: vi.fn(),
    ModulePageUnavailable: vi.fn(),
    NotTakingOrders: vi.fn(),
    ShopUnavailable: vi.fn(),
    lookOf: () => site.look,
    modulePageTopOf: () => null,
    reachOf: () => null,
    shopCategoryOf: (v: unknown, products: { categoryName?: string }[]) =>
        products.some((p) => p.categoryName === v) ? v : null,
    shopFactsLine: () => null,
    shopLeadLine: () => null,
    shopSortOf: (v: unknown) =>
        ["newest", "price-asc", "price-desc"].includes(v as string) ? v : null,
}));
vi.mock("next/navigation", () => ({
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
    redirect: vi.fn((to: string) => {
        throw new Error(`NEXT_REDIRECT ${to}`);
    }),
}));
vi.mock("../../[slug]/page", () => ({
    default: () => null,
    generateMetadata: vi.fn(),
}));

const params = Promise.resolve({ domain: "northwind.saroh.dev" });

describe("the shop's tab title", () => {
    beforeEach(() => {
        site.resolved = {
            siteId: "site_1",
            modules: [],
            snapshot: { site: { name: "Northwind Supply" }, pages: [] },
        };
        site.lookup = { ok: true, data: { products: [{ name: "Crates" }] } };
        site.draw = "builtin";
    });

    it("names the shop when it has something to sell", async () => {
        const metadata = await generateMetadata({ params });
        expect(metadata?.title).toBe("Shop · Northwind Supply");
    });

    it("describes the shop by what it sells, and names its one address on the site's own domain", async () => {
        site.resolved = {
            siteId: "site_1",
            modules: [],
            primaryHost: "www.northwind.example",
            snapshot: { site: { name: "Northwind Supply" }, pages: [] },
        };
        site.lookup = {
            ok: true,
            data: { products: [{ name: "Crates" }, { name: "Pallets" }] },
        };
        const metadata = await generateMetadata({ params });
        expect(metadata?.description).toBe(
            "Shop Crates and Pallets from Northwind Supply online.",
        );
        expect(metadata?.alternates?.canonical).toBe(
            "https://www.northwind.example/shop",
        );
    });

    it("says the page isn't found when the shop 404s", async () => {
        site.lookup = { ok: false, reason: "missing" };
        const metadata = await generateMetadata({ params });
        expect(metadata?.title).toBe("Page not found · Northwind Supply");
    });

    it("keeps the shop's title while it is only unavailable", async () => {
        site.lookup = { ok: false, reason: "unavailable" };
        const metadata = await generateMetadata({ params });
        expect(metadata?.title).toBe("Shop · Northwind Supply");
    });
});

describe("a shop with nothing to show is kept out of search", () => {
    beforeEach(() => {
        site.resolved = {
            siteId: "site_1",
            modules: [],
            snapshot: { site: { name: "Northwind Supply" }, pages: [] },
        };
        site.lookup = { ok: true, data: { products: [{ name: "Crates" }] } };
        site.draw = "builtin";
    });

    const NOT_FOR_SEARCH = { index: false, follow: true };

    it("leaves a shop with something to sell to be indexed", async () => {
        const metadata = await generateMetadata({ params });
        expect(metadata?.robots).toBeUndefined();
    });

    it("stays indexed while the shop's read fails: a blip says nothing", async () => {
        site.lookup = { ok: false, reason: "unavailable" };
        const metadata = await generateMetadata({ params });
        expect(metadata?.robots).toBeUndefined();
        expect(metadata?.title).toBe("Shop · Northwind Supply");
        expect(metadata?.openGraph).toMatchObject({ url: "/shop" });
    });

    it("says noindex for a shop with nothing on sale", async () => {
        site.lookup = { ok: true, data: { products: [] } };
        const metadata = await generateMetadata({ params });
        expect(metadata?.robots).toEqual(NOT_FOR_SEARCH);
    });

    it("says noindex while the Shop page is taken off the site", async () => {
        site.draw = "unavailable";
        const metadata = await generateMetadata({ params });
        expect(metadata?.robots).toEqual(NOT_FOR_SEARCH);
    });

    it("follows the catalogue for a published Shop page too", async () => {
        site.draw = "page";
        site.lookup = { ok: true, data: { products: [] } };
        const metadata = await generateMetadata({ params });
        expect(metadata?.robots).toEqual({ index: false, follow: true });
    });
});

describe("what /shop draws for a site with a published Shop page", () => {
    const sold = Array.from({ length: 13 }, (_, i) => ({
        slug: `p${i}`,
        name: `P${i}`,
    }));
    const grid = {
        type: "productGrid",
        contractVersion: 1,
        content: { source: "newest", count: 12 },
    };
    const shopPage = {
        path: "/shop",
        kind: "SHOP",
        title: "Shop",
        isHome: false,
        sections: [grid],
    };
    const open = async (query = {}) =>
        (await ShopPage({
            params,
            searchParams: Promise.resolve(query),
        })) as unknown as Drawn;
    /** The one element a `<main>` wraps, or the element itself. */
    const inside = (element: Drawn): Drawn => {
        const children = element.props.children;
        return Array.isArray(children)
            ? (children.at(-1) as Drawn)
            : ((children as Drawn | undefined) ?? element);
    };

    beforeEach(() => {
        vi.clearAllMocks();
        site.resolved = {
            siteId: "site_1",
            modules: { SHOP: "on" },
            snapshot: { site: { name: "Northwind Supply" }, pages: [shopPage] },
        };
        site.lookup = { ok: true, data: { products: sold } };
        site.draw = "page";
        site.page = shopPage;
        site.feeds = [{ products: sold.slice(0, 12) }];
    });

    it("says there's more when 13 sold don't fit a grid of 12", async () => {
        const element = inside(await open());
        expect(element.type).toBe(PublishedPage);
        const grids = element.props.productGrids as { moreHref?: string }[];
        expect(grids[0]?.moreHref).toBe("/shop?all=1");
    });

    it("draws the built-in listing on ?all=1, reading no grid", async () => {
        const element = inside(await open({ all: "1" }));
        expect(element.type).toBe(LookShopListing);
        expect(element.props.products).toEqual(sold);
        expect(getProductGridFeeds).not.toHaveBeenCalled();
    });

    it("draws ShopUnavailable when the catalogue fails, and isn't kept", async () => {
        site.lookup = { ok: false, reason: "unavailable" };
        const element = await open();
        expect(element.type).toBe(ShopUnavailable);
        expect(element.props.retryHref).toBe("/shop");
        expect(dontCachePage).toHaveBeenCalled();
    });

    it("tries the address it was opened on again", async () => {
        site.lookup = { ok: false, reason: "unavailable" };
        const element = await open({ all: "1" });
        expect(element.type).toBe(ShopUnavailable);
        expect(element.props.retryHref).toBe("/shop?all=1");
    });

    it("asks for the catalogue and the grids together", async () => {
        const order: string[] = [];
        vi.mocked(getCatalogue).mockImplementationOnce(async () => {
            order.push("catalogue");
            await Promise.resolve();
            order.push("catalogue done");
            return site.lookup as never;
        });
        vi.mocked(getProductGridFeeds).mockImplementationOnce(() => {
            order.push("grids");
            return Promise.resolve(site.feeds as never);
        });
        await open();
        expect(order.indexOf("grids")).toBeLessThan(
            order.indexOf("catalogue done"),
        );
    });
});

describe("the shop's sort in the address (KTD-8)", () => {
    const open = async (query: Record<string, string> = {}) =>
        (await ShopPage({
            params,
            searchParams: Promise.resolve(query),
        })) as unknown as Drawn;
    const listing = (element: Drawn): Drawn => {
        // `<main>`: the not-taking-orders band (or null), then the listing.
        const [, drawn] = element.props.children as [unknown, Drawn];
        return drawn;
    };

    beforeEach(() => {
        vi.clearAllMocks();
        site.resolved = {
            siteId: "site_1",
            modules: { SHOP: "on" },
            snapshot: { site: { name: "Northwind Supply" }, pages: [] },
        };
        site.lookup = { ok: true, data: { products: [{ name: "Crates" }] } };
        site.draw = "builtin";
        site.look = "quiet";
    });

    it("reads the shop in the visitor's order and hands the listing the sort", async () => {
        const element = listing(await open({ sort: "price-asc" }));
        expect(getCatalogue).toHaveBeenCalledWith("site_1", "price-asc");
        expect(element.type).toBe(LookShopListing);
        expect(element.props.sort).toBe("price-asc");
    });

    it("sends an unknown sort to the address without it: one page kept", async () => {
        await expect(open({ sort: "nonsense" })).rejects.toThrow(
            "NEXT_REDIRECT /shop",
        );
        await expect(open({ sort: "nonsense", all: "1" })).rejects.toThrow(
            "NEXT_REDIRECT /shop?all=1",
        );
        await expect(open({ sort: "" })).rejects.toThrow("NEXT_REDIRECT");
        expect(redirect).toHaveBeenCalledTimes(3);
        expect(getCatalogue).not.toHaveBeenCalled();
    });

    it("draws the visitor's category on the server, so the first paint shows its products", async () => {
        site.lookup = {
            ok: true,
            data: { products: [{ name: "Crates", categoryName: "Boxes" }] },
        };
        const element = listing(await open({ category: "Boxes" }));
        expect(element.props.category).toBe("Boxes");
        expect(listing(await open()).props.category).toBeNull();
    });

    it("sends a category the shop has none of away, keeping the sort", async () => {
        await expect(
            open({ category: "Nothing", sort: "newest", all: "1" }),
        ).rejects.toThrow("NEXT_REDIRECT /shop?all=1&sort=newest");
        await expect(open({ category: "" })).rejects.toThrow(
            "NEXT_REDIRECT /shop",
        );
    });

    it("keeps the shop's own order with no sort", async () => {
        const element = listing(await open());
        expect(getCatalogue).toHaveBeenCalledWith("site_1", null);
        expect(element.props.sort).toBeNull();
    });

    it("has each card ask about ordering where orders are taken by asking", async () => {
        vi.mocked(getCheckoutOptions).mockResolvedValueOnce({
            canOrder: false,
        } as never);
        expect(listing(await open()).props.askAbout).toBe(true);
        vi.mocked(getCheckoutOptions).mockResolvedValueOnce({
            canOrder: false,
            notTakingOrders: true,
        } as never);
        expect(listing(await open()).props.askAbout).toBe(false);
        vi.mocked(getCheckoutOptions).mockResolvedValueOnce({
            canOrder: true,
        } as never);
        expect(listing(await open()).props.askAbout).toBe(false);
    });

    it("draws Classic's shop in the same listing, with no look (the Classic switch)", async () => {
        site.look = undefined;
        const element = listing(await open({ sort: "newest" }));
        expect(element.type).toBe(LookShopListing);
        expect(element.props.look).toBeUndefined();
        expect(element.props.sort).toBe("newest");
    });
});

describe("the helpers the shop calls on the server", () => {
    // D46 (9 Dec): `shopCategoryOf` lived in a "use client" module. On the
    // server every export of one is a client reference, so calling it threw
    // and `/shop?all=1` drew "This page didn't load". The mock above hides
    // that, so this reads where each called helper really lives.
    it('calls no function from a "use client" module of @saroh/site-blocks', () => {
        const src = join(
            import.meta.dirname,
            "../../../../../../packages/site-blocks/src",
        );
        const index = readFileSync(join(src, "index.ts"), "utf8");
        const page = readFileSync(
            join(import.meta.dirname, "page.tsx"),
            "utf8",
        );
        const imported = /import\s*\{([^}]*)\}\s*from\s*"@saroh\/site-blocks"/
            .exec(page)?.[1]
            ?.split(",")
            .map((n) => n.trim())
            .filter((n) => /^[a-z]/.test(n) && page.includes(`${n}(`));
        expect(imported).toContain("shopCategoryOf");
        for (const name of imported ?? []) {
            const from = new RegExp(
                `export\\s*\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from\\s*"(\\.[^"]+)"`,
            ).exec(index)?.[1];
            const file = [".ts", ".tsx"]
                .map((ext) => join(src, `${from}${ext}`))
                .find((f) => existsSync(f));
            expect(file, name).toBeDefined();
            expect(
                /^\s*["']use client["']/m.test(
                    readFileSync(file ?? "", "utf8"),
                ),
                `${name} is in a "use client" module`,
            ).toBe(false);
        }
    });
});

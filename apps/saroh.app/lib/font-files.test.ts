import { describe, expect, it, vi } from "vitest";

import { handleSiteFont, withSiteFonts } from "./font-files";

/** The font route (DEC-295): same-origin fonts, never an open proxy. */

const MEDIA = "https://media.saroh.test";
const PATH = "/_fonts/google/playfair-display/400-normal-latin.woff2";
const ENV = { NEXT_PUBLIC_SITE_MEDIA_URL: MEDIA };

/** A Cache API stand-in, and the waitUntil a test can await. */
function deps(fetch: (url: string) => Promise<Response>) {
    const store = new Map<string, Response>();
    const pending: Promise<unknown>[] = [];
    return {
        store,
        settle: () => Promise.all(pending),
        ctx: { waitUntil: (p: Promise<unknown>) => void pending.push(p) },
        deps: {
            fetch,
            openCache: () =>
                Promise.resolve({
                    match: (key: string) =>
                        Promise.resolve(store.get(key)?.clone()),
                    put: (key: string, res: Response) => {
                        store.set(key, res);
                        return Promise.resolve();
                    },
                }),
        },
    };
}

function woff2(type = "font/woff2"): Response {
    return new Response(new Uint8Array([0x77, 0x4f, 0x46, 0x32]), {
        headers: { "content-type": type },
    });
}

describe("handleSiteFont", () => {
    it("streams the mirrored file from the media address, kept a year", async () => {
        const fetch = vi.fn(() => Promise.resolve(woff2()));
        const t = deps(fetch);
        const res = await handleSiteFont(
            new Request(`https://northwind.saroh.app${PATH}`),
            ENV,
            t.deps,
            t.ctx,
        );
        expect(fetch).toHaveBeenCalledWith(
            `${MEDIA}/fonts/google/playfair-display/400-normal-latin.woff2`,
            { redirect: "manual" },
        );
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toBe("font/woff2");
        expect(res.headers.get("cache-control")).toContain("immutable");
        expect((await res.arrayBuffer()).byteLength).toBe(4);
    });

    it("a second request is served from the cache, with one bucket read", async () => {
        const fetch = vi.fn(() => Promise.resolve(woff2()));
        const t = deps(fetch);
        await handleSiteFont(
            new Request(`https://northwind.saroh.app${PATH}`),
            ENV,
            t.deps,
            t.ctx,
        );
        await t.settle();
        const again = await handleSiteFont(
            new Request(`https://another.saroh.app${PATH}`),
            ENV,
            t.deps,
            t.ctx,
        );
        expect(fetch).toHaveBeenCalledOnce();
        expect(again.status).toBe(200);
        expect(again.headers.get("content-type")).toBe("font/woff2");
        expect((await again.arrayBuffer()).byteLength).toBe(4);
    });

    it("refuses any other path, a search, or no media address", async () => {
        const fetch = vi.fn(() => Promise.resolve(woff2()));
        const t = deps(fetch);
        for (const [path, env] of [
            ["/_fonts/google/../org/x/400-normal-latin.woff2", ENV],
            ["/_fonts/google/a/400-normal-latin.woff", ENV],
            ["/_fonts/org/a/400-normal-latin.woff2", ENV],
            [`${PATH}?v=1`, ENV],
            [PATH, {}],
        ] as const) {
            const res = await handleSiteFont(
                new Request(`https://northwind.saroh.app${path}`),
                env,
                t.deps,
                t.ctx,
            );
            expect(res.status).toBe(404);
        }
        expect(fetch).not.toHaveBeenCalled();
    });

    it("passes on nothing that isn't a woff2 file, and keeps no failure", async () => {
        for (const answer of [
            woff2("text/html"),
            new Response("gone", { status: 404 }),
        ]) {
            const t = deps(() => Promise.resolve(answer));
            const res = await handleSiteFont(
                new Request(`https://northwind.saroh.app${PATH}`),
                ENV,
                t.deps,
                t.ctx,
            );
            expect(res.status).toBe(404);
            await t.settle();
            expect(t.store.size).toBe(0);
        }
    });

    it("leaves every other path to the next handler", async () => {
        const next = vi.fn(() => Promise.resolve(new Response("page")));
        const t = deps(vi.fn());
        const handle = withSiteFonts(next, t.deps);
        await handle(
            new Request("https://northwind.saroh.app/about"),
            ENV,
            t.ctx,
        );
        expect(next).toHaveBeenCalledOnce();
    });
});

import { describe, expect, it, vi } from "vitest";

import { handleSiteFont, withSiteFonts } from "./font-files";

/** The font route (DEC-295): same-origin fonts, never an open proxy. */

const MEDIA = "https://media.saroh.test";
const PATH = "/_fonts/google/playfair-display/400-normal-latin.woff2";
const ENV = { NEXT_PUBLIC_SITE_MEDIA_URL: MEDIA };

function woff2(type = "font/woff2"): Response {
    return new Response(new Uint8Array([0x77, 0x4f, 0x46, 0x32]), {
        headers: { "content-type": type },
    });
}

describe("handleSiteFont", () => {
    it("streams the mirrored file from the media address, kept a year", async () => {
        const fetch = vi.fn(() => Promise.resolve(woff2()));
        const res = await handleSiteFont(
            new Request(`https://northwind.saroh.app${PATH}`),
            ENV,
            { fetch },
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

    it("refuses any other path, a search, or no media address", async () => {
        const fetch = vi.fn(() => Promise.resolve(woff2()));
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
                { fetch },
            );
            expect(res.status).toBe(404);
        }
        expect(fetch).not.toHaveBeenCalled();
    });

    it("passes on nothing that isn't a woff2 file", async () => {
        for (const answer of [
            woff2("text/html"),
            new Response("gone", { status: 404 }),
        ]) {
            const res = await handleSiteFont(
                new Request(`https://northwind.saroh.app${PATH}`),
                ENV,
                { fetch: () => Promise.resolve(answer) },
            );
            expect(res.status).toBe(404);
        }
    });

    it("leaves every other path to the next handler", async () => {
        const next = vi.fn(() => Promise.resolve(new Response("page")));
        const handle = withSiteFonts(next, { fetch: vi.fn() });
        await handle(new Request("https://northwind.saroh.app/about"), ENV, {});
        expect(next).toHaveBeenCalledOnce();
    });
});

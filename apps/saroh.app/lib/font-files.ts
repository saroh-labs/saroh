import { googleFontKeyOfPath } from "@saroh/block-contract";
import { mediaBaseOf } from "@saroh/site-blocks/image-sizes";

import type { ImageCacheStore, WaitUntilLike } from "./images/resize";
import { notAllowed, routeNotFound } from "./images/resize";

/**
 * The merchant sites' font route (DEC-295): `/_fonts/google/<slug>/<file>`
 * on a site's own host, answered by the Worker (`worker.ts`) before the page
 * cache and Next. A chosen Google family's files are mirrored to the media
 * bucket, which sends no CORS headers, and a browser refuses a font from
 * another origin without them; so pages name this same-origin path
 * (`googleFontPath`) and the Worker streams the file from the bucket.
 *
 * Never an open proxy: only a path of the mirror's own shape
 * (`googleFontKeyOfPath`: `fonts/google/…woff2`, no dots but the
 * extension), only from the public media address
 * (`NEXT_PUBLIC_SITE_MEDIA_URL`, the bucket the mirror writes to), and
 * only a woff2 answer. Shared by every site and public anyway, so any host
 * may ask. A file read once is kept in the Worker's cache (keyed by its
 * bucket address, so every site shares it); a failure is never kept.
 */
export const FONT_ROUTE = "/_fonts/";

/** A stored face never changes: a new cut is a new key. */
const IMMUTABLE = "public, max-age=31536000, immutable";

export interface SiteFontsEnv {
    NEXT_PUBLIC_SITE_MEDIA_URL?: string;
}

export interface SiteFontsDeps {
    openCache: () => Promise<ImageCacheStore>;
    fetch: (input: string, init?: RequestInit) => Promise<Response>;
}

const fontResponse = (body: BodyInit | null) =>
    new Response(body, {
        headers: {
            "content-type": "font/woff2",
            "cache-control": IMMUTABLE,
            "x-content-type-options": "nosniff",
        },
    });

/** Answers one request to the route. Never throws. */
export async function handleSiteFont(
    request: Request,
    env: SiteFontsEnv,
    deps: SiteFontsDeps,
    ctx: WaitUntilLike,
): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
        return notAllowed();
    }
    const url = new URL(request.url);
    const key = googleFontKeyOfPath(url.pathname);
    const base = mediaBaseOf(env.NEXT_PUBLIC_SITE_MEDIA_URL);
    if (!key || url.search || !base) return routeNotFound();
    try {
        const source = `${base}/${key}`;
        const cache = await deps.openCache();
        const kept = await cache.match(source);
        if (kept) {
            return request.method === "HEAD"
                ? fontResponse(null)
                : fontResponse(kept.body);
        }
        const res = await deps.fetch(source, { redirect: "manual" });
        const type = res.headers.get("content-type")?.split(";")[0].trim();
        if (!res.ok || !res.body || type !== "font/woff2") {
            await res.body?.cancel();
            return routeNotFound();
        }
        const bytes = await res.arrayBuffer();
        ctx.waitUntil(
            cache.put(source, fontResponse(bytes.slice(0))).catch(() => {
                // Not kept: the next request reads the bucket again.
            }),
        );
        return fontResponse(request.method === "HEAD" ? null : bytes);
    } catch {
        return routeNotFound();
    }
}

/** Wraps the Worker's handler: the font route first, everything else on. */
export function withSiteFonts<E extends SiteFontsEnv, C extends WaitUntilLike>(
    next: (request: Request, env: E, ctx: C) => Promise<Response>,
    deps: SiteFontsDeps,
): (request: Request, env: E, ctx: C) => Promise<Response> {
    return (request, env, ctx) =>
        new URL(request.url).pathname.startsWith(FONT_ROUTE)
            ? handleSiteFont(request, env, deps, ctx)
            : next(request, env, ctx);
}

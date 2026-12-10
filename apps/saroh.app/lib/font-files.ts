import { googleFontKeyOfPath } from "@saroh/block-contract";
import { mediaBaseOf } from "@saroh/site-blocks/image-sizes";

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
 * may ask.
 */
export const FONT_ROUTE = "/_fonts/";

/** A stored face never changes: a new cut is a new key. */
const IMMUTABLE = "public, max-age=31536000, immutable";

export interface SiteFontsEnv {
    NEXT_PUBLIC_SITE_MEDIA_URL?: string;
}

export interface SiteFontsDeps {
    fetch: (input: string, init?: RequestInit) => Promise<Response>;
}

/** Answers one request to the route. Never throws. */
export async function handleSiteFont(
    request: Request,
    env: SiteFontsEnv,
    deps: SiteFontsDeps,
): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
        return notAllowed();
    }
    const url = new URL(request.url);
    const key = googleFontKeyOfPath(url.pathname);
    const base = mediaBaseOf(env.NEXT_PUBLIC_SITE_MEDIA_URL);
    if (!key || url.search || !base) return routeNotFound();
    try {
        const res = await deps.fetch(`${base}/${key}`, { redirect: "manual" });
        const type = res.headers.get("content-type")?.split(";")[0].trim();
        if (!res.ok || !res.body || type !== "font/woff2") {
            await res.body?.cancel();
            return routeNotFound();
        }
        return new Response(request.method === "HEAD" ? null : res.body, {
            headers: {
                "content-type": "font/woff2",
                "cache-control": IMMUTABLE,
                "x-content-type-options": "nosniff",
            },
        });
    } catch {
        return routeNotFound();
    }
}

/** Wraps the Worker's handler: the font route first, everything else on. */
export function withSiteFonts<E extends SiteFontsEnv, C>(
    next: (request: Request, env: E, ctx: C) => Promise<Response>,
    deps: SiteFontsDeps,
): (request: Request, env: E, ctx: C) => Promise<Response> {
    return (request, env, ctx) =>
        new URL(request.url).pathname.startsWith(FONT_ROUTE)
            ? handleSiteFont(request, env, deps)
            : next(request, env, ctx);
}

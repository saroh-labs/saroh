import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { lookOf, StopWaitingPage } from "@saroh/site-blocks";

import { TokenPageFailed, tokenPageMetadata } from "@/components/token-page";
import { dontCachePage } from "@/lib/page-cache/site-rules";
import { getSiteForPage } from "@/lib/publication";
import { getStockWatch } from "@/lib/stock-watch";

import { stopWaiting } from "../../actions";

/**
 * "Stop waiting" for a product to be back (DEC-174, automatic notices U24,
 * #1155): `/shop/stop-waiting/<token>` on the business's site, offered on
 * the product page right after "Tell me when it's back". It says what the
 * visitor is waiting for and offers "Stop waiting", a button: opening the
 * page stops nothing, since mail scanners open links (U23). Told or
 * stopped already, it says so. A token that isn't this business's, or
 * isn't one at all, is the site's own 404.
 *
 * One visitor's watch, and the token is the way to stop it: never kept by
 * the page cache (`dontCachePage`, and `/shop/stop-waiting` is a private
 * path, so the Worker passes by it and crawlers are kept out), never
 * indexed, and no referrer leaves with it. Drawn in the site's own palette
 * and look, from `--site-*` only (`StopWaitingPage`).
 *
 * A product slugged `stop-waiting` keeps its page: this folder has no page
 * of its own, so `/shop/stop-waiting` is still `[productSlug]`.
 */

export function generateMetadata({
    params,
}: {
    params: Promise<{ domain: string }>;
}): Promise<Metadata> {
    return tokenPageMetadata(params, "Stop waiting");
}

export default async function StopWaitingRoute({
    params,
}: {
    params: Promise<{ domain: string; token: string }>;
}) {
    const { domain, token } = await params;
    // About one visitor's watch, and it changes when they press.
    dontCachePage("a back-in-stock watch");
    const resolved = await getSiteForPage(domain);
    if (!resolved?.siteId) notFound();
    const look = lookOf(resolved.snapshot.site.look);

    const lookup = await getStockWatch(resolved.siteId, token);
    if (!lookup.ok && lookup.reason === "missing") notFound();
    if (!lookup.ok) {
        return (
            <TokenPageFailed
                look={look}
                eyebrow="Back in stock"
                title="We couldn't open this"
                retryHref={`/shop/stop-waiting/${encodeURIComponent(token)}`}
                business={resolved.snapshot.site.name}
            />
        );
    }
    return (
        <StopWaitingPage
            view={lookup.view}
            token={token}
            stop={stopWaiting}
            look={look}
        />
    );
}

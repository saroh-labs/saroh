import type { WatchView } from "@saroh/site-blocks";
import { isWatchView } from "@saroh/site-blocks";

import { readSiteToken } from "./token-read";

export type StockWatchLookup =
    | { ok: true; view: WatchView }
    | { ok: false; reason: "missing" | "unavailable" };

/**
 * A "Stop waiting" link (DEC-174, automatic notices U24, #1155), read for
 * the site it is opened on:
 *
 *   GET /public/sites/:siteId/stock-watch/:token
 *
 * Never cached: the watch is told or stopped at any moment. The call
 * carries the signed relay (ADR-011) so the API's per-visitor limit counts
 * the visitor, not this server; with no secret to sign with it goes
 * unsigned. A 404 is a token that isn't this business's, or isn't one at
 * all; anything else going wrong is "unavailable", which the page says in
 * words.
 */
export async function getStockWatch(
    siteId: string,
    token: string,
): Promise<StockWatchLookup> {
    const read = await readSiteToken(siteId, "stock-watch", token, isWatchView);
    return read.ok ? { ok: true, view: read.value } : read;
}

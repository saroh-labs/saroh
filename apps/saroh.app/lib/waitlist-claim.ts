import type { WaitlistClaim } from "@saroh/site-blocks";
import { isWaitlistClaim } from "@saroh/site-blocks";

import { readSiteToken } from "./token-read";

export type WaitlistClaimLookup =
    | { ok: true; claim: WaitlistClaim }
    | { ok: false; reason: "missing" | "unavailable" };

/**
 * A waitlist offer's claim link (automatic notices U18, #1149), read for
 * the site it is opened on:
 *
 *   GET /public/sites/:siteId/waitlist-claim/:token
 *
 * Never cached: the offer ends, is booked or is taken by the minute. The
 * call carries the signed relay (ADR-011) so the API's per-visitor limit
 * counts the visitor, not this server; with no secret to sign with it goes
 * unsigned. A 404 is a link that isn't this business's, or isn't one at
 * all; anything else going wrong is "unavailable", which the page says in
 * words.
 */
export async function getWaitlistClaim(
    siteId: string,
    token: string,
): Promise<WaitlistClaimLookup> {
    const read = await readSiteToken(
        siteId,
        "waitlist-claim",
        token,
        isWaitlistClaim,
    );
    return read.ok ? { ok: true, claim: read.value } : read;
}

import { serverApiUrl, serverReadSignal } from "./api-url";
import { withRelay } from "./relay-headers";

export type TokenRead<T> =
    { ok: true; value: T } | { ok: false; reason: "missing" | "unavailable" };

/**
 * One customer's secret link, read for the site it is opened on:
 * `GET /public/sites/:siteId/<kind>/:token` (a waitlist claim, a "Stop
 * waiting" link, a reminder's booking link). Never cached: what it opens
 * changes by the minute. The call carries the signed relay (ADR-011) so the
 * API's per-visitor limit counts the visitor, not this server; with no
 * secret to sign with it goes unsigned. A 404 is a token that isn't this
 * business's, or isn't one at all; anything else going wrong is
 * "unavailable", which the page says in words. The answer is narrowed by
 * `is`, never cast (#264).
 */
export async function readSiteToken<T>(
    siteId: string,
    kind: string,
    token: string,
    is: (body: unknown) => body is T,
): Promise<TokenRead<T>> {
    try {
        const sent = await withRelay({ accept: "application/json" });
        const res = await fetch(
            `${serverApiUrl()}/public/sites/${encodeURIComponent(siteId)}/${kind}/${encodeURIComponent(token)}`,
            { cache: "no-store", headers: sent, signal: serverReadSignal() },
        );
        if (res.status === 404) return { ok: false, reason: "missing" };
        if (!res.ok) return { ok: false, reason: "unavailable" };
        const body: unknown = await res.json().catch(() => null);
        return is(body)
            ? { ok: true, value: body }
            : { ok: false, reason: "unavailable" };
    } catch {
        return { ok: false, reason: "unavailable" };
    }
}

import type { BatchJoinBody } from "@saroh/site-blocks";

/**
 * A join's body, from what the browser sent: an allow-list, since a server
 * action's arguments come from the browser. The API checks it all again.
 */
export function batchJoinBody(request: unknown): BatchJoinBody | null {
    if (!request || typeof request !== "object") return null;
    const r = request as Record<string, unknown>;
    const days = Array.isArray(r.days) ? r.days : null;
    if (
        !days ||
        days.length === 0 ||
        days.length > 7 ||
        !days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    ) {
        return null;
    }
    if (
        typeof r.startsOn !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(r.startsOn)
    ) {
        return null;
    }
    if (r.pay !== "MEMBERSHIP" && r.pay !== "PACK") return null;
    if (
        typeof r.creditId !== "string" ||
        !/^[A-Za-z0-9_-]{1,64}$/.test(r.creditId)
    ) {
        return null;
    }
    return {
        days: days as number[],
        startsOn: r.startsOn,
        pay: r.pay,
        creditId: r.creditId,
    };
}

import { timeWords } from "../lib/clock";
import type { AccountPlan, AccountVisits } from "./model";
import { bookingWhen } from "./model";

function dayIn(at: Date, timeZone: string): string {
    try {
        return at.toLocaleDateString("en-CA", { timeZone });
    } catch {
        return at.toISOString().slice(0, 10);
    }
}

/** "today, 6:24 am", or "Sat 20 Dec, 9:02 am" on another day. */
export function visitWhen(iso: string, timeZone: string, now: string): string {
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return "";
    return dayIn(at, timeZone) === dayIn(new Date(now), timeZone)
        ? `today, ${timeWords(at, timeZone)}`
        : bookingWhen(iso, timeZone);
}

/**
 * The Visits card's words (board FD-VG9-4): "9 in the last 30 days" and
 * "Last: today, 6:24 am · Sat 20 Dec, 9:02 am" (the two newest). Null when
 * there is no visit in the 3 months, so Home leaves the card out.
 */
export function visitsWords(
    visits: AccountVisits,
    now: string,
): { count: string; last: string } | null {
    if (visits.visits.length === 0) return null;
    const last = visits.visits
        .slice(0, 2)
        .map((iso) => visitWhen(iso, visits.timezone, now))
        .join(" · ");
    return {
        count: `${visits.last30} in the last 30 days`,
        last: `Last: ${last}`,
    };
}

/** "18 days left" until the plan renews or ends; null when unknown or paused. */
export function daysLeftWords(plan: AccountPlan, now: string): string | null {
    if (plan.status === "PAUSED") return null;
    const until = plan.endsAt ?? plan.renewsAt;
    if (!until) return null;
    const days = Math.ceil(
        (new Date(until).getTime() - new Date(now).getTime()) / 86_400_000,
    );
    if (!Number.isFinite(days) || days < 0) return null;
    return days === 1 ? "1 day left" : `${days} days left`;
}

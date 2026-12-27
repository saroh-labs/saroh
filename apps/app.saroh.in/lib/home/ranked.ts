import { formatMoney } from "@/lib/format/money";
import { count } from "@/lib/format/plural";

import { chequesWaiting, totalWithCheques } from "./cheques";
import type {
    HomeChequesWaiting,
    HomeMoneyWeek,
    HomeNeedKind,
    HomeRankedNeed,
    HomeUnavailable,
    HomeWeek,
} from "./service";

/**
 * Needs you ranked across kinds (DEC-310), in sections: the API ranks the
 * rows (late money first, then people waiting) and says when each is for;
 * the client splits them into Today, This week and Later, folds the advice
 * under "Show N more · not urgent", and offers one chip per kind. Pure.
 */

/** A chip's name: the kind, short. */
export const KIND_CHIP: Record<HomeNeedKind, string> = {
    ORDERS: "Orders",
    BILLS: "Bills",
    REQUESTS: "Requests",
    AWAITING_PAYMENT: "Bookings",
    ENQUIRIES: "Enquiries",
    PAYMENTS: "Payments",
    REVIEWS: "Reviews",
    STOCK: "Stock",
    SETUP: "Setup",
};

/** The tag before a row: what kind of thing it is. */
export const KIND_ROW: Record<HomeNeedKind, string> = {
    ORDERS: "Order",
    BILLS: "Money",
    REQUESTS: "Request",
    AWAITING_PAYMENT: "Booking",
    ENQUIRIES: "Enquiry",
    PAYMENTS: "Money",
    REVIEWS: "Review",
    STOCK: "Stock",
    SETUP: "Setup",
};

export interface KindChip {
    kind: HomeNeedKind | "ALL";
    label: string;
    count: number;
}

/** What was done or snoozed here since Home was read, by row id. */
export interface NeedMarks {
    done?: Readonly<Record<string, unknown>>;
    snoozed?: ReadonlySet<string>;
}

/** How many things the rows stand for, without the ones done here. */
const things = (
    rows: readonly HomeRankedNeed[],
    done: NeedMarks["done"] = {},
) => rows.reduce((n, r) => (r.id in done ? n : n + r.things), 0);

/** The kinds whose list the cheques line shows under. */
export const CHEQUE_KINDS: readonly string[] = ["ALL", "BILLS", "PAYMENTS"];

/** "All 10", then each kind present, in the order its first row comes. */
export function kindChips(
    rows: readonly HomeRankedNeed[],
    {
        cheques = null,
        done,
    }: { cheques?: HomeChequesWaiting | null } & NeedMarks = {},
): KindChip[] {
    const urgent = rows.filter((r) => !r.notUrgent);
    const kinds: HomeNeedKind[] = [];
    for (const r of urgent) if (!kinds.includes(r.kind)) kinds.push(r.kind);
    const counted = (kind: KindChip["kind"], these: HomeRankedNeed[]) =>
        totalWithCheques(
            things(these, done),
            CHEQUE_KINDS.includes(kind) ? cheques : null,
        );
    return [
        { kind: "ALL", label: "All", count: counted("ALL", urgent) },
        ...kinds.map((k) => ({
            kind: k,
            label: KIND_CHIP[k],
            count: counted(
                k,
                urgent.filter((r) => r.kind === k),
            ),
        })),
    ];
}

export interface RankedSection {
    when: "today" | "week" | "later";
    title: string;
    rows: HomeRankedNeed[];
    things: number;
}

const TITLES = { today: "Today", week: "This week", later: "Later" } as const;

/**
 * The sections, for the kind chosen: Today, This week, Later (empty ones
 * left out), and the not-urgent rows apart, to fold.
 */
export function rankedSections(
    rows: readonly HomeRankedNeed[],
    kind: HomeNeedKind | "ALL" = "ALL",
    done?: NeedMarks["done"],
): { sections: RankedSection[]; notUrgent: HomeRankedNeed[] } {
    const mine = kind === "ALL" ? rows : rows.filter((r) => r.kind === kind);
    const urgent = mine.filter((r) => !r.notUrgent);
    const sections = (["today", "week", "later"] as const)
        .map((when) => {
            const these = urgent.filter((r) => r.when === when);
            return {
                when,
                title: TITLES[when],
                rows: these,
                things: things(these, done),
            };
        })
        .filter((s) => s.rows.length > 0);
    return { sections, notUrgent: mine.filter((r) => r.notUrgent) };
}

/** Rows shown before the fold (four scenes: at most twelve, then "Show N more"). */
export const SHOWN_ROWS = 12;

/**
 * The sections cut to the first `cap` rows, in rank order; `hidden` is how
 * many urgent rows wait under the fold with the not-urgent ones. Section
 * counts stay whole: "Today · 67" is still 67.
 */
export function foldSections(
    sections: readonly RankedSection[],
    cap = SHOWN_ROWS,
): { shown: RankedSection[]; hidden: number } {
    let left = cap;
    let hidden = 0;
    const shown: RankedSection[] = [];
    for (const s of sections) {
        const rows = s.rows.slice(0, Math.max(left, 0));
        hidden += s.rows.length - rows.length;
        left -= rows.length;
        if (rows.length) shown.push({ ...s, rows });
    }
    return { shown, hidden };
}

/** "Show 3 more · not urgent", or "Show 9 more" when urgent rows wait too. */
export function foldLabel(n: number, urgentHidden = 0): string {
    return urgentHidden > 0
        ? `Show ${n + urgentHidden} more`
        : `Show ${n} more · not urgent`;
}

/**
 * The one count of what needs doing, and of it today's: without advice, or
 * what was done or snoozed here; the cheques line is one thing. The header,
 * Needs you and By kind all say this.
 */
export function rankedCounts(
    rows: readonly HomeRankedNeed[],
    {
        cheques = null,
        done,
        snoozed,
    }: { cheques?: HomeChequesWaiting | null } & NeedMarks = {},
) {
    const urgent = rows.filter((r) => !r.notUrgent && !snoozed?.has(r.id));
    return {
        total: totalWithCheques(things(urgent, done), cheques),
        today: things(
            urgent.filter((r) => r.when === "today"),
            done,
        ),
    };
}

/** The Call link for a row with a phone: `tel:` with no spaces. */
export function telHref(phone: string): string {
    return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/**
 * The line under the greeting (DEC-310): "You're ₹6,100 ahead of last
 * week. 10 things need you, 3 of them today." Each half only with its
 * figures: no money words without `money`, no count without the ranked
 * list; with a part that couldn't be read it never says nothing needs
 * them, and a count is a least. Null when neither is there.
 */
export function greetingSummary(
    home: {
        money?: HomeMoneyWeek | null;
        needsRanked?: readonly HomeRankedNeed[];
        week?: HomeWeek | null;
        unavailable?: readonly HomeUnavailable[];
    },
    marks: NeedMarks = {},
): string | null {
    const parts: string[] = [];
    const c = home.money?.currencies[0];
    if (c && (c.soFar.amountMinor > 0 || c.soFar.lastWeekMinor > 0)) {
        const d = c.soFar.amountMinor - c.soFar.lastWeekMinor;
        parts.push(
            d === 0
                ? "You're level with last week."
                : `You're ${formatMoney(Math.abs(d), c.currency)} ${d > 0 ? "ahead of" : "behind"} last week.`,
        );
    }
    if (home.needsRanked) {
        const partial = (home.unavailable?.length ?? 0) > 0;
        const { total, today } = rankedCounts(home.needsRanked, {
            cheques: chequesWaiting(home.week),
            ...marks,
        });
        if (total === 0) {
            parts.push(
                partial
                    ? "Nothing we could check needs you."
                    : "Nothing needs you right now.",
            );
        } else {
            const need = `${partial ? "At least " : ""}${count(total, "thing")} ${total === 1 ? "needs" : "need"} you`;
            parts.push(
                today === 0
                    ? `${need}.`
                    : today === total
                      ? `${need}, all of ${total === 1 ? "it" : "them"} today.`
                      : `${need}, ${today} of them today.`,
            );
        }
    }
    return parts.length > 0 ? parts.join(" ") : null;
}

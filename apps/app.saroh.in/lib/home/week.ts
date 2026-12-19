import { formatMoney } from "@/lib/format/money";
import { count } from "@/lib/format/plural";
import {
    ABOUT_SAME_PERCENT,
    countChangeLine,
    daysLabel,
    moneyChangeLine,
    moneyFell,
} from "@/lib/insights/compare-words";

import type {
    HomeGoing,
    HomeGoingMore,
    HomeGoingOwed,
    HomeMoneyTotal,
} from "./service";

/**
 * Home's "How it's going" (DEC-171, Home plan U6), in words, as the Home A
 * boards write them: "Sales · ₹48,250 · Up 12% on the 7 days before".
 * It replaced "This week", which set a week that had just started against
 * a whole one, so every Monday read "0 bookings · 19 fewer than last week".
 *
 * The API decides the figures and the change, the last 7 days against the
 * 7 before (`home-going.ts`), and sends each only to someone who may read
 * it; the words are U4's (`lib/insights/compare-words.ts`). Pure, so it is
 * tested without a page.
 */

/** How a card's line reads: good news, bad news, or neither. */
export type GoingTone = "up" | "bad" | "plain";

export interface GoingCard {
    key: string;
    label: string;
    value: string;
    sub: string;
    tone: GoingTone;
    href: string;
}

/**
 * "The last 7 days, 13 to 19 Oct, compared with the 7 days before": which
 * days the figures are, said once above them.
 */
export function goingIntro(going: Pick<HomeGoing, "from" | "to">): string {
    const days = daysLabel(going.from, going.to);
    return days
        ? `The last 7 days, ${days}, compared with the 7 days before`
        : "The last 7 days, compared with the 7 days before";
}

function moneyWords(totals: readonly HomeMoneyTotal[]): string {
    return totals
        .map((t) => formatMoney(t.amountMinor, t.currency))
        .join(" + ");
}

/** "16 bills · 10 overdue", "1 bill", or "All bills paid". */
export function owedLine(
    owed: Pick<HomeGoingOwed, "bills" | "overdue">,
): string {
    if (owed.bills === 0) return "All bills paid";
    const bills = count(owed.bills, "bill", "bills");
    return owed.overdue > 0 ? `${bills} · ${owed.overdue} overdue` : bills;
}

/** The owed card's figure: the money, or the bills without it, or "Nothing". */
function owedValue(owed: HomeGoingOwed): string {
    if (owed.bills === 0) return "Nothing";
    const totals = (owed.totals ?? []).filter((t) => t.amountMinor > 0);
    return totals.length > 0
        ? moneyWords(totals)
        : count(owed.bills, "bill", "bills");
}

/**
 * The cards in the boards' order: sales, bookings, orders, owed. Sales are
 * one card per currency that moved; a role without `payment:read` gets no
 * sales and an owed card in bills, never an amount (DEC-098).
 */
export function goingCards(
    going: (HomeGoing & HomeGoingMore) | null,
    failed: readonly string[] = [],
): GoingCard[] {
    if (!going) return [];
    const cards: GoingCard[] = [];
    for (const s of going.sales ?? []) {
        // A currency that moved only in the 7 days before still says so.
        const m = {
            nowMinor: s.amountMinor,
            beforeMinor: s.beforeMinor,
            currency: s.currency,
            change: s.change,
        };
        const fell = moneyFell(m);
        const rose =
            s.amountMinor > 0 &&
            s.beforeMinor > 0 &&
            s.change.kind === "UP" &&
            s.change.percent > ABOUT_SAME_PERCENT;
        cards.push({
            key: `sales:${s.currency}`,
            label: "Sales",
            value:
                s.amountMinor > 0
                    ? formatMoney(s.amountMinor, s.currency)
                    : "Nothing",
            sub: moneyChangeLine(m),
            tone: fell ? "bad" : rose ? "up" : "plain",
            href: s.href,
        });
    }
    if (going.bookings) {
        const { count: n, before } = going.bookings;
        cards.push({
            key: "bookings",
            label: "Bookings",
            value: n > 0 ? String(n) : "None",
            sub: countChangeLine(n, before),
            tone: before > 0 && n > before ? "up" : "plain",
            href: going.bookings.href,
        });
    }
    if (going.orders) {
        const { count: n, before } = going.orders;
        cards.push({
            key: "orders",
            label: "Orders",
            value: n > 0 ? String(n) : "None",
            sub: countChangeLine(n, before),
            tone: before > 0 && n > before ? "up" : "plain",
            href: going.orders.href,
        });
    }
    if (going.owed) {
        const { owed } = going;
        cards.push({
            key: "owed",
            label: "Owed to you",
            value: owedValue(owed),
            sub: owedLine(owed),
            tone: owed.overdue > 0 ? "bad" : "plain",
            href: owed.href,
        });
    }
    return [...cards, ...goingMoreCards(going, failed)];
}

/** The `unavailable` labels the API gives each DEC-306 figure (`home-cards.ts`). */
const FAILED = {
    fourWeeks: "The last 4 weeks",
    bookingsWeek: "Bookings this week",
    cameBack: "Customers who came back",
} as const;

/** A DEC-306 figure whose read failed: said, never zero. */
function notAvailable(key: string, label: string, href: string): GoingCard {
    return {
        key,
        label,
        value: "Not available",
        sub: "Couldn't load this one",
        tone: "plain",
        href,
    };
}

/**
 * How it's going's DEC-306 additions, after DEC-171's cards: the last 4
 * weeks against the 4 before (money, so `payment:read` only), bookings
 * this calendar week against last week's same days and the share booked
 * online, and customers who came back. Each only when the API sent it; one
 * whose read failed is left out by the API and named in `unavailable`
 * (`failed`, its labels), and says so here, never zero.
 */
export function goingMoreCards(
    going: HomeGoingMore,
    failed: readonly string[] = [],
): GoingCard[] {
    const cards: GoingCard[] = [];
    const { fourWeeks, bookingsWeek, cameBack } = going;
    if (!fourWeeks && failed.includes(FAILED.fourWeeks)) {
        cards.push(notAvailable("fourWeeks", "4 weeks in", MONTH_HREF));
    }
    for (const s of fourWeeks?.sales ?? []) {
        const m = {
            nowMinor: s.amountMinor,
            beforeMinor: s.beforeMinor,
            currency: s.currency,
            change: s.change,
            period: "4w" as const,
        };
        const d = s.amountMinor - s.beforeMinor;
        const moved = s.beforeMinor > 0 && s.amountMinor > 0 && d !== 0;
        const pct =
            s.change.kind === "UP" || s.change.kind === "DOWN"
                ? ` (${s.change.percent}%)`
                : "";
        cards.push({
            key: `fourWeeks:${s.currency}`,
            label: "4 weeks in",
            value:
                s.amountMinor > 0
                    ? formatMoney(s.amountMinor, s.currency)
                    : "Nothing",
            sub: moved
                ? `${d > 0 ? "Up" : "Down"} ${formatMoney(Math.abs(d), s.currency)}${pct} on the 4 weeks before`
                : moneyChangeLine(m),
            tone: moneyFell(m) ? "bad" : moved && d > 0 ? "up" : "plain",
            href: s.href,
        });
    }
    if (!bookingsWeek && failed.includes(FAILED.bookingsWeek)) {
        cards.push(
            notAvailable("bookingsWeek", "Bookings this week", "/bookings"),
        );
    } else if (bookingsWeek) {
        const { count: n, lastWeek, online } = bookingsWeek;
        const d = n - lastWeek;
        cards.push({
            key: "bookingsWeek",
            label: "Bookings this week",
            value: n > 0 ? String(n) : "None",
            sub:
                lastWeek === 0
                    ? "None by now last week"
                    : d === 0
                      ? "Same as by now last week"
                      : `${d > 0 ? "Up" : "Down"} ${Math.abs(d)} on last week`,
            tone: lastWeek > 0 && d > 0 ? "up" : "plain",
            href: bookingsWeek.href,
        });
        if (n > 0) {
            cards.push({
                key: "bookedOnline",
                label: "Booked online",
                value: `${Math.round((online / n) * 100)}%`,
                sub: `${online} of ${count(n, "booking")}, ${bookingsWeek.onlineLastWeek} by now last week`,
                tone: "plain",
                href: bookingsWeek.href,
            });
        }
    }
    if (!cameBack && failed.includes(FAILED.cameBack)) {
        cards.push(notAvailable("cameBack", "Came back", MONTH_HREF));
    } else if (cameBack && cameBack.total > 0) {
        const now = Math.round((cameBack.cameBack / cameBack.total) * 100);
        const was =
            cameBack.before.total > 0
                ? Math.round(
                      (cameBack.before.cameBack / cameBack.before.total) * 100,
                  )
                : null;
        cards.push({
            key: "cameBack",
            label: "Came back",
            value: `${cameBack.cameBack} of ${cameBack.total}`,
            sub:
                was === null
                    ? `${now}% in the last 4 weeks`
                    : was === now
                      ? `${now}%, same as before`
                      : `${now}%, ${now > was ? "up" : "down"} from ${was}% before`,
            tone: was !== null && now > was ? "up" : "plain",
            href: MONTH_HREF,
        });
    }
    return cards;
}

/**
 * Whether Home draws How it's going: never for a business with nothing
 * sold, booked or paid yet (it has "Finish setup" instead), nor when there
 * is no card to show.
 */
export function showsGoing(going: HomeGoing | null, fresh: boolean): boolean {
    return !fresh && goingCards(going).length > 0;
}

/** Where "See how the month went" goes: Insights on its 4 weeks (A10). */
export const MONTH_HREF = "/analytics?period=4w";

/**
 * The phone's line for How it's going's DEC-306 figures: "₹1,92,400 in 4
 * weeks, up 12% · 46 bookings this week · 64 of 92 came back". Only what
 * was sent and read; null when none of it was.
 */
export function goingMoreLine(going: HomeGoingMore): string | null {
    const parts: string[] = [];
    const s = going.fourWeeks?.sales[0];
    if (s && s.amountMinor > 0) {
        const pct =
            s.beforeMinor > 0 &&
            (s.change.kind === "UP" || s.change.kind === "DOWN")
                ? `, ${s.change.kind === "UP" ? "up" : "down"} ${s.change.percent}%`
                : "";
        parts.push(
            `${formatMoney(s.amountMinor, s.currency)} in 4 weeks${pct}`,
        );
    }
    if (going.bookingsWeek) {
        parts.push(`${count(going.bookingsWeek.count, "booking")} this week`);
    }
    if (going.cameBack && going.cameBack.total > 0) {
        parts.push(
            `${going.cameBack.cameBack} of ${going.cameBack.total} came back`,
        );
    }
    return parts.length > 0 ? parts.join(" · ") : null;
}

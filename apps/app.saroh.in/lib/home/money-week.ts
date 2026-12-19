import { formatWeekday } from "@/lib/format/datetime";
import { formatMoney } from "@/lib/format/money";
import { count } from "@/lib/format/plural";

import type {
    HomeGoingOwed,
    HomeMoneyWeek,
    HomeMoneyWeekCurrency,
    HomeWeekChange,
} from "./service";

/**
 * Money in this week, How you were paid and Owed to you (DEC-306), in
 * words. The API decides every figure and sends `money` only with
 * `payment:read`; this says them. Money is what Saroh records, never a
 * payout. Pure, so it is tested without a page.
 */

/** Running totals of daily amounts; a day still to come stays null. */
export function cumulate(days: readonly (number | null)[]): (number | null)[] {
    let sum = 0;
    return days.map((d) => (d === null ? null : (sum += d)));
}

/** The currency shown: the one chosen, else the first the API sent (the business's main). */
export function moneyCurrency(
    money: HomeMoneyWeek,
    chosen: string | null,
): HomeMoneyWeekCurrency | null {
    return (
        money.currencies.find((c) => c.currency === chosen) ??
        money.currencies.at(0) ??
        null
    );
}

/** "Up ₹6,100 (14%)", "Down ₹900 (8%)", "Same as" — money against money. */
function changeWords(
    now: number,
    before: number,
    currency: string,
    change: HomeWeekChange,
): { words: string; dir: "up" | "down" | "same" | "thin" | "none" } {
    if (before <= 0) return { words: "Nothing came in", dir: "none" };
    if (change.kind === "THIN")
        return { words: "Too little came in", dir: "thin" };
    const d = now - before;
    if (d === 0 || change.kind === "LEVEL")
        return { words: "Same as", dir: "same" };
    const pct = change.percent > 0 ? ` (${change.percent}%)` : "";
    return d > 0
        ? { words: `Up ${formatMoney(d, currency)}${pct}`, dir: "up" }
        : { words: `Down ${formatMoney(-d, currency)}${pct}`, dir: "down" };
}

/** Whether this week's line is ahead of (or level with) last week's on every day so far. */
export function aheadEveryDay(c: HomeMoneyWeekCurrency): boolean | null {
    const now = cumulate(c.days);
    const last = cumulate(c.lastWeekDays);
    const past = now.flatMap((v, i) => (v === null ? [] : [[v, last[i] ?? 0]]));
    if (past.length < 2) return null;
    if (past.every(([a, b]) => a >= b)) return true;
    if (past.every(([a, b]) => a < b)) return false;
    return null;
}

/** "Up ₹6,100 (14%) on last week, and ahead on every day so far." */
export function weekLine(c: HomeMoneyWeekCurrency): string {
    const { amountMinor, lastWeekMinor, change } = c.soFar;
    if (lastWeekMinor <= 0) {
        return amountMinor > 0
            ? "Nothing came in by this time last week."
            : "Nothing yet this week, nor by this time last week.";
    }
    const w = changeWords(amountMinor, lastWeekMinor, c.currency, change);
    if (w.dir === "thin") return "Too little came in last week to compare.";
    if (w.dir === "same") return "The same as by this time last week.";
    const ahead = aheadEveryDay(c);
    const tail =
        w.dir === "up" && ahead === true
            ? ", and ahead on every day so far"
            : w.dir === "down" && ahead === false
              ? ", and behind on every day so far"
              : "";
    return `${w.words} on last week${tail}.`;
}

/** "+₹1,200 on last Friday", "−₹300 on last Friday", "Same as last Friday". */
export function todayLine(
    c: HomeMoneyWeekCurrency,
    today: string,
    style: "long" | "short" = "long",
): string {
    const day = formatWeekday(`${today}T12:00:00Z`, "UTC", style);
    const d = c.today.amountMinor - c.today.lastWeekMinor;
    if (c.today.lastWeekMinor <= 0 && c.today.amountMinor <= 0) {
        return `Nothing yet, nor by now last ${day}`;
    }
    if (d === 0) return `Same as last ${day}`;
    return `${d > 0 ? "+" : "−"}${formatMoney(Math.abs(d), c.currency)} on last ${day}`;
}

/** The usual bill and its line: "Up ₹90 on the 4 weeks before". */
export function usualBill(c: HomeMoneyWeekCurrency): {
    value: string;
    sub: string;
} {
    const { amountMinor, beforeMinor } = c.usualBill;
    if (amountMinor === null) {
        return { value: "None yet", sub: "Nothing paid in the last 4 weeks" };
    }
    const value = formatMoney(amountMinor, c.currency);
    if (beforeMinor === null) {
        return { value, sub: "Nothing paid in the 4 weeks before" };
    }
    const d = amountMinor - beforeMinor;
    if (d === 0) return { value, sub: "Same as the 4 weeks before" };
    return {
        value,
        sub: `${d > 0 ? "Up" : "Down"} ${formatMoney(Math.abs(d), c.currency)} on the 4 weeks before`,
    };
}

/** Payments this week: "33", "19 in person, 14 online". */
export function paymentsLine(c: HomeMoneyWeekCurrency): {
    value: string;
    sub: string;
} {
    const n = c.online.payments + c.atPlace.payments;
    return {
        value: String(n),
        sub:
            n === 0
                ? "None yet this week"
                : `${c.atPlace.payments} in person, ${c.online.payments} online`,
    };
}

/** How you were paid this week, as rows. */
export function paidRows(c: HomeMoneyWeekCurrency) {
    const total = c.online.amountMinor + c.atPlace.amountMinor;
    const payments = c.online.payments + c.atPlace.payments;
    return {
        total: formatMoney(total, c.currency),
        totalMinor: total,
        line: `${count(payments, "payment")} recorded in Saroh`,
        rows: [
            {
                key: "online",
                label: "Online",
                sub: `${count(c.online.payments, "payment")} on your website or by payment link`,
                amount: formatMoney(c.online.amountMinor, c.currency),
                share: total > 0 ? (c.online.amountMinor / total) * 100 : 0,
            },
            {
                key: "atPlace",
                label: "In person",
                sub: `${count(c.atPlace.payments, "payment")} recorded by hand`,
                amount: formatMoney(c.atPlace.amountMinor, c.currency),
                share: total > 0 ? (c.atPlace.amountMinor / total) * 100 : 0,
            },
        ],
        /** The phone's one line: "₹27,300 online, ₹20,900 in person". */
        phone: `${formatMoney(c.online.amountMinor, c.currency)} online, ${formatMoney(c.atPlace.amountMinor, c.currency)} in person`,
    };
}

export interface ChartLine {
    /** SVG points, "x,y x,y". */
    now: string;
    last: string;
    /** Today's point, for the mark. */
    today: { x: number; y: number } | null;
    /** The text alternative. */
    label: string;
}

/** Days' labels under the chart. */
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * The cumulative lines on a `width` × `height` box: this week to today,
 * last week whole, both from the same zero.
 */
export function chartLines(
    c: HomeMoneyWeekCurrency,
    width = 300,
    height = 100,
): ChartLine {
    const now = cumulate(c.days);
    const last = cumulate(c.lastWeekDays) as number[];
    const max = Math.max(1, ...last, ...now.map((v) => v ?? 0));
    const x = (i: number) => Math.round((i / 6) * width * 10) / 10;
    const y = (v: number) =>
        Math.round((height - (v / max) * (height - 4) - 2) * 10) / 10;
    const pts = now.flatMap((v, i) => (v === null ? [] : [[x(i), y(v)]]));
    const at = pts.at(-1);
    const lastTotal = last.at(-1) ?? 0;
    const sofar = now.filter((v) => v !== null).at(-1) ?? 0;
    const sameDay = last[Math.max(0, pts.length - 1)] ?? 0;
    return {
        now: pts.map((p) => p.join(",")).join(" "),
        last: last.map((v, i) => `${x(i)},${y(v)}`).join(" "),
        today: at ? { x: at[0], y: at[1] } : null,
        label: `This week ${formatMoney(sofar, c.currency)} so far, against ${formatMoney(sameDay, c.currency)} by the same day last week, and ${formatMoney(lastTotal, c.currency)} in all last week.`,
    };
}

/** Whether this week has nothing at all yet to say: the first-day card. */
export function moneyEmpty(money: HomeMoneyWeek): boolean {
    return money.currencies.length === 0;
}

// — Owed to you ——————————————————————————————————————————————————————

export interface OwedAgeRow {
    key: "notDue" | "late1to30" | "lateOver30";
    label: string;
    value: string;
    share: number;
    href: string;
    count: number;
}

const AGE_LABEL: Record<OwedAgeRow["key"], string> = {
    notDue: "Not due",
    late1to30: "1 to 30 days late",
    lateOver30: "Over 30 days late",
};

/**
 * Owed to you (DEC-306): the total, the bills and the three ages, each a
 * bar of its share. Without `payment:read` the API sends no amounts, and
 * the card says bills only.
 */
export function owedCard(owed: HomeGoingOwed) {
    const currency =
        owed.totals?.find((t) => t.amountMinor > 0)?.currency ?? null;
    const amountOf = (totals: HomeGoingOwed["totals"]) =>
        currency
            ? (totals?.find((t) => t.currency === currency)?.amountMinor ?? 0)
            : null;
    const keys = ["notDue", "late1to30", "lateOver30"] as const;
    const measure = keys.map(
        (k) => amountOf(owed.byAge[k].totals) ?? owed.byAge[k].count,
    );
    const sum = measure.reduce((a, b) => a + b, 0);
    const rows: OwedAgeRow[] = keys.map((k, i) => {
        const b = owed.byAge[k];
        const amount = amountOf(b.totals);
        return {
            key: k,
            label: AGE_LABEL[k],
            value:
                amount !== null && currency
                    ? formatMoney(amount, currency)
                    : count(b.count, "bill"),
            share: sum > 0 ? ((measure[i] ?? 0) / sum) * 100 : 0,
            href: b.href,
            count: b.count,
        };
    });
    const total = currency ? amountOf(owed.totals) : null;
    const over30 = amountOf(owed.byAge.lateOver30.totals);
    const bills = count(owed.bills, "bill");
    const late =
        over30 && currency && over30 > 0
            ? `${formatMoney(over30, currency)} over 30 days late`
            : owed.overdue > 0
              ? `${owed.overdue} overdue`
              : "none overdue";
    return {
        value:
            owed.bills === 0
                ? "Nothing"
                : total !== null && currency
                  ? formatMoney(total, currency)
                  : bills,
        sub: owed.bills === 0 ? "All bills paid" : `${bills} · ${late}`,
        rows,
        /** Other currencies owed, said under the card. */
        others: (owed.totals ?? [])
            .filter((t) => t.currency !== currency && t.amountMinor > 0)
            .map((t) => formatMoney(t.amountMinor, t.currency)),
    };
}

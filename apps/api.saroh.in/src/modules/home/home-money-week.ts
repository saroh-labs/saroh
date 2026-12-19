import type { prisma } from "@saroh/database";
import { DateTime } from "luxon";

import { toMinor } from "../../common/money";
import type { UsualOrderRow } from "../analytics/money";
import { moneyToday, usualOrder, withDaySoFar } from "../analytics/money";
import type { TakingsDayRow } from "../analytics/takings";
import {
    foldSoFar,
    INVOICES_ONLINE_PLACE,
    ONLINE_PLACE,
    todayIn,
} from "../analytics/takings";
import { takingsByDaySql, usualOrderSql } from "../analytics/takings.sql";
import type {
    HomeMoneyCount,
    HomeMoneyWeek,
    HomeMoneyWeekCurrency,
} from "./home-cards-model";
import { goingWindows } from "./home-going";
import { MONEY_ON_THE_CALENDAR, sinceHref } from "./home-last-day";
import { moneyTodayWindows } from "./home-money-today";
import { compareTakings, WEEK_PATHS, weekWindows } from "./home-week";

/**
 * Home's Money in this week card (DEC-306): this calendar week against
 * last week day by day, today so far against the same weekday last week,
 * the usual bill over 28 days against the 28 before, and this week's
 * payments online and at the place.
 *
 * No money query of its own: Insights' takings read (`takings.sql.ts`,
 * the money-in rule, refunds and credit notes taken off the sale they gave
 * back on) and its folds (`money.ts`, `takings.ts`), so Home and Insights
 * never disagree. Every currency is its own figure, as This week's
 * takings; none is added into another. Weeks start Monday in the
 * business's zone (DEC-033).
 *
 * `payment:read`'s alone (DEC-098); `HomeService` asks only then, and only
 * on the business's Home.
 */

type Db = typeof prisma;

/** How many days the usual bill is read over, and the window before. */
export const USUAL_BILL_DAYS = 28;

/** The dates the card is folded over, all in the business's zone. */
export interface MoneyWeekDates {
    /** This week's Monday. */
    startDate: string;
    /** Today. */
    today: string;
    zone: string;
}

/** What the read brings back, before it is folded. */
export interface MoneyWeekRows {
    /** By day from last week's Monday to now, invoices split by pay link. */
    rows: readonly TakingsDayRow[];
    /** The same weekday last week, read to the same time of day as now. */
    lastWeekToday: readonly TakingsDayRow[];
    /** `usualOrderSql` over every payment. */
    usual: readonly UsualOrderRow[];
}

function plusDays(date: string, days: number): string {
    return (
        DateTime.fromISO(date, { zone: "utc" }).plus({ days }).toISODate() ?? ""
    );
}

/** Paid through the website or the pay link, not by hand. */
function isOnline(place: string): boolean {
    return place === ONLINE_PLACE || place === INVOICES_ONLINE_PLACE;
}

/** One currency's card. */
export function foldMoneyWeekCurrency(
    read: MoneyWeekRows,
    currency: string,
    dates: MoneyWeekDates,
): HomeMoneyWeekCurrency {
    const lastStart = plusDays(dates.startDate, -7);
    const lastWeekSameDay = plusDays(dates.today, -7);
    const mine = read.rows.filter((r) => r.currency === currency);
    const onDay = (day: string) =>
        mine
            .filter((r) => r.day === day)
            .reduce((n, r) => n + toMinor(r.amount), 0);
    const days: (number | null)[] = [];
    const lastWeekDays: number[] = [];
    for (let i = 0; i < 7; i += 1) {
        const day = plusDays(dates.startDate, i);
        days.push(day > dates.today ? null : onDay(day));
        lastWeekDays.push(onDay(plusDays(lastStart, i)));
    }

    const soFar = foldSoFar(
        withDaySoFar(read.rows, lastWeekSameDay, read.lastWeekToday),
        currency,
        dates.startDate,
        dates.today,
    );
    const today = moneyToday(
        read.rows,
        read.lastWeekToday,
        currency,
        dates.today,
    );
    const usual = usualOrder(read.usual, currency);

    const online: HomeMoneyCount = { amountMinor: 0, payments: 0 };
    const atPlace: HomeMoneyCount = { amountMinor: 0, payments: 0 };
    for (const row of mine) {
        if (row.day < dates.startDate || row.day > dates.today) continue;
        const into = isOnline(row.place) ? online : atPlace;
        into.amountMinor += toMinor(row.amount);
        into.payments += Number(row.payments);
    }

    return {
        currency,
        days,
        lastWeekDays,
        soFar: {
            amountMinor: soFar.takingsMinor,
            payments: soFar.payments,
            lastWeekMinor: soFar.sameDaysLastWeekMinor,
            lastWeekPayments: soFar.sameDaysLastWeekPayments,
            change: compareTakings(
                soFar.takingsMinor,
                soFar.sameDaysLastWeekMinor,
                soFar.sameDaysLastWeekPayments,
            ),
        },
        today: {
            amountMinor: today.amountMinor,
            payments: today.payments,
            lastWeekMinor: today.sameWeekdayLastWeekMinor,
            lastWeekPayments: today.sameWeekdayLastWeekPayments,
            change: today.change,
        },
        usualBill: {
            amountMinor: usual.amountMinor,
            beforeMinor: usual.beforeMinor,
            payments: usual.orders,
            paymentsBefore: usual.ordersBefore,
        },
        online,
        atPlace,
    };
}

/** Every currency that moved in any of the reads, each its own card. */
export function foldMoneyWeek(
    read: MoneyWeekRows,
    dates: MoneyWeekDates,
): HomeMoneyWeekCurrency[] {
    const currencies = new Set([
        ...read.rows.map((r) => r.currency),
        ...read.lastWeekToday.map((r) => r.currency),
        ...read.usual.map((r) => r.currency),
    ]);
    return [...currencies]
        .sort((a, b) => a.localeCompare(b))
        .map((currency) => foldMoneyWeekCurrency(read, currency, dates));
}

export async function readMoneyWeek(
    db: Db,
    organizationId: string,
    clock: { now: Date; zone: string },
    view: { calendar: boolean },
): Promise<HomeMoneyWeek> {
    const { now, zone } = clock;
    const week = weekWindows(now, zone);
    const day = moneyTodayWindows(now, zone);
    const usualW = goingWindows(now, zone, USUAL_BILL_DAYS);
    const [rows, lastWeekToday, usual] = await Promise.all([
        db.$queryRaw<TakingsDayRow[]>(
            takingsByDaySql(organizationId, zone, week.lastStart, now, {
                invoicesOnline: true,
            }),
        ),
        db.$queryRaw<TakingsDayRow[]>(
            takingsByDaySql(organizationId, zone, day.lastStart, day.lastSoFar),
        ),
        db.$queryRaw<UsualOrderRow[]>(
            usualOrderSql(organizationId, usualW.beforeFrom, usualW.from, now, {
                everyPayment: true,
            }),
        ),
    ]);
    const dates = {
        startDate: week.startDate,
        today: todayIn(now, zone),
        zone,
    };
    return {
        zone,
        startDate: week.startDate,
        lastStartDate: plusDays(week.startDate, -7),
        today: dates.today,
        usualFrom: usualW.fromDate,
        usualBeforeFrom: usualW.beforeFromDate,
        currencies: foldMoneyWeek({ rows, lastWeekToday, usual }, dates),
        href: view.calendar
            ? MONEY_ON_THE_CALENDAR
            : sinceHref(WEEK_PATHS.TAKINGS, week.start.toISOString()),
    };
}

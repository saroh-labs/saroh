import type { prisma } from "@saroh/database";
import { DateTime } from "luxon";

import type { CustomerRow } from "../analytics/sells";
import { bestCustomersSql } from "../analytics/sells.sql";
import type {
    HomeGoingBookingsWeek,
    HomeGoingCameBack,
    HomeGoingFourWeeks,
} from "./home-cards-model";
import { goingSales, goingWindows } from "./home-going";
import { MONEY_ON_THE_CALENDAR, sinceHref } from "./home-last-day";
import { readMoney, WEEK_PATHS } from "./home-week";

/**
 * How it's going's DEC-306 additions, each its own read so one failing is
 * named and the rest of How it's going still comes (`home-cards.ts`):
 *
 * - **The last 4 weeks** (`payment:read`): takings over the last 28 days
 *   against the 28 before, by the same rule and fold as the 7-day sales
 *   (`readMoney`, `goingSales`), the 28 before read only so far.
 * - **Bookings this week** (`booking:read`): this calendar week, Monday to
 *   today, against last week's same days, by when they start, confirmed
 *   only; and how many of each were booked by the customer on the site
 *   (`Booking.bookedOnline`, written once when it is made).
 * - **Came back** (Insights, `analytics:read`): Insights' own count
 *   (`bestCustomersSql`'s `total` and `cameBack`) over the 28 days and the
 *   28 before. Counts only: no names, no money.
 */

type Db = typeof prisma;

/** How many days the 4 weeks hold. */
export const FOUR_WEEKS_DAYS = 28;

export async function readFourWeeks(
    db: Db,
    organizationId: string,
    clock: { now: Date; zone: string },
    view: { calendar: boolean },
): Promise<HomeGoingFourWeeks> {
    const w = goingWindows(clock.now, clock.zone, FOUR_WEEKS_DAYS);
    const [last, before] = await Promise.all([
        readMoney(db, organizationId, w.from, clock.now),
        readMoney(db, organizationId, w.beforeFrom, w.beforeSoFar),
    ]);
    return {
        from: w.fromDate,
        to: w.toDate,
        beforeFrom: w.beforeFromDate,
        beforeTo: w.beforeToDate,
        sales: goingSales(
            last,
            before,
            view.calendar
                ? MONEY_ON_THE_CALENDAR
                : sinceHref(WEEK_PATHS.TAKINGS, w.from.toISOString()),
        ),
    };
}

/** Monday to the end of today, and last week's same days. */
export function bookingsWeekWindows(now: Date, zone: string) {
    const at = DateTime.fromJSDate(now, { zone });
    const monday = at.startOf("week");
    const tomorrow = at.startOf("day").plus({ days: 1 });
    return {
        from: monday.toJSDate(),
        to: tomorrow.toJSDate(),
        lastFrom: monday.minus({ weeks: 1 }).toJSDate(),
        lastTo: tomorrow.minus({ weeks: 1 }).toJSDate(),
        fromDate: monday.toISODate() ?? "",
        toDate: at.toISODate() ?? "",
    };
}

export async function readBookingsWeek(
    db: Db,
    organizationId: string,
    clock: { now: Date; zone: string },
): Promise<HomeGoingBookingsWeek> {
    const w = bookingsWeekWindows(clock.now, clock.zone);
    const count = (gte: Date, lt: Date, online?: true) =>
        db.booking.count({
            where: {
                organizationId,
                // Standing bookings, as How it's going's 7 days count them.
                status: "CONFIRMED",
                startAt: { gte, lt },
                ...(online ? { bookedOnline: true } : {}),
            },
        });
    const [thisWeek, lastWeek, online, onlineLastWeek] = await Promise.all([
        count(w.from, w.to),
        count(w.lastFrom, w.lastTo),
        count(w.from, w.to, true),
        count(w.lastFrom, w.lastTo, true),
    ]);
    return {
        from: w.fromDate,
        to: w.toDate,
        count: thisWeek,
        lastWeek,
        online,
        onlineLastWeek,
        href: WEEK_PATHS.BOOKINGS,
    };
}

/** Everyone who paid or came, and of them who had before. */
function cameOf(rows: readonly CustomerRow[]) {
    return {
        total: Number(rows[0]?.total ?? 0),
        cameBack: Number(rows[0]?.cameBack ?? 0),
    };
}

export async function readCameBack(
    db: Db,
    organizationId: string,
    clock: { now: Date; zone: string },
): Promise<HomeGoingCameBack> {
    const w = goingWindows(clock.now, clock.zone, FOUR_WEEKS_DAYS);
    // One row is enough: every row carries the window's counts.
    const read = (from: Date, to: Date) =>
        db.$queryRaw<CustomerRow[]>(
            bestCustomersSql(organizationId, null, from, to, {
                byMoney: false,
                limit: 1,
            }),
        );
    const [last, before] = await Promise.all([
        read(w.from, w.to),
        read(w.beforeFrom, w.from),
    ]);
    const now = cameOf(last);
    return {
        ...now,
        firstTime: Math.max(0, now.total - now.cameBack),
        before: cameOf(before),
    };
}

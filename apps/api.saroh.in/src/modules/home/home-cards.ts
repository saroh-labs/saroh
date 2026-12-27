import type { prisma } from "@saroh/database";

import { businessCurrency } from "../stores/currency";
import type {
    HomeGoingBookingsWeek,
    HomeGoingCameBack,
    HomeGoingFourWeeks,
    HomeMoneyWeek,
} from "./home-cards-model";
import {
    readBookingsWeek,
    readCameBack,
    readFourWeeks,
} from "./home-going-more";
import type { HomeInput, HomeUnavailable } from "./home-model";
import { holds } from "./home-model";
import { readMoneyWeek } from "./home-money-week";
import type { Guard } from "./home-today-first";
import type { WeekScope } from "./home-week";

/**
 * The reads DEC-310 adds to Home, each through the service's guard so one
 * failing is named in `unavailable` and the rest of Home still comes.
 * Access is unchanged (DEC-310): money only with `payment:read` and only on
 * the business's Home, bookings with `booking:read` (This week's scope),
 * came back with Insights' own `analytics:read`.
 */

export const CARD_SOURCES = {
    MONEY_WEEK: { moduleKey: "PAYMENTS", label: "Money in this week" },
    FOUR_WEEKS: { moduleKey: "HOME", label: "The last 4 weeks" },
    BOOKINGS_WEEK: { moduleKey: "APPOINTMENTS", label: "Bookings this week" },
    CAME_BACK: { moduleKey: "INSIGHTS", label: "Customers who came back" },
    PHONES: { moduleKey: "CRM", label: "Phone numbers" },
} as const satisfies Record<string, HomeUnavailable>;

/**
 * The money cards open on the first currency: the business's own, where it
 * took more than one. Asked only then; the rest keep their order.
 */
export async function leadWithOwnCurrency(
    db: typeof prisma,
    organizationId: string,
    lists: readonly ({ currency: string }[] | null | undefined)[],
): Promise<void> {
    const mixed = lists.filter((l) => !!l && l.length > 1);
    if (mixed.length === 0) return;
    const own = await businessCurrency(db, organizationId).catch(() => null);
    for (const list of mixed) {
        list?.sort(
            (a, b) => Number(b.currency === own) - Number(a.currency === own),
        );
    }
}

export type CardReads = [
    HomeMoneyWeek | null,
    HomeGoingFourWeeks | null,
    HomeGoingBookingsWeek | null,
    HomeGoingCameBack | null,
];

export function readHomeCards(
    db: typeof prisma,
    guard: Guard,
    ctx: {
        input: HomeInput;
        available: ReadonlySet<string>;
        now: Date;
        zone: string;
        week: WeekScope | null;
        /** A staff member's Home: no money card. */
        staff: boolean;
    },
): Promise<CardReads> {
    const { input, available, week } = ctx;
    const org = input.organizationId;
    const clock = { now: ctx.now, zone: ctx.zone };
    const skip = <T>(value: T): Promise<T> => Promise.resolve(value);
    const money = holds(input, "payment:read");
    const calendar = !holds(input, "invoice:read");
    return Promise.all([
        !ctx.staff && available.has("PAYMENTS") && money
            ? guard(
                  CARD_SOURCES.MONEY_WEEK,
                  () => readMoneyWeek(db, org, clock, { calendar }),
                  null,
              )
            : skip(null),
        // How it's going's sales gate (`readGoing`): takings, and money.
        week?.takings && money
            ? guard(
                  CARD_SOURCES.FOUR_WEEKS,
                  () => readFourWeeks(db, org, clock, { calendar }),
                  null,
              )
            : skip(null),
        week?.bookings
            ? guard(
                  CARD_SOURCES.BOOKINGS_WEEK,
                  () => readBookingsWeek(db, org, clock),
                  null,
              )
            : skip(null),
        available.has("INSIGHTS") && holds(input, "analytics:read")
            ? guard(
                  CARD_SOURCES.CAME_BACK,
                  () => readCameBack(db, org, clock),
                  null,
              )
            : skip(null),
    ]);
}

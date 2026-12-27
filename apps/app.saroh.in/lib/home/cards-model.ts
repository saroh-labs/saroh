import type { HomeNeed, HomeWeekChange } from "./need-model";
import type { HomeGoingSales, HomeNeedKind } from "./today-first-model";

/**
 * The shapes DEC-310 adds to Home (B + C): the Money in this week card, How
 * it's going's 4 weeks, bookings this week and customers who came back, and
 * Needs you ranked across kinds. Additions only: every field DEC-171 sends
 * stays as it is. `home-model.ts` re-exports them.
 *
 * They mirror the API's `home-cards-model.ts`; `service.ts` re-exports
 * them. Money follows DEC-098: `money` is sent only with `payment:read`, and on
 * the business's view; a ranked row carries an amount only with it too.
 */

/** Money and how many payments brought it. */
export interface HomeMoneyCount {
    amountMinor: number;
    payments: number;
}

/** This week's money in one currency (DEC-310). */
export interface HomeMoneyWeekCurrency {
    currency: string;
    /**
     * Monday to Sunday this week, what came in each day, net of refunds;
     * null for the days still to come. Daily amounts: the client adds them
     * up for the line.
     */
    days: (number | null)[];
    /** Monday to Sunday last week, each whole day. */
    lastWeekDays: number[];
    /**
     * This week so far against last week's same days, last week's same
     * weekday read only to the same time of day.
     */
    soFar: {
        amountMinor: number;
        payments: number;
        lastWeekMinor: number;
        lastWeekPayments: number;
        change: HomeWeekChange;
    };
    /** Today so far against the same weekday last week, to the same time. */
    today: {
        amountMinor: number;
        payments: number;
        lastWeekMinor: number;
        lastWeekPayments: number;
        change: HomeWeekChange;
    };
    /**
     * The usual bill: the middle payment (median, as Insights' usual
     * order), the last 28 days against the 28 before. Null amounts when
     * nothing was paid in a window.
     */
    usualBill: {
        amountMinor: number | null;
        beforeMinor: number | null;
        payments: number;
        paymentsBefore: number;
    };
    /**
     * This week so far, by where it was paid: `online` is the website's
     * checkout and bills paid through the pay link; `atPlace` is a
     * location's orders and bills paid any other way (cash, UPI, card,
     * transfer, cheque), recorded by hand.
     */
    online: HomeMoneyCount;
    atPlace: HomeMoneyCount;
}

/**
 * Money in this week (DEC-310): this calendar week against last week, day
 * by day, in the business's zone. Money is what Saroh records, never a
 * payout. Only with `payment:read`, on the business's Home.
 */
export interface HomeMoneyWeek {
    zone: string;
    /** This week's Monday, `2026-12-14`. */
    startDate: string;
    /** Last week's Monday. */
    lastStartDate: string;
    /** Today, `2026-12-19`. */
    today: string;
    /** The 28 days the usual bill is read over, and the 28 before. */
    usualFrom: string;
    usualBeforeFrom: string;
    /** One per currency that moved this week, last week or in the 56 days. */
    currencies: HomeMoneyWeekCurrency[];
    /** The invoices money came in on since Monday, or the Calendar's money. */
    href: string;
}

/** The last 4 weeks against the 4 before (DEC-310). */
export interface HomeGoingFourWeeks {
    /** The first and last day of the last 28 days, today included. */
    from: string;
    to: string;
    beforeFrom: string;
    beforeTo: string;
    /** One per currency, so far; only with `payment:read`. */
    sales: HomeGoingSales[];
}

/**
 * Bookings this calendar week against last week's same days (DEC-310):
 * Monday to today against last Monday to the same weekday, by when they
 * start, confirmed ones only. `online` is how many were booked by the
 * customer on the business's site (`Booking.bookedOnline`).
 */
export interface HomeGoingBookingsWeek {
    /** Monday, and today. */
    from: string;
    to: string;
    count: number;
    lastWeek: number;
    online: number;
    onlineLastWeek: number;
    href: string;
}

/**
 * Customers who came back (DEC-310), Insights' own count (`sells.sql.ts`):
 * everyone who paid or came in the last 28 days, and of them who had
 * before; the same for the 28 before. `analytics:read`'s, as Insights.
 */
export interface HomeGoingCameBack {
    total: number;
    cameBack: number;
    firstTime: number;
    before: { total: number; cameBack: number };
}

/** When a ranked row is for, in the business's days. */
export type HomeNeedWhen = "today" | "week" | "later";

/**
 * One row of Needs you ranked across kinds (DEC-310): the row
 * `needGroups` draws (same id, words and inline actions), with its group,
 * when it is for, and whether it is advice the client folds.
 */
export interface HomeRankedNeed extends HomeNeed {
    kind: HomeNeedKind;
    /**
     * `today`: late, waiting now, or due today; `week`: due by Sunday;
     * `later`: after that, or undated and not pressing.
     */
    when: HomeNeedWhen;
    /** Advice (a SUGGESTION): folded under "not urgent". */
    notUrgent: boolean;
    /** How many things it stands for: 1, or a "N more" row's N. */
    things: number;
    /** The customer's phone, for Call; only with `contact:read`. */
    phone?: string;
    /** Whether Snooze is offered (DEC-307): never on late money. */
    snoozable?: boolean;
}

/** One Home action finished today (DEC-307). */
export interface HomeDoneItem {
    id: string;
    /** The action: SEND_REMINDER, CONFIRM, OUTCOME, MOVE, … */
    action: string;
    needId: string;
    recordId: string;
    /** What the row said once done: "Reminder sent to Farah". */
    label: string;
    doneAt: string;
}

/** "N of M done today" (DEC-307): the viewer's own, on the business's day. */
export interface HomeDoneToday {
    count: number;
    /** Done today and the urgent rows still due today (`when` today). */
    total: number;
    items: HomeDoneItem[];
}

/** How it's going's DEC-310 additions, each absent when not read. */
export interface HomeGoingMore {
    fourWeeks?: HomeGoingFourWeeks;
    bookingsWeek?: HomeGoingBookingsWeek;
    cameBack?: HomeGoingCameBack;
}

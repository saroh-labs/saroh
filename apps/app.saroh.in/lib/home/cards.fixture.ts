/**
 * Home's DEC-310 cards in tests: one week of money, what is owed, and a
 * ranked Needs you. Test data only.
 */
import type {
    HomeGoingOwed,
    HomeMoneyWeek,
    HomeMoneyWeekCurrency,
    HomeRankedNeed,
} from "./service";

export const INR: HomeMoneyWeekCurrency = {
    currency: "INR",
    // Mon to Fri so far, Sat and Sun still to come.
    days: [800_000, 900_000, 1_000_000, 1_470_000, 650_000, null, null],
    lastWeekDays: [
        700_000, 800_000, 900_000, 1_100_000, 530_000, 900_000, 600_000,
    ],
    soFar: {
        amountMinor: 4_820_000,
        payments: 33,
        lastWeekMinor: 4_210_000,
        lastWeekPayments: 30,
        change: { kind: "UP", percent: 14 },
    },
    today: {
        amountMinor: 650_000,
        payments: 5,
        lastWeekMinor: 530_000,
        lastWeekPayments: 4,
        change: { kind: "UP", percent: 23 },
    },
    usualBill: {
        amountMinor: 148_000,
        beforeMinor: 139_000,
        payments: 120,
        paymentsBefore: 110,
    },
    online: { amountMinor: 2_730_000, payments: 14 },
    atPlace: { amountMinor: 2_090_000, payments: 19 },
};

export const OWED: HomeGoingOwed = {
    totals: [{ currency: "INR", amountMinor: 1_285_000 }],
    bills: 4,
    overdue: 3,
    byAge: {
        notDue: {
            count: 1,
            totals: [{ currency: "INR", amountMinor: 450_000 }],
            href: "/a",
        },
        late1to30: {
            count: 2,
            totals: [{ currency: "INR", amountMinor: 535_000 }],
            href: "/b",
        },
        lateOver30: {
            count: 1,
            totals: [{ currency: "INR", amountMinor: 300_000 }],
            href: "/c",
        },
    },
    href: "/billing/invoices?view=unpaid",
};

export function ranked(
    id: string,
    over: Partial<HomeRankedNeed> = {},
): HomeRankedNeed {
    return {
        id,
        code: "PAYMENTS_OVERDUE_INVOICES",
        severity: "OVERDUE",
        title: `Row ${id}`,
        sub: null,
        amountMinor: null,
        currency: null,
        amountIn: null,
        tag: null,
        tone: "bad",
        href: `/x/${id}`,
        kind: "BILLS",
        when: "today",
        notUrgent: false,
        things: 1,
        ...over,
    };
}

export const ROWS: HomeRankedNeed[] = [
    ranked("b1", { phone: "+44 20 7946 0000" }),
    ranked("e1", { kind: "ENQUIRIES", tone: "due" }),
    ranked("a1", { kind: "AWAITING_PAYMENT", when: "week" }),
    ranked("b2", { when: "week", things: 3 }),
    ranked("s1", { kind: "STOCK", when: "later", tone: "info" }),
    ranked("r1", { kind: "REVIEWS", notUrgent: true, severity: "SUGGESTION" }),
];

/** The week's read, Friday 18 Dec, in rupees. */
export const MONEY: HomeMoneyWeek = {
    zone: "Europe/London",
    startDate: "2026-12-14",
    lastStartDate: "2026-12-07",
    today: "2026-12-18",
    usualFrom: "2026-11-21",
    usualBeforeFrom: "2026-10-24",
    currencies: [INR],
    href: "/billing/invoices?since=2026-12-14",
};

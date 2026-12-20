/**
 * DEC-306's Home additions, pure: the Money in this week fold (days still
 * to come are null, refunds already netted by the read, online against at
 * the place, every currency its own), the windows at the week's edge in
 * the business's zone, and Needs you ranked across kinds with when each
 * row is for.
 */
import type { TakingsDayRow } from "../analytics/takings";
import { bookingsWeekWindows } from "./home-going-more";
import type { HomeAction } from "./home-model";
import { foldMoneyWeek } from "./home-money-week";
import { openOrderWhen, rankNeeds, whenOf } from "./home-ranked";

const row = (
    day: string,
    place: string,
    amount: string,
    payments = 1,
    currency = "INR",
): TakingsDayRow => ({
    day,
    place,
    currency,
    amount,
    orders: place.startsWith("invoices") ? 0 : payments,
    payments,
});

// Saturday 19 Dec 2026; the week began Monday 14 Dec.
const DATES = {
    startDate: "2026-12-14",
    today: "2026-12-19",
    zone: "Asia/Kolkata",
};

describe("Home money this week fold (DEC-306)", () => {
    it("is empty for a business that has taken nothing", () => {
        expect(
            foldMoneyWeek({ rows: [], lastWeekToday: [], usual: [] }, DATES),
        ).toEqual([]);
    });

    it("draws each day, leaves tomorrow null, and splits online from at the place", () => {
        const [inr] = foldMoneyWeek(
            {
                rows: [
                    row("2026-12-07", "location:s1", "500.00"),
                    row("2026-12-12", "online", "300.00"),
                    row("2026-12-13", "invoices", "200.00"),
                    row("2026-12-14", "location:s1", "1000.00", 2),
                    row("2026-12-16", "invoices:online", "400.00"),
                    row("2026-12-19", "invoices", "250.00"),
                    row("2026-12-19", "online", "150.00"),
                ],
                // Last Saturday, to this time of day only.
                lastWeekToday: [row("2026-12-12", "online", "100.00")],
                usual: [
                    {
                        window: "PERIOD",
                        currency: "INR",
                        amount: "400.00",
                        orders: 9,
                    },
                    {
                        window: "BEFORE",
                        currency: "INR",
                        amount: "350.00",
                        orders: 7,
                    },
                ],
            },
            DATES,
        );
        expect(inr.currency).toBe("INR");
        expect(inr.days).toEqual([100_000, 0, 40_000, 0, 0, 40_000, null]);
        expect(inr.lastWeekDays).toEqual([50_000, 0, 0, 0, 0, 30_000, 20_000]);
        // Last Saturday counts only to now: ₹500 + ₹100, not ₹800.
        expect(inr.soFar).toMatchObject({
            amountMinor: 180_000,
            payments: 5,
            lastWeekMinor: 60_000,
            lastWeekPayments: 2,
        });
        expect(inr.today).toMatchObject({
            amountMinor: 40_000,
            payments: 2,
            lastWeekMinor: 10_000,
        });
        expect(inr.usualBill).toEqual({
            amountMinor: 40_000,
            beforeMinor: 35_000,
            payments: 9,
            paymentsBefore: 7,
        });
        expect(inr.online).toEqual({ amountMinor: 55_000, payments: 2 });
        expect(inr.atPlace).toEqual({ amountMinor: 125_000, payments: 3 });
    });

    it("keeps every currency apart, none added into another", () => {
        const cards = foldMoneyWeek(
            {
                rows: [
                    row("2026-12-15", "online", "10.00", 1, "USD"),
                    row("2026-12-15", "online", "800.00"),
                ],
                lastWeekToday: [],
                usual: [],
            },
            DATES,
        );
        expect(cards.map((c) => c.currency)).toEqual(["INR", "USD"]);
        expect(cards[1].days[1]).toBe(1_000);
        expect(cards[0].days[1]).toBe(80_000);
        expect(cards[1].usualBill.amountMinor).toBeNull();
    });
});

describe("Home bookings this week windows (DEC-306)", () => {
    it("starts Monday at midnight in the business's zone, not in UTC", () => {
        // Monday 14 Dec 00:10 in Mumbai is still Sunday in UTC.
        const w = bookingsWeekWindows(
            new Date("2026-12-13T18:40:00.000Z"),
            "Asia/Kolkata",
        );
        expect(w.fromDate).toBe("2026-12-14");
        expect(w.toDate).toBe("2026-12-14");
        expect(w.from.toISOString()).toBe("2026-12-13T18:30:00.000Z");
        expect(w.to.toISOString()).toBe("2026-12-14T18:30:00.000Z");
        expect(w.lastFrom.toISOString()).toBe("2026-12-06T18:30:00.000Z");
        expect(w.lastTo.toISOString()).toBe("2026-12-07T18:30:00.000Z");
    });
});

describe("Home needs ranked across kinds (DEC-306)", () => {
    const ZONE = "Asia/Kolkata";
    // Saturday 19 Dec 2026, 10:00 in Mumbai.
    const NOW = new Date("2026-12-19T04:30:00.000Z");

    it("says when by the business's day: before today's end, by Sunday, after", () => {
        expect(whenOf("2026-12-01T00:00:00.000Z", "bad", NOW, ZONE)).toBe(
            "today",
        );
        // 23:30 on Saturday in Mumbai, already Sunday nowhere: today.
        expect(whenOf("2026-12-19T18:00:00.000Z", "due", NOW, ZONE)).toBe(
            "today",
        );
        // 00:30 Sunday in Mumbai, still Saturday in UTC: this week.
        expect(whenOf("2026-12-19T19:00:00.000Z", "due", NOW, ZONE)).toBe(
            "week",
        );
        expect(whenOf("2026-12-21T05:00:00.000Z", "due", NOW, ZONE)).toBe(
            "later",
        );
        expect(whenOf(null, "bad", NOW, ZONE)).toBe("today");
        expect(whenOf(null, "info", NOW, ZONE)).toBe("later");
    });

    it("an open order is today only when placed or due today; older by when it was placed", () => {
        // Placed this morning, Mumbai.
        expect(
            openOrderWhen("2026-12-19T02:00:00.000Z", undefined, NOW, ZONE),
        ).toBe("today");
        // Placed Wednesday, due today.
        expect(
            openOrderWhen("2026-12-16T05:00:00.000Z", "Due today", NOW, ZONE),
        ).toBe("today");
        // Placed Wednesday, late: this week's.
        expect(
            openOrderWhen("2026-12-16T05:00:00.000Z", "Late 3 days", NOW, ZONE),
        ).toBe("week");
        // Placed last week: later.
        expect(
            openOrderWhen("2026-12-10T05:00:00.000Z", "Late 9 days", NOW, ZONE),
        ).toBe("later");
    });

    const ev = (id: string, at: string | null, extra = {}) => ({
        id,
        title: id,
        subtitle: "Farah Khan",
        at,
        amountMinor: 480_000,
        currency: "INR",
        href: `/x/${id}`,
        ...extra,
    });
    const actions: HomeAction[] = [
        {
            code: "INSIGHTS_VIEW",
            title: "Review this week's performance",
            href: "/analytics",
            severity: "SUGGESTION",
        },
        {
            code: "COMMERCE_STOCK_LOW",
            title: "Low stock",
            href: "/commerce/stock",
            severity: "OVERDUE",
            count: 1,
            evidence: [ev("loaf", null, { tone: "due" })],
        },
        {
            code: "APPOINTMENTS_AWAITING_PAYMENT",
            title: "Awaiting payment",
            href: "/bookings",
            severity: "OVERDUE",
            count: 1,
            evidence: [
                ev("bk1", "2026-12-20T05:00:00.000Z", {
                    tone: "due",
                    tag: "Awaiting payment",
                }),
            ],
        },
        {
            code: "PAYMENTS_OVERDUE_INVOICES",
            title: "Overdue",
            href: "/billing/invoices?view=overdue",
            severity: "OVERDUE",
            count: 3,
            evidence: [ev("inv1", "2026-12-10T00:00:00.000Z", { tone: "bad" })],
        },
    ];

    it("puts late money first, then people waiting, then stock, and folds advice last", () => {
        const rows = rankNeeds(
            actions,
            { now: NOW, zone: ZONE },
            { money: true },
        );
        expect(rows.map((r) => [r.id, r.kind, r.when, r.notUrgent])).toEqual([
            ["PAYMENTS_OVERDUE_INVOICES:inv1", "BILLS", "today", false],
            // The two bills past the one sent: overdue, so today too.
            ["PAYMENTS_OVERDUE_INVOICES:more", "BILLS", "today", false],
            [
                "APPOINTMENTS_AWAITING_PAYMENT:bk1",
                "AWAITING_PAYMENT",
                "week",
                false,
            ],
            ["COMMERCE_STOCK_LOW:loaf", "STOCK", "today", false],
            ["INSIGHTS_VIEW", "SETUP", "later", true],
        ]);
        expect(rows[1].things).toBe(2);
        expect(rows[0].amountMinor).toBe(480_000);
    });

    it("sends no amount without payment:read", () => {
        const rows = rankNeeds(
            actions,
            { now: NOW, zone: ZONE },
            { money: false },
        );
        expect(
            rows.every((r) => r.amountMinor === null && r.currency === null),
        ).toBe(true);
    });

    it("is empty when nothing needs anyone", () => {
        expect(
            rankNeeds([], { now: NOW, zone: ZONE }, { money: true }),
        ).toEqual([]);
    });
});

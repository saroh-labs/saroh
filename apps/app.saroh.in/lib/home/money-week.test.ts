import { describe, expect, it } from "vitest";

import { INR, OWED } from "./cards.fixture";
import {
    aheadEveryDay,
    chartLines,
    cumulate,
    moneyCurrency,
    owedCard,
    paidRows,
    paymentsLine,
    todayLine,
    usualBill,
    weekLine,
} from "./money-week";
import type { HomeMoneyWeekCurrency } from "./service";

describe("cumulate", () => {
    it("runs the total and keeps the days to come empty", () => {
        expect(cumulate([1, 2, 3, null, null])).toEqual([1, 3, 6, null, null]);
        expect(cumulate([])).toEqual([]);
    });
});

describe("Money in this week", () => {
    it("says the change and that it led every day", () => {
        expect(aheadEveryDay(INR)).toBe(true);
        expect(weekLine(INR)).toBe(
            "Up ₹6,100 (14%) on last week, and ahead on every day so far.",
        );
    });

    it("says behind when it fell", () => {
        const down: HomeMoneyWeekCurrency = {
            ...INR,
            days: [100, 100, null, null, null, null, null],
            lastWeekDays: [200, 200, 200, 200, 200, 200, 200],
            soFar: {
                ...INR.soFar,
                amountMinor: 20_000,
                lastWeekMinor: 40_000,
                change: { kind: "DOWN", percent: 50 },
            },
        };
        expect(weekLine(down)).toBe(
            "Down ₹200 (50%) on last week, and behind on every day so far.",
        );
    });

    it("never compares with nothing", () => {
        const fresh = {
            ...INR,
            soFar: {
                ...INR.soFar,
                lastWeekMinor: 0,
                change: { kind: "THIN" as const },
            },
        };
        expect(weekLine(fresh)).toBe("Nothing came in by this time last week.");
    });

    it("says today against the same weekday", () => {
        expect(todayLine(INR, "2026-12-18")).toBe("+₹1,200 on last Friday");
        expect(todayLine(INR, "2026-12-18", "short")).toBe(
            "+₹1,200 on last Fri",
        );
    });

    it("says the usual bill against the 4 weeks before", () => {
        expect(usualBill(INR)).toEqual({
            value: "₹1,480",
            sub: "Up ₹90 on the 4 weeks before",
        });
        expect(
            usualBill({
                ...INR,
                usualBill: { ...INR.usualBill, amountMinor: null },
            }).value,
        ).toBe("None yet");
    });

    it("counts payments by where they were made", () => {
        expect(paymentsLine(INR)).toEqual({
            value: "33",
            sub: "19 in person, 14 online",
        });
    });

    it("chooses the business's main currency first", () => {
        const week = {
            currencies: [INR, { ...INR, currency: "USD" }],
        } as Parameters<typeof moneyCurrency>[0];
        expect(moneyCurrency(week, null)?.currency).toBe("INR");
        expect(moneyCurrency(week, "USD")?.currency).toBe("USD");
    });
});

describe("the chart", () => {
    it("draws this week to today only, and says it in words", () => {
        const line = chartLines(INR);
        expect(line.now.split(" ")).toHaveLength(5);
        expect(line.last.split(" ")).toHaveLength(7);
        expect(line.today?.x).toBe(200);
        expect(line.label).toBe(
            "This week ₹48,200 so far, against ₹40,300 by the same day last week, and ₹55,300 in all last week.",
        );
    });
});

describe("How you were paid", () => {
    it("is what Saroh recorded, online and in person", () => {
        const paid = paidRows(INR);
        expect(paid.total).toBe("₹48,200");
        expect(paid.line).toBe("33 payments recorded in Saroh");
        expect(paid.phone).toBe("₹27,300 online, ₹20,900 in person");
        expect(paid.rows.map((r) => r.amount)).toEqual(["₹27,300", "₹20,900"]);
        expect(JSON.stringify(paid)).not.toMatch(/payout|bank/i);
    });
});

describe("Owed to you", () => {
    it("says the total, the bills and what is over 30 days late", () => {
        const card = owedCard(OWED);
        expect(card.value).toBe("₹12,850");
        expect(card.sub).toBe("4 bills · ₹3,000 over 30 days late");
        expect(card.rows.map((r) => r.value)).toEqual([
            "₹4,500",
            "₹5,350",
            "₹3,000",
        ]);
        expect(Math.round(card.rows.reduce((n, r) => n + r.share, 0))).toBe(
            100,
        );
    });

    it("counts bills, never amounts, without payment:read", () => {
        const card = owedCard({
            ...OWED,
            totals: null,
            byAge: {
                notDue: { ...OWED.byAge.notDue, totals: null },
                late1to30: { ...OWED.byAge.late1to30, totals: null },
                lateOver30: { ...OWED.byAge.lateOver30, totals: null },
            },
        });
        expect(card.value).toBe("4 bills");
        expect(card.sub).toBe("4 bills · 3 overdue");
        expect(card.rows.map((r) => r.value)).toEqual([
            "1 bill",
            "2 bills",
            "1 bill",
        ]);
        expect(JSON.stringify(card)).not.toContain("₹");
    });
});

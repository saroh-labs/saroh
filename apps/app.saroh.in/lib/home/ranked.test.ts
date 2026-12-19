import { describe, expect, it } from "vitest";

import { INR, MONEY, ranked, ROWS } from "./cards.fixture";
import {
    foldLabel,
    greetingSummary,
    kindChips,
    rankedCounts,
    rankedSections,
    telHref,
} from "./ranked";
import type { HomeMoneyWeek } from "./service";

describe("the ranked list", () => {
    it("offers All and a chip per kind with its things, advice left out", () => {
        expect(kindChips(ROWS)).toEqual([
            { kind: "ALL", label: "All", count: 7 },
            { kind: "BILLS", label: "Bills", count: 4 },
            { kind: "ENQUIRIES", label: "Enquiries", count: 1 },
            { kind: "AWAITING_PAYMENT", label: "Bookings", count: 1 },
            { kind: "STOCK", label: "Stock", count: 1 },
        ]);
    });

    it("splits into Today, This week and Later, keeping the API's order", () => {
        const { sections, notUrgent } = rankedSections(ROWS);
        expect(
            sections.map((s) => [s.title, s.rows.map((r) => r.id), s.things]),
        ).toEqual([
            ["Today", ["b1", "e1"], 2],
            ["This week", ["a1", "b2"], 4],
            ["Later", ["s1"], 1],
        ]);
        expect(notUrgent.map((r) => r.id)).toEqual(["r1"]);
        expect(foldLabel(notUrgent.length)).toBe("Show 1 more · not urgent");
    });

    it("narrows to the chosen kind", () => {
        const { sections, notUrgent } = rankedSections(ROWS, "BILLS");
        expect(sections.flatMap((s) => s.rows.map((r) => r.id))).toEqual([
            "b1",
            "b2",
        ]);
        expect(notUrgent).toEqual([]);
    });

    it("counts things, a '3 more' row as three", () => {
        expect(rankedCounts(ROWS)).toEqual({ total: 7, today: 2 });
    });

    it("dials the number as written, without spaces", () => {
        expect(telHref("+91 98765 43210")).toBe("tel:+919876543210");
    });
});

describe("the greeting's line", () => {
    it("says money and the things to do", () => {
        expect(greetingSummary({ money: MONEY, needsRanked: ROWS })).toBe(
            "You're ₹6,100 ahead of last week. 7 things need you, 2 of them today.",
        );
    });

    it("says no money without money", () => {
        const line = greetingSummary({ needsRanked: ROWS });
        expect(line).toBe("7 things need you, 2 of them today.");
        expect(line).not.toMatch(/₹|ahead|behind/);
    });

    it("says behind, and nothing for a part not sent", () => {
        const behind = {
            currencies: [
                {
                    ...INR,
                    soFar: {
                        ...INR.soFar,
                        amountMinor: 100_000,
                        lastWeekMinor: 150_000,
                    },
                },
            ],
        } as unknown as HomeMoneyWeek;
        expect(greetingSummary({ money: behind })).toBe(
            "You're ₹500 behind last week.",
        );
        expect(greetingSummary({})).toBeNull();
        expect(greetingSummary({ money: null })).toBeNull();
    });

    it("says when nothing needs them, and one thing today", () => {
        expect(greetingSummary({ needsRanked: [] })).toBe(
            "Nothing needs you right now.",
        );
        expect(greetingSummary({ needsRanked: [ranked("x")] })).toBe(
            "1 thing needs you, all of it today.",
        );
        expect(
            greetingSummary({ needsRanked: [ranked("x", { when: "week" })] }),
        ).toBe("1 thing needs you.");
    });
});

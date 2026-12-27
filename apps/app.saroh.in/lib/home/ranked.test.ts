import { describe, expect, it } from "vitest";

import { INR, MONEY, ranked, ROWS } from "./cards.fixture";
import {
    foldLabel,
    foldSections,
    greetingSummary,
    kindChips,
    rankedCounts,
    rankedSections,
    telHref,
} from "./ranked";
import type { HomeChequesWaiting, HomeMoneyWeek, HomeWeek } from "./service";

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

    it("counts the cheques line, and leaves out what was done or snoozed here", () => {
        const cheques = { count: 2 } as HomeChequesWaiting;
        const marks = { done: { b1: {} }, snoozed: new Set(["e1"]) };
        expect(rankedCounts(ROWS, { cheques })).toEqual({ total: 8, today: 2 });
        expect(rankedCounts(ROWS, { cheques, ...marks })).toEqual({
            total: 6,
            today: 0,
        });
        // The chips, the sections and the header say the same.
        const chips = kindChips(ROWS, { cheques, done: marks.done });
        expect(chips[0].count).toBe(7);
        expect(chips.find((c) => c.kind === "BILLS")?.count).toBe(4);
        expect(
            rankedSections(ROWS, "ALL", marks.done).sections.map(
                (s) => s.things,
            ),
        ).toEqual([1, 4, 1]);
        expect(
            greetingSummary(
                {
                    needsRanked: ROWS,
                    week: { chequesWaiting: cheques } as HomeWeek,
                },
                marks,
            ),
        ).toBe("6 things need you.");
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

    it("never says nothing needs them when a part couldn't be read", () => {
        const unavailable = [{ moduleKey: "PAYMENTS", label: "Bills" }];
        expect(greetingSummary({ needsRanked: [], unavailable })).toBe(
            "Nothing we could check needs you.",
        );
        expect(
            greetingSummary({ needsRanked: [ranked("x")], unavailable }),
        ).toBe("At least 1 thing needs you, all of it today.");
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

describe("the fold", () => {
    const section = (when: "today" | "week", n: number) => ({
        when,
        title: when,
        things: n,
        rows: Array.from({ length: n }, (_, i) => ({ id: `${when}${i}` })),
    });

    it("shows twelve rows in rank order and counts the urgent rest", () => {
        const { shown, hidden } = foldSections([
            section("today", 9),
            section("week", 7),
        ] as never);
        expect(shown.map((s) => s.rows.length)).toEqual([9, 3]);
        expect(shown[1]?.things).toBe(7);
        expect(hidden).toBe(4);
        expect(foldLabel(2, hidden)).toBe("Show 6 more");
        expect(foldLabel(2)).toBe("Show 2 more · not urgent");
    });

    it("leaves out a section with no room left", () => {
        const { shown, hidden } = foldSections([
            section("today", 12),
            section("week", 2),
        ] as never);
        expect(shown).toHaveLength(1);
        expect(hidden).toBe(2);
    });
});

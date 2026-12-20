import { describe, expect, it } from "vitest";

import { doneTodayLabel, doneTodayView } from "./done-today";
import { groupOneAction } from "./group-body";
import { groupTitle } from "./group-words";
import {
    doneLabel,
    failedText,
    heldText,
    runOf,
    undoesUntilMidnight,
    undoneText,
    withPrices,
} from "./inline-actions";
import { KIND_CHIP, KIND_ROW } from "./ranked";
import type { HomeDoneItem, HomeInline, HomeNeed } from "./service";

const item = (id: string, doneAt: string, action = "REPLY"): HomeDoneItem => ({
    id,
    action,
    needId: `X:${id}`,
    recordId: id,
    label: id,
    doneAt,
});

const CONFIRM: HomeInline = {
    kind: "CONFIRM",
    label: "Confirm",
    confirm: "c",
    yes: "Confirm",
    done: "Confirmed",
    sends: true,
    undoable: true,
    target: "b1",
    person: "Asha",
};

describe("booking requests (DEC-307)", () => {
    it("have their own chip, row tag and group words", () => {
        expect(KIND_CHIP.REQUESTS).toBe("Requests");
        expect(KIND_ROW.REQUESTS).toBe("Request");
        expect(
            groupTitle({
                kind: "REQUESTS",
                count: 2,
                late: 0,
                totals: null,
                oldest: null,
                rows: [],
                more: 0,
                href: "/bookings",
                codes: [],
            }),
        ).toBe("2 booking requests to confirm");
    });

    it("Confirm is held ten seconds like a message, with its own words", () => {
        expect(runOf(CONFIRM)).toBe("held");
        expect(heldText(CONFIRM)).toBe("Confirming in 10 seconds");
        expect(undoneText(CONFIRM, false)).toBe(
            "Not confirmed. The request still waits.",
        );
        expect(failedText(CONFIRM)).toBe("The booking wasn't confirmed.");
    });
});

describe("done today", () => {
    it("adds what was done here to the API's count, newest first, total kept", () => {
        const server = {
            count: 1,
            total: 4,
            items: [item("a", "2026-12-20T08:00:00Z")],
        };
        const view = doneTodayView(server, [
            item("b", "2026-12-20T09:00:00Z"),
            item("a", "2026-12-20T08:00:00Z"),
        ]);
        expect(view.count).toBe(2);
        expect(view.total).toBe(4);
        expect(view.items.map((i) => i.id)).toEqual(["b", "a"]);
    });

    it("drops an undone one, and never says more done than in all", () => {
        const server = { count: 1, total: 1, items: [item("a", "x")] };
        expect(doneTodayView(server, [], new Set(["a"])).count).toBe(0);
        expect(
            doneTodayView({ count: 1, total: 1, items: [] }, [
                item("b", "2026-12-20T09:00:00Z"),
            ]).total,
        ).toBe(2);
    });

    it("words", () => {
        expect(doneTodayLabel(3, 8)).toBe("3 of 8 done today");
        expect(doneLabel("Confirmed", "Haircut")).toBe("Confirmed · Haircut");
    });

    it("Undo until midnight is Came / Didn't come and Move only", () => {
        expect(undoesUntilMidnight({ action: "OUTCOME" })).toBe(true);
        expect(undoesUntilMidnight({ action: "MOVE" })).toBe(true);
        expect(undoesUntilMidnight({ action: "CONFIRM" })).toBe(false);
        expect(undoesUntilMidnight({ action: "SEND_REMINDER" })).toBe(false);
    });
});

describe("Send prices", () => {
    it("goes after what was already written", () => {
        expect(withPrices("", "Prices")).toBe("Prices");
        expect(withPrices("Hi! ", "Prices")).toBe("Hi!\n\nPrices");
    });
});

describe("Reorder", () => {
    const row: HomeNeed = {
        id: "COMMERCE_STOCK_LOW:p1",
        code: "COMMERCE_STOCK_LOW",
        severity: "ATTENTION",
        title: "Rose oil",
        sub: null,
        amountMinor: null,
        currency: null,
        amountIn: null,
        tag: null,
        tone: "info",
        href: "/commerce/stock?product=p1",
        link: {
            label: "Reorder",
            href: "/commerce/stock?product=p1&record=received",
        },
    };
    const group = (rows: HomeNeed[]) => ({
        kind: "STOCK" as const,
        count: rows.length,
        late: 0,
        totals: null,
        oldest: null,
        rows,
        more: 0,
        href: "/commerce/stock?show=needs",
        codes: ["COMMERCE_STOCK_LOW"],
    });

    it("is a stock group's one action when it holds one product", () => {
        expect(groupOneAction(group([row]))).toEqual({
            kind: "link",
            label: "Reorder",
            href: "/commerce/stock?product=p1&record=received",
        });
    });

    it("isn't offered for a group of several, which names no one product", () => {
        expect(groupOneAction(group([row, { ...row, id: "x:p2" }]))).toBeNull();
    });
});

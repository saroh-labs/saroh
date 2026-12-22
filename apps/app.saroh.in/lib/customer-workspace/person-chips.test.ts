import { describe, expect, it } from "vitest";

import type { CustomerDetail } from "./detail";
import { chipsFor, fromTabQuery, headerBadges } from "./person-chips";
import type { Tab } from "./view";

const tabs: Tab[] = [
    { key: "over", label: "All", count: null },
    { key: "lead", label: "Leads", count: 2 },
    { key: "enq", label: "Enquiries", count: 0 },
    { key: "bk", label: "Bookings", count: 1 },
    { key: "inv", label: "Invoices", count: 3 },
    { key: "msg", label: "Messages", count: null },
    { key: "notes", label: "Notes", count: 0 },
];

describe("old ?tab= links", () => {
    it("open a list's sheet over its chip", () => {
        expect(fromTabQuery("inv", tabs)).toEqual({
            chip: "invoices",
            sheet: "inv",
        });
        expect(fromTabQuery("msg", tabs)).toEqual({
            chip: "all",
            sheet: "msg",
        });
    });
    it("land on a panel chip or a feed kind", () => {
        expect(fromTabQuery("lead", tabs)).toEqual({
            chip: "lead",
            sheet: null,
        });
        expect(fromTabQuery("visits", tabs)).toEqual({
            chip: "visits",
            sheet: null,
        });
    });
    it("open nothing for a tab this viewer doesn't have", () => {
        expect(fromTabQuery("ord", tabs)).toEqual({ chip: "all", sheet: null });
        expect(fromTabQuery("crs", tabs)).toEqual({ chip: "all", sheet: null });
        expect(fromTabQuery("nonsense", tabs)).toEqual({
            chip: "all",
            sheet: null,
        });
    });
});

describe("the chips", () => {
    it("show the kinds she has, then lists not known to be empty; counts on Visits and Orders only", () => {
        const chips = chipsFor(
            [
                { kind: "visits", count: 64 },
                { kind: "orders", count: 6 },
                { kind: "notes", count: 2 },
            ],
            tabs,
            "all",
        );
        expect(chips.map((c) => `${c.label}${c.count ?? ""}`)).toEqual([
            "All",
            "Visits64",
            "Orders6",
            "Notes",
            "Leads",
        ]);
    });
    it("fall back to the old tabs' kinds while counts aren't read", () => {
        expect(chipsFor(null, tabs, "all").map((c) => c.key)).toEqual([
            "all",
            "bookings",
            "invoices",
            "notes",
            "lead",
        ]);
    });
    it("keep the chosen chip even when it is empty", () => {
        expect(chipsFor([], tabs, "enq").map((c) => c.key)).toContain("enq");
    });
});

function detail(over: Partial<CustomerDetail>): CustomerDetail {
    return {
        timezone: "Asia/Kolkata",
        contact: { createdAt: "2026-01-03T10:00:00Z" },
        stats: {},
        ...over,
    } as CustomerDetail;
}

describe("the badges by the name", () => {
    const now = new Date("2026-12-21T10:00:00Z");
    it("say a member's plan, a pause and since when", () => {
        const d = detail({
            bookings: { past: [], upcoming: [] },
            subscriptions: {
                rows: [
                    {
                        status: "PAUSED",
                        interval: "MONTH",
                        currentPeriodStart: "2026-05-04T00:00:00Z",
                    },
                ],
            },
        } as unknown as Partial<CustomerDetail>);
        expect(headerBadges(d, now).map((b) => b.label)).toEqual([
            "Member · Monthly",
            "Paused",
            "Since May",
        ]);
    });
    it("fall back to when they were added, with the year when it isn't this one", () => {
        const d = detail({
            contact: { createdAt: "2025-08-03T10:00:00Z" },
        } as unknown as Partial<CustomerDetail>);
        expect(headerBadges(d, now).at(-1)?.label).toBe("Since Aug 2025");
    });
});

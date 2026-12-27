import { NEED_ID } from "./dto";
import type { HomeRankedNeed } from "./home-cards-model";
import { businessDay, stillDueToday } from "./home-done";
import { priceReplyText } from "./home-send-prices";
import { reorderLink } from "./home-site-stock-sources";
import { isLateMoney, snoozeUntil, withoutSnoozed } from "./home-snooze";

const row = (id: string): HomeRankedNeed =>
    ({ id, things: 1, notUrgent: false }) as HomeRankedNeed;

describe("Home's second batch, pure (DEC-307)", () => {
    it("snoozes till 06:00 tomorrow in the business's zone", () => {
        // 23:30 in Mumbai on 20 Dec: back at 06:00 on 21 Dec, Mumbai.
        const until = snoozeUntil(
            new Date("2026-12-20T18:00:00Z"),
            "Asia/Kolkata",
        );
        expect(until.toISOString()).toBe("2026-12-21T00:30:00.000Z");
    });

    it("never snoozes late money, and drops the snoozed rows", () => {
        expect(isLateMoney("PAYMENTS_OVERDUE_INVOICES:inv")).toBe(true);
        expect(isLateMoney("COMMERCE_REFUNDS_FAILED:x")).toBe(true);
        expect(isLateMoney("CRM_UNANSWERED_MESSAGES:c")).toBe(false);
        const out = withoutSnoozed(
            [
                row("PAYMENTS_OVERDUE_INVOICES:a"),
                row("CRM_UNANSWERED_MESSAGES:b"),
                row("COMMERCE_STOCK_LOW:c"),
            ],
            new Set(["COMMERCE_STOCK_LOW:c"]),
        );
        expect(out.map((r) => [r.id, r.snoozable])).toEqual([
            ["PAYMENTS_OVERDUE_INVOICES:a", false],
            ["CRM_UNANSWERED_MESSAGES:b", true],
        ]);
    });

    it('never snoozes an "and N more" row: it stands for whatever comes next', () => {
        const more = "CRM_UNANSWERED_MESSAGES:more";
        const out = withoutSnoozed([row(more)], new Set([more]));
        expect(out.map((r) => [r.id, r.snoozable])).toEqual([[more, false]]);
    });

    it("takes a row id only from a known source's code (L1)", () => {
        expect(NEED_ID.test("CRM_UNANSWERED_MESSAGES:abc")).toBe(true);
        expect(NEED_ID.test("SOCIAL_NEEDS_YOU:p1")).toBe(true);
        expect(NEED_ID.test("WEBSITE_SETUP:WEBSITE_SETUP")).toBe(true);
        expect(NEED_ID.test("SECTEST:probe")).toBe(false);
        expect(NEED_ID.test("CRM:abc")).toBe(false);
        expect(NEED_ID.test("CRM_X:has space")).toBe(false);
    });

    it("counts only the urgent rows due today towards done today's total", () => {
        expect(
            stillDueToday([
                { notUrgent: false, when: "today", things: 2 },
                { notUrgent: false, when: "week", things: 5 },
                { notUrgent: false, when: "later", things: 1 },
                { notUrgent: true, when: "today", things: 3 },
            ]),
        ).toBe(2);
    });

    it("keeps the business's day, not UTC's", () => {
        expect(
            businessDay(new Date("2026-12-20T19:00:00Z"), "Asia/Kolkata"),
        ).toBe("2026-12-21");
        expect(
            businessDay(new Date("2026-12-20T19:00:00Z"), "America/New_York"),
        ).toBe("2026-12-20");
    });

    it("drafts prices in each service's currency and leaves out one with none", () => {
        const text = priceReplyText(
            null,
            [
                { name: "Cut", priceCents: 50_000, currency: "INR" },
                { name: "Shave", priceCents: 1_250, currency: null },
                { name: "Odd", priceCents: 100, currency: null },
            ],
            null,
        );
        expect(text).toContain("• Cut: ₹500");
        expect(text).not.toContain("Shave");
        expect(text.startsWith("Hi, thanks for asking.")).toBe(true);
        expect(
            priceReplyText(
                "Ana",
                [{ name: "Shave", priceCents: 1_250, currency: null }],
                "USD",
            ),
        ).toContain("• Shave: $12.50");
    });

    it("Reorder opens the product's stock ready to record stock coming in", () => {
        expect(reorderLink("p 1")).toEqual({
            label: "Reorder",
            href: "/commerce/stock?product=p%201&record=received",
        });
    });
});

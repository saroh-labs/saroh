import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { INR, MONEY, OWED } from "@/lib/home/cards.fixture";
import { REMIND_ALL_KEY } from "@/lib/home/remind-all";
import type { HomeNeedGroup } from "@/lib/home/service";

import type { InlineActions } from "@/components/home/needs-you/use-inline-actions";

import { MoneyWeekCard, OwedCard, PaidCard } from "./money-cards";
import { MoneyRow, OwedRemindAll } from "./money-row";

/**
 * The money cards DEC-306 adds (boards Home desk, phone and states): what
 * each says with the week, nothing yet, a failed read, and for a role
 * without money.
 */

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
    usePathname: () => "/",
}));

const text = (html: string) =>
    html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("Money in this week", () => {
    it("says the week, today, the usual bill and payments, with a chart in words", () => {
        const html = renderToStaticMarkup(<MoneyWeekCard money={MONEY} />);
        const t = text(html);
        expect(t).toContain("Money in this week");
        expect(t).toContain("₹48,200");
        expect(t).toContain(
            "Up ₹6,100 (14%) on last week, and ahead on every day so far.",
        );
        expect(t).toContain("Today so far ₹6,500 +₹1,200 on last Friday");
        expect(t).toContain("Usual bill ₹1,480 Up ₹90 on the 4 weeks before");
        expect(t).toContain("Payments this week 33 19 in person, 14 online");
        expect(html).toContain('role="img"');
        expect(html).toContain('aria-label="This week ₹48,200 so far');
        // One currency: no switch.
        expect(html).not.toContain('aria-label="Currency"');
    });

    it("keeps the phone to the week and today", () => {
        const t = text(
            renderToStaticMarkup(
                <MoneyWeekCard money={MONEY} layout="phone" />,
            ),
        );
        expect(t).toContain("+₹1,200 on last Fri");
        expect(t).not.toContain("Usual bill");
    });

    it("offers a switch with more than one currency", () => {
        const html = renderToStaticMarkup(
            <MoneyWeekCard
                money={{
                    ...MONEY,
                    currencies: [INR, { ...INR, currency: "USD" }],
                }}
            />,
        );
        expect(html).toContain("USD");
        expect(text(html)).toContain("₹48,200");
    });

    it("says it couldn't load, never zero", () => {
        const t = text(renderToStaticMarkup(<MoneyWeekCard money={null} />));
        expect(t).toMatch(/Couldn(&#x27;|.)t load money in/);
        expect(t).not.toContain("₹");
    });

    it("says what will show on the first day", () => {
        const t = text(
            renderToStaticMarkup(
                <MoneyWeekCard money={{ ...MONEY, currencies: [] }} />,
            ),
        );
        expect(t).toContain("Your first sale will show here");
    });
});

describe("How you were paid", () => {
    it("is online and in person, recorded in Saroh", () => {
        const t = text(renderToStaticMarkup(<PaidCard money={MONEY} />));
        expect(t).toContain("How you were paid this week");
        expect(t).toContain("33 payments recorded in Saroh");
        expect(t).toContain("Online");
        expect(t).toContain("In person");
        expect(t).not.toMatch(/payout|bank/i);
        const phone = text(
            renderToStaticMarkup(<PaidCard money={MONEY} layout="phone" />),
        );
        expect(phone).toContain("Paid this week");
        expect(phone).toContain("₹27,300 online, ₹20,900 in person");
    });
});

describe("Owed to you", () => {
    it("says the total and its three ages, each to its bills", () => {
        const html = renderToStaticMarkup(
            <OwedCard
                owed={OWED}
                remindAll={<button type="button">Remind all</button>}
            />,
        );
        const t = text(html);
        expect(t).toContain("Owed to you");
        expect(t).toContain("Remind all");
        expect(t).toContain("₹12,850");
        expect(t).toContain("4 bills · ₹3,000 over 30 days late");
        expect(html).toContain('data-owed-age="lateOver30"');
        expect(html).toContain('href="/c"');
    });
});

describe("the money row", () => {
    it("draws no money card for a role the API sent no money", () => {
        const owed = {
            ...OWED,
            totals: null,
            byAge: {
                notDue: { ...OWED.byAge.notDue, totals: null },
                late1to30: { ...OWED.byAge.late1to30, totals: null },
                lateOver30: { ...OWED.byAge.lateOver30, totals: null },
            },
        };
        const t = text(
            renderToStaticMarkup(<MoneyRow money={undefined} owed={owed} />),
        );
        expect(t).not.toContain("Money in this week");
        expect(t).not.toContain("How you were paid");
        expect(t).toContain("4 bills");
        expect(t).not.toContain("₹");
    });

    it("draws nothing with neither money nor owed", () => {
        expect(
            renderToStaticMarkup(<MoneyRow money={undefined} owed={null} />),
        ).toBe("");
    });
});

describe("Remind all on Owed to you", () => {
    const bills = { kind: "BILLS" } as HomeNeedGroup;
    const held = (skipped: number) =>
        ({
            done: {
                [REMIND_ALL_KEY]: {
                    text: "",
                    undo: () => undefined,
                    remind: {
                        phase: "held",
                        people: 2,
                        skipped,
                        reasons: skipped > 0 ? ["RECENT"] : [],
                    },
                },
            },
        }) as unknown as InlineActions;

    it("says what the bills group said while held: Sending, who, who was skipped, Undo", () => {
        const t = text(
            renderToStaticMarkup(
                <OwedRemindAll group={bills} actions={held(1)} />,
            ),
        );
        expect(t).toContain("Sending");
        expect(t).toContain("Reminders going to 2 people · 1 skipped:");
        expect(t).toContain("Undo");
    });
});

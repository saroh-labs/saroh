import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
    AccountPack,
    AccountPlanTab,
    AccountSubscription,
    AccountView,
} from "./model";
import {
    accountDate,
    packLine,
    pauseEndsOn,
    planClassesLine,
    planLine,
} from "./model";
import type { PlanApi } from "./plan-api";
import { PlanTab } from "./plan-tab";

/**
 * The account's Plan tab in jsdom (round-2 plan A, A8): its words, what a
 * member may press (pause only when the business allows, "Pay now" only
 * when something is overdue), the sheets' calls, and a failed read said as
 * one. The look is the browser pass's.
 */

const router = { push: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({
    useRouter: () => router,
    usePathname: () => "/account/plan",
}));

beforeEach(() => {
    router.push.mockReset();
    router.refresh.mockReset();
});

/** Click, and let the action's promise settle. */
async function press(element: Element | undefined) {
    if (!element) throw new Error("nothing to press");
    await act(async () => {
        fireEvent.click(element);
        await Promise.resolve();
    });
}

const ACCOUNT: AccountView = {
    name: "Farah Khan",
    email: "farah@example.in",
    phone: null,
    businessName: "Pulse Fitness",
    tabs: [
        { key: "home", label: "Home" },
        { key: "plan", label: "Plan" },
        { key: "me", label: "Your details" },
    ],
    offers: { appointments: true, orders: false, plans: true },
    bookingsLabel: "Bookings",
    healthNotes: false,
};

const SUB: AccountSubscription = {
    ref: "sub_1",
    name: "Monthly 8",
    price: "2500.00",
    currency: "INR",
    interval: "MONTH",
    status: "ACTIVE",
    // The start of 18 Oct in Kolkata.
    renewsAt: "2026-10-17T18:30:00.000Z",
    pausedUntil: null,
    endsAt: null,
    timezone: "Asia/Kolkata",
    classes: { perMonth: 8, left: 5, resetsAt: "2026-10-31T18:30:00.000Z" },
    payNow: null,
    canPause: true,
    canResume: false,
    canCancel: true,
};

const PACK: AccountPack = {
    name: "5 classes",
    credits: 5,
    left: 3,
    expiresAt: "2026-12-01T00:00:00.000Z",
    live: true,
};

function tabOf(
    subs: AccountSubscription[],
    over: Partial<AccountPlanTab> = {},
): AccountPlanTab {
    return {
        subscriptions: { ok: true, value: subs },
        packs: { ok: true, value: [] },
        pauseWeeks: [2, 4, 8],
        ...over,
    };
}

function api(over: Partial<PlanApi> = {}): PlanApi {
    return {
        pause: vi.fn(),
        resume: vi.fn(),
        cancel: vi.fn(),
        payNow: vi.fn(),
        ...over,
    };
}

describe("an ended membership", () => {
    const ENDED = {
        ref: "sub_0",
        name: "Monthly 8",
        endedOn: "2026-10-01T00:00:00.000Z",
        timezone: "Asia/Kolkata",
        renew: true,
        plan: {
            id: "plan_1",
            name: "Monthly 8",
            description: null,
            price: "2500.00",
            currency: "INR",
            interval: "MONTH",
        },
    };

    it("Renew now opens the join sheet, which pays first, and never renews it unpaid", async () => {
        const renew = vi.fn();
        const join = vi.fn().mockResolvedValue({
            ok: false,
            reason: "error",
            message: "Not now",
        });
        render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([], { ended: [ENDED] })}
                api={api({
                    renew,
                    renewQuote: vi.fn(),
                    join: { join, standing: vi.fn(), startAutopay: vi.fn() },
                })}
            />,
        );
        await press(screen.getByRole("button", { name: "Renew now" }));
        const sheet = screen.getByRole("dialog");
        await press(
            within(sheet).getByRole("button", { name: /^Pay .+ and start$/ }),
        );
        expect(join).toHaveBeenCalledWith(
            "plan_1",
            expect.any(String),
            undefined,
            expect.anything(),
        );
        expect(renew).not.toHaveBeenCalled();
    });

    it("without the plan (an older API) they renew at the desk", () => {
        render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([], { ended: [{ ...ENDED, plan: null }] })}
                api={api({
                    renew: vi.fn(),
                    renewQuote: vi.fn(),
                    join: { join: vi.fn(), standing: vi.fn() },
                })}
            />,
        );
        expect(screen.queryByRole("button", { name: "Renew now" })).toBeNull();
        expect(screen.getByText(/Ended 1 Oct 2026\. Renew/)).toBeVisible();
    });
});

describe("the Plan tab's words", () => {
    it("reads a plan's days in its own zone", () => {
        expect(planLine(SUB)).toBe("Next payment 18 Oct 2026");
        expect(
            planLine({
                ...SUB,
                status: "PAUSED",
                renewsAt: null,
                pausedUntil: "2026-10-25T18:30:00.000Z",
            }),
        ).toBe("Paused until 26 Oct 2026. Nothing is charged till then");
        // Without a zone (an API before A8), UTC as before.
        expect(accountDate("2026-10-17T18:30:00.000Z")).toBe("17 Oct 2026");
    });

    it("says classes left, packs, and the day a pause ends", () => {
        expect(planClassesLine(SUB)).toBe("5 of 8 classes left this month");
        expect(planClassesLine({ ...SUB, classes: null })).toBeNull();
        expect(planClassesLine({ ...SUB, status: "PAUSED" })).toBe(
            "8 classes a month · paused",
        );
        expect(packLine(PACK)).toBe("3 of 5 left · use by 1 Dec 2026");
        expect(
            pauseEndsOn(4, "Asia/Kolkata", new Date("2026-09-28T20:00:00Z")),
        ).toBe("27 Oct 2026");
    });
});

describe("PlanTab", () => {
    it("shows the plan with Pause and Cancel plan, and no Pay now when nothing is overdue", () => {
        render(<PlanTab account={ACCOUNT} tab={tabOf([SUB])} api={api()} />);
        expect(screen.getByRole("heading", { name: "Monthly 8" })).toBeTruthy();
        expect(screen.getByText("₹2,500 / month")).toBeTruthy();
        expect(screen.getByText("Next payment 18 Oct 2026")).toBeTruthy();
        expect(screen.getByText("5 of 8 classes left this month")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Pause" })).toBeTruthy();
        expect(
            screen.getByRole("button", { name: "Cancel plan" }),
        ).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Pay now" })).toBeNull();
        // No packs: no packs card.
        expect(screen.queryByText("Class packs")).toBeNull();
    });

    it("says an autopay charge is under way, with its day, and offers no Pay now (D13)", () => {
        render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([
                    {
                        ...SUB,
                        payNow: null,
                        autopayCharging: { at: "2026-10-18T04:30:00.000Z" },
                    },
                ])}
                api={api()}
            />,
        );
        expect(
            screen.getByText("Autopay charge in progress · 18 Oct 2026"),
        ).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Pay now" })).toBeNull();
    });

    it("says when autopay next charges (D13B): the next renewal's, or a queued charge's instead of 'in progress'", () => {
        const { unmount } = render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([
                    {
                        ...SUB,
                        payNow: null,
                        autopayNextCharge: { at: "2026-10-18T04:30:00.000Z" },
                    },
                ])}
                api={api()}
            />,
        );
        expect(
            screen.getByText("Next autopay charge: 18 Oct 2026"),
        ).toBeTruthy();
        unmount();
        render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([
                    {
                        ...SUB,
                        payNow: null,
                        autopayCharging: { at: "2026-10-25T18:30:00.000Z" },
                        autopayNextCharge: { at: "2026-10-25T18:30:00.000Z" },
                    },
                ])}
                api={api()}
            />,
        );
        expect(
            screen.getByText("Next autopay charge: 26 Oct 2026"),
        ).toBeTruthy();
        expect(screen.queryByText(/Autopay charge in progress/)).toBeNull();
        expect(screen.queryByRole("button", { name: "Pay now" })).toBeNull();
    });

    it("says a pause that runs past the period's end starts a new, billed one", async () => {
        const inWeeks = (n: number) =>
            new Date(Date.now() + n * 7 * 86_400_000).toISOString();
        const said = /A pause this long runs past it/;
        const plan = { ...SUB, renewsAt: inWeeks(3) };
        render(<PlanTab account={ACCOUNT} tab={tabOf([plan])} api={api()} />);
        await press(screen.getByRole("button", { name: "Pause" }));
        // 4 weeks is picked first.
        expect(screen.getByText(said)).toBeTruthy();
        await press(screen.getByRole("radio", { name: /2 weeks/ }));
        expect(screen.queryByText(said)).toBeNull();
    });

    it("a pause that ends on the renewal day only moves it: no new period is said", async () => {
        // Early on the renewal day, before the hour the sheet is opened.
        const day = new Date(Date.now() + 28 * 86_400_000)
            .toISOString()
            .slice(0, 10);
        const plan = {
            ...SUB,
            timezone: "UTC",
            renewsAt: `${day}T00:00:00.000Z`,
        };
        render(<PlanTab account={ACCOUNT} tab={tabOf([plan])} api={api()} />);
        await press(screen.getByRole("button", { name: "Pause" }));
        expect(screen.queryByText(/A pause this long runs past it/)).toBeNull();
    });

    it("pausing a plan set to end says it still ends, later", async () => {
        const plan = {
            ...SUB,
            renewsAt: null,
            endsAt: "2026-10-17T18:30:00.000Z",
            canCancel: false,
        };
        render(<PlanTab account={ACCOUNT} tab={tabOf([plan])} api={api()} />);
        await press(screen.getByRole("button", { name: "Pause" }));
        expect(
            screen.getByText(
                "Your plan is set to end on 18 Oct 2026. The days it's paused are added, so it ends that much later.",
            ),
        ).toBeTruthy();
    });

    it("says an autopay payment on its way is still taken, on pause and on cancel", async () => {
        const plan = {
            ...SUB,
            autopayCharging: { at: "2026-10-16T18:30:00.000Z" },
        };
        render(<PlanTab account={ACCOUNT} tab={tabOf([plan])} api={api()} />);
        const said =
            /The autopay payment already on its way will still be taken/;
        await press(screen.getByRole("button", { name: "Pause" }));
        let sheet = await screen.findByRole("dialog");
        expect(within(sheet).getByText(said)).toBeTruthy();
        await press(within(sheet).getByRole("button", { name: "Close" }));
        await press(screen.getByRole("button", { name: "Cancel plan" }));
        sheet = await screen.findByRole("dialog");
        expect(within(sheet).getByText(said)).toBeTruthy();
        expect(within(sheet).queryByText(/Nothing more is charged/)).toBeNull();
    });

    it("a charge the cancel or pause itself stops is never promised", async () => {
        const plan = {
            ...SUB,
            autopayCharging: { at: "2026-10-16T18:30:00.000Z", stays: false },
        };
        render(<PlanTab account={ACCOUNT} tab={tabOf([plan])} api={api()} />);
        await press(screen.getByRole("button", { name: "Pause" }));
        let sheet = await screen.findByRole("dialog");
        expect(within(sheet).queryByText(/still be taken/)).toBeNull();
        await press(within(sheet).getByRole("button", { name: "Close" }));
        await press(screen.getByRole("button", { name: "Cancel plan" }));
        sheet = await screen.findByRole("dialog");
        expect(within(sheet).queryByText(/still be taken/)).toBeNull();
        expect(within(sheet).getByText(/Nothing more is charged/)).toBeTruthy();
    });

    it("cancelling names the day paid up to, past a next period already paid", async () => {
        const plan = { ...SUB, paidUpTo: "2026-11-17T18:30:00.000Z" };
        render(<PlanTab account={ACCOUNT} tab={tabOf([plan])} api={api()} />);
        await press(screen.getByRole("button", { name: "Cancel plan" }));
        const sheet = await screen.findByRole("dialog");
        expect(
            within(sheet).getByText(/You keep everything until 18 Nov 2026/),
        ).toBeTruthy();
    });

    it("cancelling a paused plan says the paid days given up", async () => {
        const plan: AccountSubscription = {
            ...SUB,
            status: "PAUSED",
            renewsAt: null,
            pausedUntil: "2099-10-31T18:30:00.000Z",
            paidUpTo: "2099-11-14T18:30:00.000Z",
            canPause: false,
            canResume: true,
        };
        render(<PlanTab account={ACCOUNT} tab={tabOf([plan])} api={api()} />);
        await press(screen.getByRole("button", { name: "Cancel plan" }));
        expect(
            screen.getByText(
                "It stops now, while it's paused. You've paid up to 15 Nov 2099, and the days left are given up. Nothing more is charged.",
            ),
        ).toBeTruthy();
    });

    it("with pausing off, there is no Pause button and Cancel offers no pause instead", async () => {
        render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([{ ...SUB, canPause: false }], { pauseWeeks: [] })}
                api={api()}
            />,
        );
        expect(screen.queryByRole("button", { name: "Pause" })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Cancel plan" }));
        const sheet = await screen.findByRole("dialog");
        expect(within(sheet).queryByText("Pause instead")).toBeNull();
    });

    it("pauses for the weeks chosen and says what happened", async () => {
        const paused: AccountSubscription = {
            ...SUB,
            status: "PAUSED",
            renewsAt: null,
            pausedUntil: "2026-11-07T18:30:00.000Z",
            canPause: false,
            canResume: true,
        };
        const pause = vi.fn().mockResolvedValue({
            ok: true,
            message: "Paused until 8 Nov 2026. Nothing is charged till then.",
            tab: tabOf([paused]),
        });
        render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([SUB])}
                api={api({ pause })}
            />,
        );
        fireEvent.click(screen.getByRole("button", { name: "Pause" }));
        const sheet = await screen.findByRole("dialog");
        const options = within(sheet).getAllByRole("radio");
        expect(options.map((o) => o.textContent)).toEqual([
            expect.stringMatching(/^2 weeks/),
            expect.stringMatching(/^4 weeks/),
            expect.stringMatching(/^8 weeks/),
        ]);
        // Four weeks is chosen to begin with.
        expect(options.at(1)?.getAttribute("aria-checked")).toBe("true");
        await press(options.at(2));
        await press(
            within(sheet).getByRole("button", { name: "Pause for 8 weeks" }),
        );
        expect(pause).toHaveBeenCalledWith("sub_1", 8);
        await waitFor(() =>
            expect(
                screen.getByText(
                    "Paused until 8 Nov 2026. Nothing is charged till then.",
                ),
            ).toBeTruthy(),
        );
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(screen.getByRole("button", { name: "Resume" })).toBeTruthy();
        expect(router.refresh).toHaveBeenCalled();
    });

    it("cancel offers Pause instead first, and a refusal is said in the sheet", async () => {
        const cancel = vi.fn().mockResolvedValue({
            ok: false,
            message: "This plan has already ended.",
        });
        render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([SUB])}
                api={api({ cancel })}
            />,
        );
        fireEvent.click(screen.getByRole("button", { name: "Cancel plan" }));
        let sheet = await screen.findByRole("dialog");
        expect(
            within(sheet).getByText(
                "You keep everything until 18 Oct 2026. Nothing more is charged.",
            ),
        ).toBeTruthy();
        await press(within(sheet).getByRole("button", { name: "Cancel plan" }));
        expect(cancel).toHaveBeenCalledWith("sub_1");
        expect(within(sheet).getByRole("alert").textContent).toBe(
            "This plan has already ended.",
        );
        // Pause instead swaps to the pause sheet.
        fireEvent.click(
            within(sheet).getByRole("button", { name: "Pause instead" }),
        );
        sheet = await screen.findByRole("dialog");
        expect(within(sheet).getByText("Pause your plan")).toBeTruthy();
    });

    it("Pay now shows only for an overdue invoice and goes to the fresh link", async () => {
        const assign = vi.fn();
        const original = window.location;
        Object.defineProperty(window, "location", {
            configurable: true,
            value: { ...original, assign },
        });
        const payNow = vi
            .fn()
            .mockResolvedValue({ ok: true, url: "https://saroh.app/pay/tok" });
        render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([
                    {
                        ...SUB,
                        payNow: {
                            total: "2500.00",
                            currency: "INR",
                            dueAt: "2026-09-20T00:00:00.000Z",
                        },
                    },
                ])}
                api={api({ payNow })}
            />,
        );
        expect(
            screen.getByText("₹2,500 is overdue since 20 Sept 2026"),
        ).toBeTruthy();
        expect(screen.getByText("Needs you")).toBeTruthy();
        await press(screen.getByRole("button", { name: "Pay now" }));
        expect(payNow).toHaveBeenCalledWith("sub_1");
        expect(assign).toHaveBeenCalledWith("https://saroh.app/pay/tok");
        Object.defineProperty(window, "location", {
            configurable: true,
            value: original,
        });
    });

    it("a refused Pay now says why and stays on the page", async () => {
        const payNow = vi.fn().mockResolvedValue({
            ok: false,
            message: "Autopay charge in progress",
        });
        render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([
                    {
                        ...SUB,
                        payNow: {
                            total: "2500.00",
                            currency: "INR",
                            dueAt: null,
                        },
                    },
                ])}
                api={api({ payNow })}
            />,
        );
        await press(screen.getByRole("button", { name: "Pay now" }));
        expect(screen.getByRole("alert").textContent).toBe(
            "Autopay charge in progress",
        );
        expect(
            screen
                .getByRole("button", { name: "Pay now" })
                .hasAttribute("disabled"),
        ).toBe(false);
    });

    it("with no plan, See plans goes to the site's Prices page (G20)", () => {
        render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([])}
                api={api()}
                plansHref="/prices"
            />,
        );
        expect(screen.getByRole("link", { name: "See plans" })).toHaveAttribute(
            "href",
            "/prices",
        );
    });

    it("a plan with autopay: the next charge in its card, beside the pack's meter (U14, board B)", () => {
        const { container } = render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf(
                    [
                        {
                            ...SUB,
                            autopayNextCharge: {
                                at: "2026-10-18T04:30:00.000Z",
                            },
                        },
                    ],
                    { packs: { ok: true, value: [PACK] } },
                )}
                api={api()}
                bookHref="/book"
            />,
        );
        const grid = container.querySelector("[data-account-plan-grid]");
        expect(grid?.className).toContain("md:grid-cols-2");
        const plan = container.querySelector("[data-account-plan-card]");
        const packs = container.querySelector("[data-account-packs]");
        expect(plan).toHaveTextContent("Next autopay charge: 18 Oct 2026");
        expect(
            within(packs as HTMLElement).getByRole("img"),
        ).toHaveAccessibleName("3 of 5 classes left");
        expect(packs).toHaveTextContent("Use them by 1 Dec 2026.");
        expect(
            within(packs as HTMLElement).getByRole("link", {
                name: "Book a class",
            }),
        ).toHaveAttribute("href", "/book");
    });

    it("no plan and no packs: one card, never side by side", () => {
        const { container } = render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([])}
                api={api()}
                plansHref="/prices"
            />,
        );
        expect(
            container.querySelector("[data-account-plan-grid]")?.className,
        ).not.toContain("md:grid-cols-2");
        expect(screen.getByRole("link", { name: "See plans" })).toBeTruthy();
    });

    it("lists packs, a used-up one as such, and says when a part couldn't be read", () => {
        const { unmount } = render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([], {
                    packs: {
                        ok: true,
                        value: [PACK, { ...PACK, left: 0, live: false }],
                    },
                })}
                api={api()}
            />,
        );
        expect(screen.getByText("No plan yet")).toBeTruthy();
        expect(
            screen.getByText("You're not on a plan with Pulse Fitness."),
        ).toBeTruthy();
        // No Prices page on the site: nowhere to send them.
        expect(screen.queryByRole("link", { name: "See plans" })).toBeNull();
        expect(screen.getByText("Active")).toBeTruthy();
        expect(screen.getByText("Used up")).toBeTruthy();
        unmount();

        render(
            <PlanTab
                account={ACCOUNT}
                tab={tabOf([], {
                    subscriptions: { ok: false },
                    packs: { ok: false },
                })}
                api={api()}
            />,
        );
        expect(
            screen.getByText(
                "Your plan couldn't be loaded. Refresh the page to try again.",
            ),
        ).toBeTruthy();
        expect(
            screen.getByText(
                "Your packs couldn't be loaded. Refresh the page to try again.",
            ),
        ).toBeTruthy();
        expect(screen.queryByText("No plan yet")).toBeNull();
    });
});

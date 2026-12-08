import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SignedInCustomer } from "../account/api";
import type { OwnStartsFor, Result, SignedInBookRequest } from "./api";
import { resultOf } from "./api";
import type { BookingAccount } from "./booking-flow";
import BookingFlow from "./booking-flow";
import type { CheckoutOutcome, CheckoutRequest } from "./checkout";
import type { BookingPageData, OwnStart, OwnStarts } from "./model";
import { isBookResult } from "./model";
import { pressDay } from "./test-press-day";

/**
 * U12 (plan 2026-12-07-001): a signed-in customer's own times are marked
 * before the press (KTD-9), a day with nothing says why truthfully
 * (KTD-10), and paying in person is said in the business's words (KTD-11).
 * Drawn with no look: Classic books in board C since the switch (C3).
 */

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => "/book",
}));

vi.mock("./checkout", () => ({
    openProviderCheckout: (_request: CheckoutRequest) => ({
        outcome: new Promise<CheckoutOutcome>(() => undefined),
        close: () => undefined,
    }),
}));

const API = "https://api.test";

const PAGE: BookingPageData = {
    businessName: "Mira Hair Studio",
    open: true,
    timezone: "Asia/Kolkata",
    payOnline: true,
    rules: {
        bookAheadDays: 21,
        latestBookingMinutes: 120,
        freeCancelHours: 12,
    },
    services: [
        {
            id: "svc_cut",
            name: "Haircut",
            description: null,
            durationMinutes: 60,
            kind: "one",
            capacity: 1,
            priceCents: 120_000,
            currency: "INR",
            online: false,
            staff: ["Karan Mehta", "Asha Iyer"],
        },
    ],
};

const SALON: BookingPageData = {
    ...PAGE,
    rules: { ...PAGE.rules, payInPersonPlace: "at the salon" },
};

const TEN = "2026-09-20T04:30:00.000Z"; // 10:00 am in Kolkata
const ELEVEN = "2026-09-20T05:30:00.000Z";

const start = (startAt: string) => ({
    startAt,
    endAt: new Date(Date.parse(startAt) + 3_600_000).toISOString(),
    staffId: "staff_karan",
    staffName: "Karan Mehta",
    placesLeft: null,
});

const DAYS = {
    timezone: "Asia/Kolkata",
    kind: "one",
    capacity: 1,
    days: [
        // The reason wins over the older flags: open, but not offered.
        { date: "2026-09-17", open: true, starts: [], whyNone: "not-offered" },
        { date: "2026-09-18", open: true, starts: [], whyNone: "full" },
        {
            date: "2026-09-19",
            open: false,
            closed: true,
            starts: [],
            whyNone: "closed",
        },
        { date: "2026-09-20", open: true, starts: [start(TEN), start(ELEVEN)] },
        {
            date: "2026-09-21",
            open: false,
            closed: false,
            starts: [],
            whyNone: "beyond-book-ahead",
        },
    ],
};

const NINE_THIRTY = "2026-09-20T04:00:00.000Z";
const TEN_THIRTY = "2026-09-20T05:00:00.000Z";
const MONDAY_TEN = "2026-09-21T04:30:00.000Z";

/** One person takes it: the time they booked is gone from the free ones. */
const SOLO_DAYS = {
    timezone: "Asia/Kolkata",
    kind: "one",
    capacity: 1,
    days: [
        {
            date: "2026-09-20",
            open: true,
            starts: [start(NINE_THIRTY), start(TEN_THIRTY)],
        },
        { date: "2026-09-21", open: true, starts: [], whyNone: "full" },
    ],
};

const CLASS_PAGE: BookingPageData = {
    ...PAGE,
    services: [
        {
            id: "svc_spin",
            name: "Spin class",
            description: null,
            durationMinutes: 45,
            kind: "class",
            capacity: 10,
            priceCents: 50_000,
            currency: "INR",
            online: false,
            staff: ["Karan Mehta"],
        },
    ],
};

const CLASS_DAYS = {
    timezone: "Asia/Kolkata",
    kind: "class",
    capacity: 10,
    days: [
        {
            date: "2026-09-20",
            open: true,
            starts: [
                { ...start(NINE_THIRTY), placesLeft: 4 },
                { ...start(TEN_THIRTY), placesLeft: 4 },
            ],
        },
    ],
};

const ASHA: SignedInCustomer = { email: "asha@example.in", name: "Asha Rao" };

function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
    });
}

type Handler = (url: string, init?: RequestInit) => Response;
let calls: { url: string; init?: RequestInit }[];

function serve(handler: Handler = () => json(DAYS)) {
    calls = [];
    globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, init });
        return Promise.resolve(handler(url, init));
    }) as unknown as typeof fetch;
}

const booked = (over: Record<string, unknown> = {}) => ({
    reference: "bk_1",
    startAt: ELEVEN,
    endAt: "2026-09-20T06:30:00.000Z",
    serviceName: "Haircut",
    online: false,
    meetingUrl: null,
    state: "CONFIRMED",
    holdExpiresAt: null,
    payToken: null,
    ...over,
});

function own(...starts: OwnStart[]) {
    return vi.fn<OwnStartsFor>(() =>
        Promise.resolve({ ok: true, value: { starts } }),
    );
}

function account(over: Partial<BookingAccount> = {}): BookingAccount {
    return {
        customer: ASHA,
        options: {
            businessName: PAGE.businessName,
            phone: null,
            challenge: { required: false, siteKey: null },
        },
        signIn: {
            requestCode: vi.fn(() =>
                Promise.resolve({ ok: true as const, resendAfterSeconds: 30 }),
            ),
            verifyCode: vi.fn(() =>
                Promise.resolve({ ok: true as const, customer: ASHA }),
            ),
        },
        book: async ({ serviceId, ...rest }: SignedInBookRequest) => {
            const res = await fetch(
                `${API}/signed-in/services/${serviceId}/book`,
                {
                    method: "POST",
                    body: JSON.stringify({ serviceId, ...rest }),
                },
            );
            return resultOf(
                res.status,
                await res.json().catch(() => null),
                isBookResult,
            );
        },
        signOut: vi.fn(() => Promise.resolve({ ok: true })),
        ...over,
    };
}

function draw(
    over: Partial<BookingAccount> = {},
    page: BookingPageData = PAGE,
) {
    return render(
        <BookingFlow
            siteId="site_1"
            page={page}
            apiUrl={API}
            account={account(over)}
        />,
    );
}

/** The step's one filled button. */
const action = () => {
    const found = screen
        .getAllByRole("button")
        .find((b) => b.hasAttribute("data-booking-action"));
    if (!found) throw new Error("the step has no button");
    return found;
};
const stepNow = () => new URLSearchParams(window.location.search).get("step");

/** Picks a service and presses on until When shows its days. */
async function toWhen(name: RegExp) {
    fireEvent.click(screen.getByRole("radio", { name }));
    fireEvent.click(action());
    await waitFor(() => expect(stepNow()).toMatch(/^(who|when)$/));
    if (stepNow() === "who") fireEvent.click(action());
    await waitFor(() => expect(stepNow()).toBe("when"));
}

async function openTimes() {
    await toWhen(/Haircut/);
    await pressDay();
}

/** From a time picked, on through Your details to how to pay. */
async function toPay() {
    fireEvent.click(action());
    await waitFor(() => expect(stepNow()).toBe("details"));
    await screen.findByText(/^Booking as/);
    fireEvent.click(action());
    await waitFor(() => expect(stepNow()).toBe("pay"));
}

const realFetch = globalThis.fetch;
beforeEach(() => {
    window.sessionStorage.clear();
    window.matchMedia = vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
    globalThis.fetch = realFetch;
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/");
});

describe("already booked (KTD-9)", () => {
    it("marks their 10:00 booking and keeps the rest open", async () => {
        serve();
        const ownStarts = own({
            startAt: TEN,
            endAt: ELEVEN,
            state: "CONFIRMED",
        });
        draw({ ownStarts });
        await openTimes();
        const ten = await screen.findByRole("radio", {
            name: "10:00 am with Karan Mehta: You're booked",
        });
        expect(ten).toBeDisabled();
        expect(ten).toHaveTextContent("You're booked");
        expect(
            screen.getByRole("radio", { name: "11:00 am with Karan Mehta" }),
        ).toBeEnabled();
        // Over the days on show, midnight to midnight in the business's
        // zone, for this service.
        expect(ownStarts).toHaveBeenCalledWith({
            serviceId: "svc_cut",
            from: "2026-09-16T18:30:00.000Z",
            to: "2026-09-21T18:30:00.000Z",
        });
    });

    it("puts back a single-staff time they booked, no longer offered, in its place", async () => {
        serve(() => json(SOLO_DAYS));
        draw({
            ownStarts: own({ startAt: TEN, endAt: ELEVEN, state: "CONFIRMED" }),
        });
        await openTimes();
        const ten = await screen.findByRole("radio", {
            name: "10:00 am: You're booked",
        });
        expect(ten).toBeDisabled();
        const morning = screen.getByRole("radiogroup", { name: "Morning" });
        expect(
            within(morning)
                .getAllByRole("radio")
                .map((r) => r.getAttribute("aria-label")),
        ).toEqual([
            "9:30 am with Karan Mehta",
            "10:00 am: You're booked",
            "10:30 am with Karan Mehta",
        ]);
        // The count is only what can still be chosen.
        expect(screen.getByText(/^2 times free/)).toBeInTheDocument();
    });

    it("puts back a held one as Held for you", async () => {
        serve(() => json(SOLO_DAYS));
        draw({
            ownStarts: own({ startAt: TEN, endAt: ELEVEN, state: "HELD" }),
        });
        await openTimes();
        expect(
            await screen.findByRole("radio", {
                name: "10:00 am: Held for you",
            }),
        ).toBeDisabled();
    });

    it("lets them see a day whose only time is theirs, never Full", async () => {
        serve(() => json(SOLO_DAYS));
        draw({
            ownStarts: own({
                startAt: MONDAY_TEN,
                endAt: "2026-09-21T05:30:00.000Z",
                state: "CONFIRMED",
            }),
        });
        await toWhen(/Haircut/);
        const monday = await screen.findByRole("radio", {
            name: "Mon 21 Sep: you're booked",
        });
        expect(monday).toBeEnabled();
        expect(monday).toHaveTextContent("Booked");
        fireEvent.click(monday);
        expect(
            await screen.findByRole("radio", {
                name: "10:00 am: You're booked",
            }),
        ).toBeDisabled();
        expect(screen.getByText("No other times free")).toBeInTheDocument();
    });

    it("puts a class they booked, now full to others, back in the list", async () => {
        serve(() => json(CLASS_DAYS));
        draw(
            {
                ownStarts: own({
                    startAt: TEN,
                    endAt: ELEVEN,
                    state: "CONFIRMED",
                }),
            },
            CLASS_PAGE,
        );
        await toWhen(/Spin class/);
        await screen.findByText("You're booked");
        const list = screen.getByRole("radiogroup", { name: "Class" });
        const rows = within(list).getAllByRole("radio");
        expect(rows.map((r) => r.textContent)).toEqual([
            expect.stringMatching(/9:30.*4 places left/),
            expect.stringMatching(/10:00.*You're booked/),
            expect.stringMatching(/10:30.*4 places left/),
        ]);
        expect(rows[1]).toBeDisabled();
    });

    it("says Held for you for a live pay-now hold", async () => {
        serve();
        draw({
            ownStarts: own({ startAt: TEN, endAt: ELEVEN, state: "HELD" }),
        });
        await openTimes();
        expect(
            await screen.findByRole("radio", {
                name: "10:00 am with Karan Mehta: Held for you",
            }),
        ).toBeDisabled();
    });

    it("asks nothing and marks nothing when signed out", async () => {
        serve();
        const ownStarts = own({
            startAt: TEN,
            endAt: ELEVEN,
            state: "CONFIRMED",
        });
        draw({ ownStarts, customer: null });
        await openTimes();
        expect(
            await screen.findByRole("radio", {
                name: "10:00 am with Karan Mehta",
            }),
        ).toBeEnabled();
        expect(ownStarts).not.toHaveBeenCalled();
    });

    it.each([
        [
            "is turned away as too many",
            { ok: false, status: 429, message: "busy" },
        ],
        ["fails", { ok: false, status: 0, message: "offline" }],
    ] as const)("marks nothing when the read %s", async (_why, answer) => {
        serve();
        const ownStarts = vi.fn<OwnStartsFor>(() =>
            Promise.resolve(answer as Result<OwnStarts>),
        );
        draw({ ownStarts });
        await openTimes();
        await waitFor(() => expect(ownStarts).toHaveBeenCalled());
        expect(
            screen.getByRole("radio", { name: "10:00 am with Karan Mehta" }),
        ).toBeEnabled();
        expect(document.body.textContent).not.toMatch(/You're booked/);
    });

    it("marks nothing when the read throws", async () => {
        serve();
        const ownStarts = vi.fn<OwnStartsFor>(() =>
            Promise.reject(new Error("gone")),
        );
        draw({ ownStarts });
        await openTimes();
        await waitFor(() => expect(ownStarts).toHaveBeenCalled());
        expect(
            screen.getByRole("radio", { name: "10:00 am with Karan Mehta" }),
        ).toBeEnabled();
    });

    it("marks it in a look's flow too", async () => {
        serve();
        window.history.replaceState(
            null,
            "",
            "/book?service=svc_cut&step=when",
        );
        render(
            <BookingFlow
                siteId="site_1"
                page={PAGE}
                apiUrl={API}
                account={account({
                    ownStarts: own({
                        startAt: TEN,
                        endAt: ELEVEN,
                        state: "CONFIRMED",
                    }),
                })}
                look="quiet"
                initialServiceId="svc_cut"
                initialStep="when"
            />,
        );
        fireEvent.click(
            await screen.findByRole("radio", {
                name: "Sun 20 Sep: 2 times free",
            }),
        );
        expect(
            await screen.findByRole("radio", {
                name: "10:00 am with Karan Mehta: You're booked",
            }),
        ).toBeDisabled();
    });
});

describe("a day says why it has nothing (KTD-10)", () => {
    it("reads Closed, Full or No times from the reason", async () => {
        serve();
        draw();
        await toWhen(/Haircut/);
        expect(
            await screen.findByRole("radio", { name: "Thu 17 Sep: no times" }),
        ).toBeDisabled();
        expect(
            screen.getByRole("radio", { name: "Fri 18 Sep: full" }),
        ).toHaveTextContent("Full");
        expect(
            screen.getByRole("radio", { name: "Sat 19 Sep: closed" }),
        ).toHaveTextContent("Closed");
        expect(
            screen.getByRole("radio", { name: "Mon 21 Sep: no times" }),
        ).toHaveTextContent("No times");
    });
});

describe("the business's pay-in-person words (KTD-11)", () => {
    it("says at the salon in the pay option, the summary, the button and Done", async () => {
        serve((url) =>
            url.endsWith("/days") ? json(DAYS) : json(booked(), 201),
        );
        draw({}, SALON);
        await openTimes();
        fireEvent.click(
            await screen.findByRole("radio", {
                name: "11:00 am with Karan Mehta",
            }),
        );
        await toPay();
        fireEvent.click(
            screen.getByRole("radio", { name: /Pay at the salon/ }),
        );
        expect(
            screen.getByRole("complementary", { name: "Your booking" }),
        ).toHaveTextContent("Pay at the salon");
        expect(action()).toHaveTextContent("Confirm booking");
        fireEvent.click(action());
        await screen.findByRole("heading", { name: /^You're booked/ });
        expect(document.body.textContent).toMatch(/at the salon/);
        expect(document.body.textContent).not.toMatch(/at the desk/);
    });

    it("offers to book it to pay at the salon when paying online fails", async () => {
        serve((url) => {
            if (url.endsWith("/days")) return json(DAYS);
            if (url.endsWith("/payment-intent")) return json({}, 500);
            return json(
                booked({
                    state: "HELD",
                    holdExpiresAt: "2026-09-18T04:15:00.000Z",
                    payToken: "tok_1",
                }),
                201,
            );
        });
        draw({}, SALON);
        await openTimes();
        fireEvent.click(
            await screen.findByRole("radio", {
                name: "11:00 am with Karan Mehta",
            }),
        );
        await toPay();
        fireEvent.click(screen.getByRole("radio", { name: /Pay ₹1,200 now/ }));
        expect(action()).toHaveTextContent("Pay ₹1,200 and book");
        fireEvent.click(action());
        expect(
            await screen.findByRole("button", {
                name: "Pay at the salon instead",
            }),
        ).toBeInTheDocument();
        expect(document.body.textContent).not.toMatch(/at the desk/);
    });

    it("says at the desk when the API names no place", async () => {
        serve();
        draw();
        await openTimes();
        fireEvent.click(
            await screen.findByRole("radio", {
                name: "11:00 am with Karan Mehta",
            }),
        );
        await toPay();
        expect(
            screen.getByRole("radio", { name: /Pay at the desk/ }),
        ).toBeInTheDocument();
    });
});

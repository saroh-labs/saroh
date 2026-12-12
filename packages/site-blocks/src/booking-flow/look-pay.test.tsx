import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SignedInCustomer } from "../account/api";
import type { SignedInBookRequest } from "./api";
import { resultOf } from "./api";
import type { BookingAccount } from "./booking-flow";
import BookingFlow from "./booking-flow";
import type { CheckoutOutcome, CheckoutRequest } from "./checkout";
import type { BookingPageData } from "./model";
import { isBookResult } from "./model";

/**
 * Paying now in a look (DEC-172, plan U10): the pay step's button carries
 * the price; paying holds the time; what the screen says is only what is
 * known — the window open, didn't go through, waiting for it to come
 * through — and the same hold and watch as Classic.
 */

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => "/book",
}));

const checkouts = vi.hoisted(() => ({
    opened: [] as {
        request: CheckoutRequest;
        answer: (outcome: CheckoutOutcome) => void;
        closed: boolean;
    }[],
}));
vi.mock("./checkout", () => ({
    openProviderCheckout: (request: CheckoutRequest) => {
        let answer: (outcome: CheckoutOutcome) => void = () => undefined;
        const outcome = new Promise<CheckoutOutcome>((resolve) => {
            answer = resolve;
        });
        const made = { request, answer, closed: false };
        checkouts.opened.push(made);
        return {
            outcome,
            close: () => {
                made.closed = true;
            },
        };
    },
}));

const API = "https://api.test";
const EIGHT = "2026-10-22T02:30:00.000Z";

const PAGE: BookingPageData = {
    businessName: "Prana Yoga",
    open: true,
    timezone: "Asia/Kolkata",
    payOnline: true,
    rules: { bookAheadDays: 21, latestBookingMinutes: 60, freeCancelHours: 6 },
    services: [
        {
            id: "svc_private",
            name: "Private session",
            description: null,
            durationMinutes: 60,
            kind: "one",
            capacity: 1,
            priceCents: 250_000,
            currency: "INR",
            online: false,
            staff: ["Meera Iyer"],
        },
    ],
};

const ASHA: SignedInCustomer = {
    email: "asha.kumar@example.com",
    name: "Asha Kumar",
};

function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
    });
}

function serve() {
    globalThis.fetch = vi.fn((url: string) => {
        if (url.includes("/days")) {
            return Promise.resolve(
                json({
                    timezone: "Asia/Kolkata",
                    kind: "one",
                    capacity: 1,
                    days: [
                        {
                            date: "2026-10-22",
                            open: true,
                            starts: [
                                {
                                    startAt: EIGHT,
                                    endAt: "2026-10-22T03:30:00.000Z",
                                    staffId: null,
                                    staffName: null,
                                    placesLeft: null,
                                },
                            ],
                        },
                    ],
                }),
            );
        }
        if (url.endsWith("/book")) {
            return Promise.resolve(
                json(
                    {
                        reference: "PY-1",
                        startAt: EIGHT,
                        endAt: "2026-10-22T03:30:00.000Z",
                        serviceName: "Private session",
                        online: false,
                        meetingUrl: null,
                        state: "HELD",
                        holdExpiresAt: "2026-10-20T10:15:00.000Z",
                        payToken: "tok_1",
                    },
                    201,
                ),
            );
        }
        if (url.endsWith("/payment-intent")) {
            return Promise.resolve(
                json({
                    paymentIntentId: "pi_1",
                    provider: "RAZORPAY",
                    providerIntentId: "order_1",
                    amountCents: 250_000,
                    currency: "INR",
                    publicKey: "rzp_test_public",
                    clientParams: { razorpayOrderId: "order_1" },
                }),
            );
        }
        return Promise.resolve(json({ state: "HELD", holdExpiresAt: null }));
    }) as unknown as typeof fetch;
}

function account(): BookingAccount {
    return {
        customer: ASHA,
        options: {
            businessName: "Prana Yoga",
            phone: null,
            challenge: { required: false, siteKey: null },
        },
        signIn: {
            requestCode: vi.fn(),
            verifyCode: vi.fn(),
        },
        book: async ({ serviceId, ...rest }: SignedInBookRequest) => {
            const res = await fetch(`${API}/signed-in/${serviceId}/book`, {
                method: "POST",
                body: JSON.stringify({ serviceId, ...rest }),
            });
            const body: unknown = await res.json().catch(() => null);
            return resultOf(res.status, body, isBookResult);
        },
        signOut: vi.fn(() => Promise.resolve({ ok: true })),
    };
}

const realFetch = globalThis.fetch;
beforeEach(() => {
    checkouts.opened = [];
    serve();
    window.history.replaceState(
        null,
        "",
        "/book?service=svc_private&date=2026-10-22&start=08:00&step=details",
    );
});
afterEach(() => {
    globalThis.fetch = realFetch;
});

const action = () =>
    screen
        .getAllByRole("button")
        .find((b) => b.hasAttribute("data-booking-action")) ?? document.body;

describe.each([undefined, "quiet"] as const)("paying now, under %s", (look) => {
    it("puts the price on the button, holds the time and says only what is known", async () => {
        render(
            <BookingFlow
                siteId="site_1"
                page={PAGE}
                apiUrl={API}
                account={account()}
                look={look}
                initialServiceId="svc_private"
                initialDate="2026-10-22"
                initialStart="08:00"
                initialStep="details"
            />,
        );
        await screen.findByText("Booking as Asha Kumar");
        // The time is chosen once its day is read.
        await waitFor(() =>
            expect(action()).not.toHaveAttribute("aria-disabled"),
        );
        fireEvent.click(action());
        await waitFor(() =>
            expect(
                new URLSearchParams(window.location.search).get("step"),
            ).toBe("pay"),
        );
        fireEvent.click(screen.getByRole("radio", { name: /Pay ₹2,500 now/ }));
        expect(action()).toHaveTextContent("Pay ₹2,500 and book");
        expect(
            screen.getByText(/We hold 8:00 am for you for a short time/),
        ).toBeVisible();

        await act(async () => {
            fireEvent.click(action());
            await Promise.resolve();
        });
        expect(
            await screen.findByRole("heading", {
                name: "Pay in the payment window",
            }),
        ).toBeVisible();
        await waitFor(() => expect(checkouts.opened).toHaveLength(1));

        await act(async () => {
            checkouts.opened[0]?.answer("failed");
            await Promise.resolve();
        });
        expect(
            await screen.findByRole("heading", {
                name: "The payment didn't go through",
            }),
        ).toBeVisible();
        expect(
            screen.getByRole("button", { name: "Try again · Pay ₹2,500" }),
        ).toBeVisible();
        expect(
            screen.getByRole("button", { name: "Pay at the desk instead" }),
        ).toBeVisible();

        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Try again · Pay ₹2,500" }),
            );
            await Promise.resolve();
        });
        await act(async () => {
            checkouts.opened[1]?.answer("paid");
            await Promise.resolve();
        });
        expect(
            await screen.findByRole("heading", {
                name: "Waiting for your payment to come through",
            }),
        ).toBeVisible();
        expect(screen.queryByRole("button", { name: /Try again/ })).toBeNull();
    });
});

/**
 * What Classic's own suite pinned about paying (`booking-flow.test.tsx`,
 * deleted with its page in U18), through board C: the hold watched until
 * it confirms or runs out, the provider's window and its answers, the desk
 * after a payment that can't start (K-2, #508's keys), a deposit, the ways
 * a business takes payment (DEC-088/089), visits (E10) and GST.
 */
describe.each([undefined, "quiet"] as const)(
    "paying, as Classic's page did, under %s",
    (look) => {
        const HANDOFF = {
            paymentIntentId: "pi_1",
            provider: "RAZORPAY",
            providerIntentId: "order_1",
            amountCents: 250_000,
            currency: "INR",
            publicKey: "rzp_test_public",
            clientParams: { razorpayOrderId: "order_1" },
        };
        const BOOKED = {
            reference: "PY-1",
            startAt: EIGHT,
            endAt: "2026-10-22T03:30:00.000Z",
            serviceName: "Private session",
            online: false,
            meetingUrl: null,
            state: "CONFIRMED",
            holdExpiresAt: null,
            payToken: null,
        };
        const HELD = {
            ...BOOKED,
            state: "HELD",
            holdExpiresAt: "2026-10-20T10:15:00.000Z",
            payToken: "tok_1",
        };
        const TWO = {
            timezone: "Asia/Kolkata",
            kind: "one",
            capacity: 1,
            days: [
                {
                    date: "2026-10-22",
                    open: true,
                    starts: [EIGHT, "2026-10-22T03:30:00.000Z"].map(
                        (startAt) => ({
                            startAt,
                            endAt: "2026-10-22T04:30:00.000Z",
                            staffId: null,
                            staffName: null,
                            placesLeft: null,
                        }),
                    ),
                },
            ],
        };

        interface Serving {
            hold: { state: string };
            intent: () => Response;
            release: () => Response;
            book: (body: Record<string, unknown>) => Response;
        }
        let serving: Serving;
        let calls: { url: string; body: Record<string, unknown> }[];
        beforeEach(() => {
            window.sessionStorage.clear();
            calls = [];
            serving = {
                hold: { state: "HELD" },
                intent: () => json(HANDOFF),
                release: () => {
                    serving.hold.state = "RELEASED";
                    return json({ state: "RELEASED", holdExpiresAt: null });
                },
                book: (body) => json(body.pay === "DESK" ? BOOKED : HELD, 201),
            };
            globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
                const body =
                    typeof init?.body === "string"
                        ? (JSON.parse(init.body) as Record<string, unknown>)
                        : {};
                calls.push({ url, body });
                if (url.includes("/days")) return Promise.resolve(json(TWO));
                if (url.endsWith("/book"))
                    return Promise.resolve(serving.book(body));
                if (url.endsWith("/payment-intent"))
                    return Promise.resolve(serving.intent());
                if (url.endsWith("/release"))
                    return Promise.resolve(serving.release());
                return Promise.resolve(
                    json({ state: serving.hold.state, holdExpiresAt: null }),
                );
            }) as unknown as typeof fetch;
        });
        afterEach(() => {
            vi.useRealTimers();
            window.sessionStorage.clear();
        });

        const books = () => calls.filter((c) => c.url.endsWith("/book"));
        const releases = () => calls.filter((c) => c.url.endsWith("/release"));
        const intents = () =>
            calls.filter((c) => c.url.endsWith("/payment-intent"));
        const step = () =>
            new URLSearchParams(window.location.search).get("step");
        const press = async () => {
            await act(async () => {
                fireEvent.click(action());
                await Promise.resolve();
            });
        };
        const answer = async (outcome: CheckoutOutcome, nth = 0) => {
            await act(async () => {
                checkouts.opened[nth]?.answer(outcome);
                await Promise.resolve();
            });
        };
        const poll = async () => {
            await act(async () => {
                await vi.advanceTimersByTimeAsync(4_500);
            });
        };

        /** Signed in, on How would you like to pay?, for this page. */
        async function toPay(page: BookingPageData = PAGE) {
            await toDetails(page);
            fireEvent.click(action());
            await waitFor(() => expect(step()).toBe("pay"));
        }
        /** On Your details, signed in, its button live. */
        async function toDetails(page: BookingPageData = PAGE) {
            render(
                <BookingFlow
                    siteId="site_1"
                    page={page}
                    apiUrl={API}
                    account={account()}
                    look={look}
                    initialServiceId="svc_private"
                    initialDate="2026-10-22"
                    initialStart="08:00"
                    initialStep="details"
                />,
            );
            await screen.findByText("Booking as Asha Kumar");
            await waitFor(() =>
                expect(action()).not.toHaveAttribute("aria-disabled"),
            );
        }
        /** Pay now pressed, the window opened. */
        async function paying() {
            await toPay();
            fireEvent.click(
                screen.getByRole("radio", { name: /Pay ₹2,500 now/ }),
            );
            vi.useFakeTimers({ shouldAdvanceTime: true });
            await press();
            await waitFor(() => expect(checkouts.opened.length).toBe(1));
        }
        const booked = () =>
            screen.findByRole("heading", { name: "You're booked, Asha." });
        const ranOut = () =>
            screen.findByRole("heading", {
                name: "The time held for you ran out",
            });

        it("offers paying online naming no methods, and pays on the hold's token for the business's booker", async () => {
            await toPay();
            expect(
                screen.getByRole("radio", { name: /Pay ₹2,500 now/ }),
            ).toBeVisible();
            expect(
                screen.getByRole("radio", { name: /Pay at the desk/ }),
            ).toBeVisible();
            expect(screen.queryByText(/UPI|netbanking/i)).toBeNull();
            fireEvent.click(
                screen.getByRole("radio", { name: /Pay ₹2,500 now/ }),
            );
            vi.useFakeTimers({ shouldAdvanceTime: true });
            await press();
            await waitFor(() => expect(checkouts.opened.length).toBe(1));
            expect(intents()[0]?.url).toBe(
                `${API}/public/invoices/tok_1/payment-intent`,
            );
            expect(intents()[0]?.body).not.toHaveProperty("amount");
            const { request } = checkouts.opened[0];
            expect(request.handoff).toMatchObject({
                providerIntentId: "order_1",
                amountCents: 250_000,
            });
            expect(request.business).toBe("Prana Yoga");
            expect(request.booker).toMatchObject({
                name: "Asha Kumar",
                email: "asha.kumar@example.com",
            });
            expect(request.apiUrl).toBe(API);
        });

        it("waits for the hold, never guessing, and confirms when it does", async () => {
            await paying();
            await answer("paid");
            await poll();
            expect(
                screen.getByRole("heading", {
                    name: "Waiting for your payment to come through",
                }),
            ).toBeVisible();
            serving.hold.state = "CONFIRMED";
            await poll();
            expect(await booked()).toBeVisible();
            expect(screen.getByText("Paid ₹2,500 online.")).toBeVisible();
            expect(intents()).toHaveLength(1);
        });

        it("moves on as soon as the window's return has settled it, without waiting for the next poll (P1)", async () => {
            await paying();
            const reads = () =>
                calls.filter((c) => c.url.includes("/public/services/holds/"))
                    .length;
            const before = reads();
            serving.hold.state = "CONFIRMED";
            await answer("paid");
            expect(await booked()).toBeVisible();
            expect(reads()).toBe(before + 1);
        });

        it("the provider refuses: keeps the hold and tries again on the same payment", async () => {
            await paying();
            await answer("failed");
            expect(releases()).toHaveLength(0);
            await act(async () => {
                fireEvent.click(
                    screen.getByRole("button", {
                        name: "Try again · Pay ₹2,500",
                    }),
                );
                await Promise.resolve();
            });
            await waitFor(() => expect(checkouts.opened).toHaveLength(2));
            expect(checkouts.opened[1]?.request.handoff.providerIntentId).toBe(
                "order_1",
            );
            expect(intents()).toHaveLength(1);
        });

        it("a window closed before paying can be opened again", async () => {
            await paying();
            await answer("closed");
            expect(
                screen.getByRole("heading", {
                    name: "The payment window was closed",
                }),
            ).toBeVisible();
            await act(async () => {
                fireEvent.click(
                    screen.getByRole("button", { name: /Pay ₹2,500/ }),
                );
                await Promise.resolve();
            });
            await waitFor(() => expect(checkouts.opened).toHaveLength(2));
        });

        it("a window that can't open says so, and offers another try", async () => {
            await paying();
            await answer("unavailable");
            expect(
                screen.getByRole("heading", {
                    name: "We couldn't open the payment window",
                }),
            ).toBeVisible();
            await act(async () => {
                fireEvent.click(
                    screen.getByRole("button", { name: /Pay ₹2,500/ }),
                );
                await Promise.resolve();
            });
            await waitFor(() => expect(checkouts.opened).toHaveLength(2));
        });

        it("the hold runs out mid-payment: the window closes, nothing was charged, and a late answer changes nothing", async () => {
            await paying();
            serving.hold.state = "RELEASED";
            await poll();
            expect(await ranOut()).toBeVisible();
            expect(screen.getByText(/Nothing was charged\./)).toBeVisible();
            expect(checkouts.opened[0]?.closed).toBe(true);
            await answer("paid");
            expect(await ranOut()).toBeVisible();
        });

        it("the hold runs out after the window took the money: never says nothing was charged", async () => {
            await paying();
            await answer("paid");
            serving.hold.state = "RELEASED";
            await poll();
            expect(await ranOut()).toBeVisible();
            expect(
                screen.getByText(/If money left your account/),
            ).toBeVisible();
            expect(screen.queryByText(/Nothing was charged/)).toBeNull();
        });

        it("a payment that can't start: the desk, once the hold is let go, on a key kept for a retry (#508)", async () => {
            serving.intent = () => json({}, 500);
            let deskAnswers = 0;
            serving.book = (body) => {
                if (body.pay !== "DESK") return json(HELD, 201);
                deskAnswers += 1;
                return deskAnswers === 1 ? json({}, 502) : json(BOOKED, 201);
            };
            await toPay();
            fireEvent.click(
                screen.getByRole("radio", { name: /Pay ₹2,500 now/ }),
            );
            await press();
            expect(
                await screen.findByRole("heading", {
                    name: "We couldn't start the payment",
                }),
            ).toBeVisible();
            const desk = screen.getByRole("button", {
                name: "Pay at the desk instead",
            });
            await act(async () => {
                fireEvent.click(desk);
                fireEvent.click(desk);
                await Promise.resolve();
            });
            expect(
                await screen.findByText(
                    "Something went wrong on our side. Please try again.",
                ),
            ).toBeVisible();
            const deskKeys = () =>
                books()
                    .filter((c) => c.body.pay === "DESK")
                    .map((c) => c.body.idempotencyKey);
            expect(releases()).toHaveLength(1);
            expect(deskKeys()).toHaveLength(1);
            await press();
            expect(await booked()).toBeVisible();
            expect(deskKeys()).toHaveLength(2);
            expect(deskKeys()[1]).toBe(deskKeys()[0]);
        });

        it("stays with the hold when letting it go fails, and books nothing at the desk (K-2)", async () => {
            serving.intent = () => json({}, 500);
            serving.release = () => json({}, 500);
            await toPay();
            fireEvent.click(
                screen.getByRole("radio", { name: /Pay ₹2,500 now/ }),
            );
            await press();
            await act(async () => {
                fireEvent.click(
                    await screen.findByRole("button", {
                        name: "Pay at the desk instead",
                    }),
                );
                await Promise.resolve();
            });
            await waitFor(() => expect(releases()).toHaveLength(1));
            expect(
                await screen.findByText(
                    "Something went wrong on our side. Please try again.",
                ),
            ).toBeVisible();
            expect(
                screen.getByRole("button", { name: "Pay at the desk instead" }),
            ).toBeVisible();
            expect(books().filter((c) => c.body.pay === "DESK")).toHaveLength(
                0,
            );
        });

        it("a hold paid just before it was let go is booked and paid, not booked again (K-2)", async () => {
            serving.intent = () => json({}, 500);
            serving.release = () =>
                json({ state: "CONFIRMED", holdExpiresAt: null });
            await toPay();
            fireEvent.click(
                screen.getByRole("radio", { name: /Pay ₹2,500 now/ }),
            );
            await press();
            await act(async () => {
                fireEvent.click(
                    await screen.findByRole("button", {
                        name: "Pay at the desk instead",
                    }),
                );
                await Promise.resolve();
            });
            expect(
                await screen.findByRole("heading", { name: /You're booked/ }),
            ).toBeVisible();
            expect(books().filter((c) => c.body.pay === "DESK")).toHaveLength(
                0,
            );
        });

        it("another way of paying or another time after a failed try sends a new key; the same choice keeps it", async () => {
            serving.book = () => json({}, 502);
            await toPay();
            const keys = () => books().map((c) => c.body.idempotencyKey);
            const tryIt = async () => {
                const before = keys().length;
                await press();
                await waitFor(() => expect(keys()).toHaveLength(before + 1));
                await screen.findByText(
                    "Something went wrong on our side. Please try again.",
                );
            };
            expect(
                screen.getByRole("radio", { name: /Pay ₹2,500 now/ }),
            ).toHaveAttribute("aria-checked", "true");
            await tryIt();
            await tryIt();
            fireEvent.click(
                screen.getByRole("radio", { name: /Pay at the desk/ }),
            );
            await tryIt();
            fireEvent.click(
                screen.getAllByRole("button", { name: /^Change when/ })[0],
            );
            await waitFor(() => expect(step()).toBe("when"));
            fireEvent.click(
                await screen.findByRole("radio", { name: /9:00 am/ }),
            );
            fireEvent.click(action());
            await waitFor(() => expect(step()).toBe("details"));
            fireEvent.click(action());
            await waitFor(() => expect(step()).toBe("pay"));
            await tryIt();
            const [first, same, desk, later] = keys();
            expect(same).toBe(first);
            expect(desk).not.toBe(first);
            expect(later).not.toBe(desk);
        });

        it("no provider connected: no paying online, and no window opens", async () => {
            // One way to pay is said on Your details, not asked (audit 8 Dec).
            await toDetails({ ...PAGE, payOnline: false });
            expect(screen.queryByRole("radio")).toBeNull();
            expect(
                document.querySelector("[data-booking-one-pay]"),
            ).toHaveTextContent(/^Pay at the desk/);
            expect(action()).toHaveTextContent("Confirm booking");
            expect(checkouts.opened).toHaveLength(0);
        });
    },
);

/**
 * More of what Classic's suites pinned about money, through board C: a
 * pay-now hold through the browser's Back and Forward (U9), a deposit
 * (E8), the ways a business takes payment (DEC-088/089), a treatment of
 * several visits (E10) and GST.
 */
describe.each([undefined, "quiet"] as const)(
    "a hold, a deposit and the price, under %s",
    (look) => {
        const HELD = {
            reference: "PY-1",
            startAt: EIGHT,
            endAt: "2026-10-22T03:30:00.000Z",
            serviceName: "Private session",
            online: false,
            meetingUrl: null,
            state: "HELD",
            holdExpiresAt: "2026-10-20T10:15:00.000Z",
            payToken: "tok_1",
        };
        const TWO = {
            timezone: "Asia/Kolkata",
            kind: "one",
            capacity: 1,
            days: [
                {
                    date: "2026-10-22",
                    open: true,
                    starts: [EIGHT, "2026-10-22T03:30:00.000Z"].map(
                        (startAt) => ({
                            startAt,
                            endAt: "2026-10-22T04:30:00.000Z",
                            staffId: null,
                            staffName: null,
                            placesLeft: null,
                        }),
                    ),
                },
            ],
        };
        let hold: { state: string };
        let calls: { url: string; body: Record<string, unknown> }[];
        beforeEach(() => {
            window.sessionStorage.clear();
            calls = [];
            hold = { state: "HELD" };
            globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
                const body =
                    typeof init?.body === "string"
                        ? (JSON.parse(init.body) as Record<string, unknown>)
                        : {};
                calls.push({ url, body });
                if (url.includes("/days")) return Promise.resolve(json(TWO));
                if (url.endsWith("/book")) {
                    return Promise.resolve(
                        json(
                            body.pay === "DESK"
                                ? {
                                      ...HELD,
                                      state: "CONFIRMED",
                                      payToken: null,
                                  }
                                : { ...HELD, startAt: body.startAt },
                            201,
                        ),
                    );
                }
                if (url.endsWith("/payment-intent")) {
                    return Promise.resolve(
                        json({
                            paymentIntentId: "pi_1",
                            provider: "RAZORPAY",
                            providerIntentId: "order_1",
                            amountCents: 250_000,
                            currency: "INR",
                            publicKey: "rzp_test_public",
                            clientParams: { razorpayOrderId: "order_1" },
                        }),
                    );
                }
                if (url.endsWith("/release")) {
                    hold.state = "RELEASED";
                    return Promise.resolve(
                        json({ state: "RELEASED", holdExpiresAt: null }),
                    );
                }
                return Promise.resolve(
                    json({ state: hold.state, holdExpiresAt: null }),
                );
            }) as unknown as typeof fetch;
        });
        afterEach(() => {
            vi.useRealTimers();
            window.sessionStorage.clear();
        });

        const books = () => calls.filter((c) => c.url.endsWith("/book"));
        const releases = () => calls.filter((c) => c.url.endsWith("/release"));
        const step = () =>
            new URLSearchParams(window.location.search).get("step");
        const press = async () => {
            await act(async () => {
                fireEvent.click(action());
                await Promise.resolve();
            });
        };
        const traverse = async (go: () => void, to: string) => {
            await act(async () => {
                go();
                await waitFor(() => expect(step()).toBe(to));
            });
        };
        const priced = (
            over: Partial<BookingPageData["services"][number]>,
            page: Partial<BookingPageData> = {},
        ): BookingPageData => ({
            ...PAGE,
            ...page,
            services: [{ ...PAGE.services[0], ...over }],
        });

        async function toPay(
            page: BookingPageData = PAGE,
            account_ = account(),
        ) {
            await toDetails(page, account_);
            fireEvent.click(action());
            await waitFor(() => expect(step()).toBe("pay"));
        }
        /** On Your details, signed in, its button live. */
        async function toDetails(
            page: BookingPageData = PAGE,
            account_ = account(),
        ) {
            render(
                <BookingFlow
                    siteId="site_1"
                    page={page}
                    apiUrl={API}
                    account={account_}
                    look={look}
                    initialServiceId="svc_private"
                    initialDate="2026-10-22"
                    initialStart="08:00"
                    initialStep="details"
                />,
            );
            await screen.findByText("Booking as Asha Kumar");
            await waitFor(() =>
                expect(action()).not.toHaveAttribute("aria-disabled"),
            );
        }
        async function holding(account_ = account()) {
            await toPay(PAGE, account_);
            vi.useFakeTimers({ shouldAdvanceTime: true });
            await press();
            await waitFor(() => expect(checkouts.opened.length).toBe(1));
        }

        it("a step back keeps the hold and closes the window; Forward pays the same hold", async () => {
            await holding();
            await traverse(() => window.history.back(), "details");
            expect(
                await screen.findByRole("heading", { name: "Your details" }),
            ).toBeVisible();
            expect(releases()).toHaveLength(0);
            expect(checkouts.opened[0]?.closed).toBe(true);
            await traverse(() => window.history.forward(), "pay");
            await waitFor(() => expect(checkouts.opened.length).toBe(2));
            expect(checkouts.opened[1]?.request.handoff.providerIntentId).toBe(
                "order_1",
            );
            expect(books()).toHaveLength(1);
            expect(releases()).toHaveLength(0);
        });

        it("a step back stays on details when their own times read the hold back as theirs (KTD-9)", async () => {
            // Their own times, read afresh once the page draws again (a
            // refreshed session): the hold is among them once it is made.
            const ownAfterHold = () =>
                vi.fn(() =>
                    Promise.resolve({
                        ok: true as const,
                        value: {
                            starts:
                                books().length > 0
                                    ? [
                                          {
                                              startAt: EIGHT,
                                              endAt: HELD.endAt,
                                              state: "HELD" as const,
                                          },
                                      ]
                                    : [],
                        },
                    }),
                );
            const flow = (acc: BookingAccount) => (
                <BookingFlow
                    siteId="site_1"
                    page={PAGE}
                    apiUrl={API}
                    account={acc}
                    look={look}
                    initialServiceId="svc_private"
                    initialDate="2026-10-22"
                    initialStart="08:00"
                    initialStep="details"
                />
            );
            const first = { ...account(), ownStarts: ownAfterHold() };
            const view = render(flow(first));
            await screen.findByText("Booking as Asha Kumar");
            await waitFor(() =>
                expect(action()).not.toHaveAttribute("aria-disabled"),
            );
            fireEvent.click(action());
            await waitFor(() => expect(step()).toBe("pay"));
            vi.useFakeTimers({ shouldAdvanceTime: true });
            await press();
            await waitFor(() => expect(checkouts.opened.length).toBe(1));

            const again = { ...first, ownStarts: ownAfterHold() };
            view.rerender(flow(again));
            await waitFor(() => expect(again.ownStarts).toHaveBeenCalled());
            await act(async () => {
                await again.ownStarts.mock.results[0]?.value;
            });

            await traverse(() => window.history.back(), "details");
            expect(
                await screen.findByRole("heading", { name: "Your details" }),
            ).toBeVisible();
            await act(async () => {
                await new Promise((r) => setTimeout(r, 20));
            });
            expect(step()).toBe("details");
            expect(releases()).toHaveLength(0);
            await traverse(() => window.history.forward(), "pay");
            expect(books()).toHaveLength(1);
        });

        it("the same choice booked again after Back goes back to paying it, booking nothing new", async () => {
            await holding();
            await traverse(() => window.history.back(), "details");
            fireEvent.click(action());
            await waitFor(() => expect(step()).toBe("pay"));
            await press();
            await waitFor(() => expect(checkouts.opened.length).toBe(2));
            expect(books()).toHaveLength(1);
        });

        it("another time after Back lets the kept hold go before booking it", async () => {
            await holding();
            await traverse(() => window.history.back(), "details");
            fireEvent.click(
                screen.getAllByRole("button", { name: /^Change when/ })[0],
            );
            await waitFor(() => expect(step()).toBe("when"));
            fireEvent.click(
                await screen.findByRole("radio", { name: /9:00 am/ }),
            );
            fireEvent.click(action());
            await waitFor(() => expect(step()).toBe("details"));
            fireEvent.click(action());
            await waitFor(() => expect(step()).toBe("pay"));
            await press();
            await waitFor(() => expect(books()).toHaveLength(2));
            expect(releases()).toHaveLength(1);
            expect(hold.state).toBe("RELEASED");
        });

        it("'Not you?' after Back lets their hold go, so no one else pays for it", async () => {
            await holding();
            await traverse(() => window.history.back(), "details");
            await act(async () => {
                fireEvent.click(
                    screen.getByRole("button", { name: "Not you?" }),
                );
                await Promise.resolve();
            });
            await waitFor(() => expect(releases()).toHaveLength(1));
            expect(await screen.findByLabelText("Email")).toBeVisible();
        });

        it("a payment the window took while they were Back a step still books it", async () => {
            await holding();
            await traverse(() => window.history.back(), "details");
            hold.state = "CONFIRMED";
            await act(async () => {
                await vi.advanceTimersByTimeAsync(4_500);
            });
            expect(
                await screen.findByRole("heading", {
                    name: "You're booked, Asha.",
                }),
            ).toBeVisible();
            await waitFor(() => expect(step()).toBe("done"));
            expect(new URLSearchParams(window.location.search).get("ref")).toBe(
                "PY-1",
            );
        });

        it("a deposit: the deposit or the full price, never the desk; pays DEPOSIT with no amount, and confirms the rest due", async () => {
            await toPay(priced({ depositCents: 125_000 }));
            expect(
                screen.getByRole("radio", { name: /^Pay ₹1,250 deposit now/ }),
            ).toHaveAttribute("aria-checked", "true");
            expect(
                screen.getByRole("radio", { name: /^Pay the full ₹2,500 now/ }),
            ).toBeVisible();
            expect(
                screen.queryByRole("radio", { name: /at the desk/ }),
            ).toBeNull();
            expect(action()).toHaveTextContent("Pay ₹1,250 and book");
            vi.useFakeTimers({ shouldAdvanceTime: true });
            await press();
            await waitFor(() => expect(checkouts.opened.length).toBe(1));
            expect(books()[0]?.body.pay).toBe("DEPOSIT");
            expect(books()[0]?.body).not.toHaveProperty("amount");
            hold.state = "CONFIRMED";
            await act(async () => {
                await vi.advanceTimersByTimeAsync(4_500);
            });
            expect(
                await screen.findByText(
                    "Paid a ₹1,250 deposit. The rest (₹1,250) is paid at Prana Yoga.",
                ),
            ).toBeVisible();
        });

        it("a full-price deposit is paying now, with no other way", async () => {
            await toDetails(priced({ depositCents: 250_000 }));
            expect(screen.queryByRole("radiogroup")).toBeNull();
            expect(
                document.querySelector("[data-booking-one-pay]"),
            ).toHaveTextContent(/^Pay ₹2,500 now/);
            expect(action()).toHaveTextContent("Pay ₹2,500 and book");
        });

        it("a deposit the business can't take online is booked to pay at the desk, never a deposit (DEC-089)", async () => {
            await toDetails(
                priced({ depositCents: 125_000 }, { payOnline: false }),
            );
            expect(document.body.textContent).not.toMatch(/deposit/i);
            expect(document.body.textContent).not.toMatch(/Get in touch/);
            await press();
            await screen.findByRole("heading", { name: /^You're booked/ });
            expect(books()[0]?.body).toMatchObject({ pay: "DESK" });
        });

        it.each([
            ["ONLINE", /^Pay ₹2,500 now/],
            ["DESK", /^Pay at the desk/],
        ] as const)(
            "a business that takes payment %s only offers that alone (DEC-088)",
            async (bookingPayment, only) => {
                await toDetails({
                    ...PAGE,
                    rules: { ...PAGE.rules, bookingPayment },
                });
                // Said on Your details, with nothing to choose.
                expect(screen.queryByRole("radiogroup")).toBeNull();
                expect(
                    document.querySelector("[data-booking-one-pay]"),
                ).toHaveTextContent(only);
            },
        );

        it.each([
            [
                {},
                "Prana Yoga can't take payment online right now. Get in touch with them to book.",
            ],
            [
                { depositCents: 125_000 },
                "Prana Yoga can't take the deposit online right now. Get in touch with them to book.",
            ],
        ])(
            "online only with no provider: get in touch, and nothing booked (%o)",
            async (over, words) => {
                render(
                    <BookingFlow
                        siteId="site_1"
                        page={priced(over, {
                            payOnline: false,
                            rules: { ...PAGE.rules, bookingPayment: "ONLINE" },
                        })}
                        apiUrl={API}
                        account={account()}
                        look={look}
                        initialServiceId="svc_private"
                        initialDate="2026-10-22"
                        initialStart="08:00"
                        initialStep="details"
                    />,
                );
                expect(await screen.findByText(words)).toBeVisible();
                await waitFor(() => expect(action()).toBeTruthy());
                fireEvent.click(action());
                expect(step()).toBe("details");
                expect(books()).toHaveLength(0);
            },
        );

        it("a treatment of 3 visits asks for the first visit and pays for all 3 (E10)", async () => {
            await toPay(priced({ visits: 3 }));
            expect(
                screen.getByRole("radio", {
                    name: /^Pay ₹2,500 for all 3 visits now/,
                }),
            ).toBeVisible();
            fireEvent.click(
                screen.getAllByRole("button", { name: /^Change when/ })[0],
            );
            expect(
                await screen.findByRole("heading", {
                    name: "When suits you for your first visit?",
                }),
            ).toBeVisible();
        });

        it("GST added on top: the amount to pay on the button and in the total, and the GST said", async () => {
            await toPay(
                priced({
                    priceCents: 100_000,
                    payCents: 118_000,
                    gst: {
                        mode: "ADDED",
                        rate: "18",
                        listCents: 100_000,
                        gstCents: 18_000,
                        payCents: 118_000,
                    },
                }),
            );
            expect(
                screen.getByRole("radio", { name: /^Pay ₹1,180 now/ }),
            ).toBeVisible();
            expect(action()).toHaveTextContent("Pay ₹1,180 and book");
            expect(document.body.textContent).toContain("GST at 18%");
        });

        it("a deposit with GST added is taken from the amount to pay", async () => {
            await toPay(
                priced({
                    priceCents: 100_000,
                    payCents: 118_000,
                    depositCents: 29_500,
                    gst: {
                        mode: "ADDED",
                        rate: "18",
                        listCents: 100_000,
                        gstCents: 18_000,
                        payCents: 118_000,
                    },
                }),
            );
            expect(
                screen.getByRole("radio", { name: /^Pay ₹295 deposit now/ }),
            ).toHaveTextContent("₹885");
            expect(
                screen.getByRole("radio", { name: /^Pay the full ₹1,180 now/ }),
            ).toBeVisible();
            expect(action()).toHaveTextContent("Pay ₹295 and book");
        });

        it("says nothing about GST when the API said none", async () => {
            await toPay(priced({ priceCents: 100_000, payCents: 100_000 }));
            expect(document.body.textContent).not.toContain("GST");
            expect(action()).toHaveTextContent("Pay ₹1,000 and book");
        });
    },
);

describe.each([undefined, "quiet"] as const)(
    "a hold's own booking, under %s",
    (look) => {
        const LINK = "https://meet.example.com/prana";
        const HELD = {
            reference: "PY-1",
            startAt: EIGHT,
            endAt: "2026-10-22T03:30:00.000Z",
            serviceName: "Private session",
            online: true,
            meetingUrl: null,
            state: "HELD",
            holdExpiresAt: "2026-10-20T10:15:00.000Z",
            payToken: "tok_1",
        };
        const days = (starts: string[]) => ({
            timezone: "Asia/Kolkata",
            kind: "one",
            capacity: 1,
            days: [
                {
                    date: "2026-10-22",
                    open: true,
                    starts: starts.map((startAt) => ({
                        startAt,
                        endAt: "2026-10-22T03:30:00.000Z",
                        staffId: null,
                        staffName: null,
                        placesLeft: null,
                    })),
                },
            ],
        });
        let state: string;
        let held: boolean;
        let intentOk: boolean;
        let calls: { url: string; body: Record<string, unknown> }[];
        beforeEach(() => {
            window.sessionStorage.clear();
            state = "HELD";
            held = false;
            intentOk = true;
            calls = [];
            globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
                const body =
                    typeof init?.body === "string"
                        ? (JSON.parse(init.body) as Record<string, unknown>)
                        : {};
                calls.push({ url, body });
                // Their own hold takes the time off the public list.
                if (url.includes("/days"))
                    return Promise.resolve(json(days(held ? [] : [EIGHT])));
                if (url.endsWith("/book")) {
                    if (body.pay === "DESK") {
                        return Promise.resolve(
                            json(
                                { ...HELD, state: "CONFIRMED", payToken: null },
                                201,
                            ),
                        );
                    }
                    held = true;
                    return Promise.resolve(json(HELD, 201));
                }
                if (url.endsWith("/payment-intent")) {
                    return Promise.resolve(
                        intentOk
                            ? json({
                                  paymentIntentId: "pi_1",
                                  provider: "RAZORPAY",
                                  providerIntentId: "order_1",
                                  amountCents: 250_000,
                                  currency: "INR",
                                  publicKey: "rzp_test_public",
                                  clientParams: {},
                              })
                            : json({}, 500),
                    );
                }
                if (url.endsWith("/release")) {
                    return Promise.resolve(
                        json({ state: "RELEASED", holdExpiresAt: null }),
                    );
                }
                return Promise.resolve(
                    json({
                        state,
                        holdExpiresAt: null,
                        booking: {
                            online: true,
                            meetingUrl: state === "CONFIRMED" ? LINK : null,
                        },
                    }),
                );
            }) as unknown as typeof fetch;
        });
        afterEach(() => {
            vi.useRealTimers();
            window.sessionStorage.clear();
        });

        const props = {
            siteId: "site_1",
            page: PAGE,
            apiUrl: API,
            look,
            initialServiceId: "svc_private",
            initialDate: "2026-10-22",
            initialStart: "08:00",
            initialStep: "details" as const,
        };
        async function payNow(acc: BookingAccount) {
            const drawn = render(<BookingFlow {...props} account={acc} />);
            await screen.findByText("Booking as Asha Kumar");
            await waitFor(() =>
                expect(action()).not.toHaveAttribute("aria-disabled"),
            );
            fireEvent.click(action());
            await waitFor(() =>
                expect(
                    new URLSearchParams(window.location.search).get("step"),
                ).toBe("pay"),
            );
            fireEvent.click(
                screen.getByRole("radio", { name: /Pay ₹2,500 now/ }),
            );
            vi.useFakeTimers({ shouldAdvanceTime: true });
            await act(async () => {
                fireEvent.click(action());
                await Promise.resolve();
            });
            return drawn;
        }

        it("an online booking paid now: the link to join arrives with the confirmation", async () => {
            await payNow(account());
            await waitFor(() => expect(checkouts.opened.length).toBe(1));
            state = "CONFIRMED";
            await act(async () => {
                await vi.advanceTimersByTimeAsync(4_500);
            });
            expect(
                await screen.findByRole("heading", {
                    name: "You're booked, Asha.",
                }),
            ).toBeVisible();
            expect(screen.getByRole("link", { name: LINK })).toBeVisible();
        });

        it("books the held time at the desk even when the site's server draws the page again without it (#508)", async () => {
            intentOk = false;
            const acc = account();
            const { rerender } = await payNow(acc);
            // An online booking's desk way reads "Book it and pay later".
            const desk = await screen.findByRole("button", {
                name: "Book it and pay later",
            });
            const reads = () =>
                calls.filter((c) => c.url.includes("/days")).length;
            const before = reads();
            rerender(<BookingFlow {...props} account={acc} />);
            await act(async () => {
                await new Promise((resolve) => setTimeout(resolve, 20));
            });
            expect(reads()).toBe(before);
            await act(async () => {
                fireEvent.click(desk);
                await Promise.resolve();
            });
            expect(
                await screen.findByRole("heading", { name: /^You're booked/ }),
            ).toBeVisible();
            const desks = calls.filter(
                (c) => c.url.endsWith("/book") && c.body.pay === "DESK",
            );
            expect(desks).toHaveLength(1);
            expect(desks[0]?.body.startAt).toBe(EIGHT);
        });
    },
);

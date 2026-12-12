import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SignedInCustomer } from "../account/api";
import type { BookingLookup } from "../account/booking-page";
import type { PublicVisit } from "../blocks/visit-us";
import { TestReleaseProvider } from "../test-release/context";
import type { CreditFor, Result, SignedInBookRequest } from "./api";
import type { BookingAccount } from "./booking-flow";
import BookingFlow from "./booking-flow";
import type { BookingPageData, BookResult, OfferedCredit } from "./model";
import type { WaitlistApi } from "./waitlist";

/**
 * The Classic switch (C3): a site with no look books in board C's frame,
 * and what Classic's own page did still works there: a class credit
 * offered first, a full class's waitlist, a test release's stop, and the
 * addresses and kept choices Classic's page left before the deploy,
 * brought back, not crashed on. Paying now, the desk fallback, the header's Sign in and Done are
 * drawn with no look in `look-pay`, `look-leave`, `look-sign-in`,
 * `booking-flow-own` and `frames`.
 */

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => "/book",
}));

const START = "2026-10-05T13:00:00.000Z";

const PAGE: BookingPageData = {
    businessName: "Pulse Fitness",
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
            id: "svc_hiit",
            name: "HIIT class",
            description: null,
            durationMinutes: 45,
            kind: "class",
            capacity: 12,
            priceCents: 50_000,
            currency: "INR",
            online: false,
            staff: ["Ritu Kapoor"],
        },
    ],
};

const daysWith = (placesLeft: number) => ({
    timezone: "Asia/Kolkata",
    kind: "class",
    capacity: 12,
    days: [
        {
            date: "2026-10-05",
            open: true,
            starts: [
                {
                    startAt: START,
                    endAt: "2026-10-05T13:45:00.000Z",
                    staffId: "staff_ritu",
                    staffName: "Ritu Kapoor",
                    placesLeft,
                },
            ],
        },
    ],
});

const ASHA: SignedInCustomer = { email: "asha@example.in", name: "Asha Rao" };

const BOOKED: BookResult = {
    reference: "bk_1",
    startAt: START,
    endAt: "2026-10-05T13:45:00.000Z",
    serviceName: "HIIT class",
    online: false,
    meetingUrl: null,
    state: "CONFIRMED",
    holdExpiresAt: null,
    payToken: null,
};

const PACK: OfferedCredit = {
    kind: "PACK",
    id: "pp_1",
    name: "5 classes",
    left: 4,
    useBy: "2026-11-12",
};

const ok = <T,>(value: T): Promise<Result<T>> =>
    Promise.resolve({ ok: true, value });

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
        book: vi.fn((_: SignedInBookRequest) => ok(BOOKED)),
        signOut: vi.fn(() => Promise.resolve({ ok: true })),
        ...over,
    };
}

function draw(
    acc: BookingAccount,
    opened: string | null = null,
    booked?: BookingLookup,
) {
    if (opened) window.history.replaceState(null, "", `/book?${opened}`);
    const q = new URLSearchParams(opened ?? "");
    return render(
        <BookingFlow
            siteId="site_1"
            page={PAGE}
            apiUrl="https://api.test"
            account={acc}
            // As the server reads them from the address (`book/page.tsx`).
            initialServiceId={q.get("service")}
            initialDate={q.get("date")}
            initialStart={q.get("start")}
            initialStep={
                q.get("step") as Parameters<
                    typeof BookingFlow
                >[0]["initialStep"]
            }
            initialRef={q.get("ref")}
            booked={booked}
        />,
    );
}

const action = () => {
    const found = screen
        .getAllByRole("button")
        .find((b) => b.hasAttribute("data-booking-action"));
    if (!found) throw new Error("the step has no button");
    return found;
};
const stepNow = () => new URLSearchParams(window.location.search).get("step");

/** The class, its one session, and on to Your details. */
async function toDetails(session: RegExp) {
    fireEvent.click(screen.getByRole("radio", { name: /HIIT class/ }));
    fireEvent.click(action());
    await waitFor(() => expect(stepNow()).toBe("when"));
    fireEvent.click(await screen.findByRole("radio", { name: session }));
    fireEvent.click(action());
    await waitFor(() => expect(stepNow()).toBe("details"));
    await screen.findByText(/^Booking as/);
}

let days = daysWith(4);
const realFetch = globalThis.fetch;
beforeEach(() => {
    days = daysWith(4);
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/book");
    window.matchMedia = vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    globalThis.fetch = vi.fn(() =>
        Promise.resolve(
            new Response(JSON.stringify(days), {
                status: 200,
                headers: { "content-type": "application/json" },
            }),
        ),
    );
});
afterEach(() => {
    globalThis.fetch = realFetch;
});

describe("Classic, in board C (C3)", () => {
    it("offers a class credit first and chosen, and books with it", async () => {
        const credit = vi.fn<CreditFor>(() => ok({ credit: PACK }));
        const acc = account({ credit });
        draw(acc);
        await toDetails(/4 places left/);
        fireEvent.click(action());
        await waitFor(() => expect(stepNow()).toBe("pay"));
        const use = await screen.findByRole("radio", { name: /Use 1 credit/ });
        expect(use).toHaveAttribute("aria-checked", "true");
        expect(action()).toHaveTextContent("Confirm booking");
        fireEvent.click(action());
        await screen.findByRole("heading", { name: /^You're booked/ });
        expect(acc.book).toHaveBeenCalledWith(
            expect.objectContaining({ pay: "CREDIT", packPurchaseId: "pp_1" }),
        );
    });

    it("joins a full class's waitlist from Your details, with nothing to pay", async () => {
        days = daysWith(0);
        const waitlist: WaitlistApi = {
            mine: vi.fn(() => ok({ places: [] })),
            join: vi.fn(() =>
                ok({
                    startAt: START,
                    status: "WAITING" as const,
                    placeInLine: 3,
                    offeredUntil: null,
                    reach: "EMAIL" as const,
                }),
            ),
            leave: vi.fn(() => ok({ left: true })),
        };
        const acc = account({ waitlist });
        draw(acc);
        await toDetails(/Full. Join the waitlist/);
        expect(action()).toHaveTextContent("Join the waitlist");
        fireEvent.click(action());
        await waitFor(() => expect(waitlist.join).toHaveBeenCalled());
        expect(acc.book).not.toHaveBeenCalled();
    });

    it("sends the name Your details asked a nameless customer for", async () => {
        days = daysWith(0);
        const waitlist: WaitlistApi = {
            mine: vi.fn(() => ok({ places: [] })),
            join: vi.fn(() =>
                ok({
                    startAt: START,
                    status: "WAITING" as const,
                    placeInLine: 3,
                    offeredUntil: null,
                    reach: "EMAIL" as const,
                }),
            ),
            leave: vi.fn(() => ok({ left: true })),
        };
        draw(account({ customer: { ...ASHA, name: null }, waitlist }));
        await toDetails(/Full. Join the waitlist/);
        fireEvent.change(screen.getByLabelText(/your name/i), {
            target: { value: " Asha Rao " },
        });
        fireEvent.click(action());
        await waitFor(() =>
            expect(waitlist.join).toHaveBeenCalledWith({
                serviceId: "svc_hiit",
                startAt: START,
                bookerName: "Asha Rao",
            }),
        );
    });

    it("brings back a booking Classic's page kept before the switch", async () => {
        // As Classic's page wrote it: the same key and fields.
        window.sessionStorage.setItem(
            "saroh.booking-draft",
            JSON.stringify({
                search: "service=svc_hiit",
                serviceId: "svc_hiit",
                skip: 0,
                person: null,
                startAt: START,
                where: null,
                pay: "DESK",
                hadNote: true,
                savedAt: Date.now(),
            }),
        );
        draw(account(), "service=svc_hiit");
        expect(
            await screen.findByText(/^We kept what you chose: HIIT class/),
        ).toBeInTheDocument();
        await waitFor(() =>
            expect(
                screen.getByRole("radio", { name: /4 places left/ }),
            ).toHaveAttribute("aria-checked", "true"),
        );
    });

    it("opens Classic's pay address with no hold on When, the time kept, holding nothing", async () => {
        // A pay-now hold or a payment page left before the switch: the
        // address it comes back to (6:30 pm in Kolkata).
        const acc = account();
        draw(acc, "service=svc_hiit&date=2026-10-05&start=18:30&step=pay");
        await waitFor(() => expect(stepNow()).toBe("when"));
        // Chosen once its day is read.
        await waitFor(() =>
            expect(
                screen.getByRole("radio", { name: /4 places left/ }),
            ).toHaveAttribute("aria-checked", "true"),
        );
        expect(acc.book).not.toHaveBeenCalled();
    });

    it("opens a booked ticket's address as Classic did", () => {
        draw(account(), "step=done&ref=bk_1", {
            ok: true,
            booking: {
                ref: "bk_1",
                service: "HIIT class",
                serviceRef: "svc_hiit",
                startAt: START,
                endAt: "2026-10-05T13:45:00.000Z",
                timezone: "Asia/Kolkata",
                staff: "Ritu Kapoor",
                online: false,
                state: "booked",
                kind: "class",
                visit: null,
                cancelledLate: false,
                move: null,
                cancel: null,
            },
        });
        expect(
            screen.getByRole("heading", { name: "You're booked." }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: /Move or cancel it/ }),
        ).toHaveAttribute("href", "/account/bookings/bk_1");
    });

    it("stops a test release where signing in would be, booking nothing", async () => {
        const requestCode = vi.fn(() =>
            Promise.resolve({ ok: true as const, resendAfterSeconds: 30 }),
        );
        const acc = account({
            customer: null,
            signIn: { requestCode, verifyCode: vi.fn() },
        });
        render(
            <TestReleaseProvider release={{ name: "Spring timetable" }}>
                <BookingFlow
                    siteId="site_1"
                    page={PAGE}
                    apiUrl="https://api.test"
                    account={acc}
                />
            </TestReleaseProvider>,
        );
        fireEvent.click(screen.getByRole("radio", { name: /HIIT class/ }));
        fireEvent.click(action());
        await waitFor(() => expect(stepNow()).toBe("when"));
        fireEvent.click(
            await screen.findByRole("radio", { name: /4 places left/ }),
        );
        fireEvent.click(action());
        await waitFor(() => expect(stepNow()).toBe("details"));
        // Live, not quiet: the press goes on to the stop.
        expect(action()).not.toHaveAttribute("aria-disabled");
        fireEvent.click(action());
        expect(
            await screen.findByRole("dialog", {
                name: "This is a test release",
            }),
        ).toHaveTextContent("Nothing is booked on a test release.");
        expect(requestCode).not.toHaveBeenCalled();
        expect(acc.book).not.toHaveBeenCalled();
    });

    it("sends the QR code the page was opened from with the booking", async () => {
        const acc = account();
        draw(acc, "src=qr-h7c");
        await toDetails(/4 places left/);
        fireEvent.click(action());
        await waitFor(() => expect(stepNow()).toBe("pay"));
        fireEvent.click(action());
        await screen.findByRole("heading", { name: /^You're booked/ });
        expect(acc.book).toHaveBeenCalledWith(
            expect.objectContaining({
                serviceId: "svc_hiit",
                source: "qr-h7c",
            }),
        );
    });

    it("a credit spent meanwhile: says so, keeps the time, and asks again", async () => {
        let reads = 0;
        const credit = vi.fn<CreditFor>(() =>
            ok({ credit: reads++ === 0 ? PACK : null }),
        );
        const book = vi.fn((_: SignedInBookRequest) =>
            Promise.resolve<Result<BookResult>>({
                ok: false,
                status: 400,
                message: "Your class pack has no classes left.",
                reason: "credit-gone",
            }),
        );
        draw(account({ credit, book }));
        await toDetails(/4 places left/);
        fireEvent.click(action());
        await waitFor(() => expect(stepNow()).toBe("pay"));
        await screen.findByRole("radio", { name: /Use 1 credit/ });
        fireEvent.click(action());
        expect(
            await screen.findByText("Your class pack has no classes left."),
        ).toBeInTheDocument();
        await waitFor(() =>
            expect(
                screen.queryByRole("radio", { name: /Use 1 credit/ }),
            ).toBeNull(),
        );
        expect(credit).toHaveBeenCalledTimes(2);
    });

    it("lets them leave a full class's line they are in", async () => {
        days = daysWith(0);
        const waitlist: WaitlistApi = {
            mine: vi.fn(() =>
                ok({
                    places: [
                        {
                            startAt: START,
                            status: "WAITING" as const,
                            placeInLine: 2,
                            offeredUntil: null,
                        },
                    ],
                }),
            ),
            join: vi.fn(),
            leave: vi.fn(() => ok({ left: true })),
        };
        draw(account({ waitlist }));
        await toDetails(/On the waitlist · 2nd/);
        fireEvent.click(action());
        await waitFor(() =>
            expect(waitlist.leave).toHaveBeenCalledWith({
                serviceId: "svc_hiit",
                startAt: START,
            }),
        );
        expect(waitlist.join).not.toHaveBeenCalled();
    });
});

describe("the flow's short header (DEC-289, 8 Dec; was E6)", () => {
    const VISIT: PublicVisit = {
        source: "business",
        storeId: null,
        name: "Pulse Fitness",
        address: "12th Main, Indiranagar\nBengaluru 560038",
        phone: "+918040992210",
        hours: null,
        timezone: "Asia/Kolkata",
        closedDates: [],
    };
    const noteIn = () => {
        const note = document.querySelector("[data-booking-note]");
        if (!(note instanceof HTMLElement)) throw new Error("no note");
        return note;
    };

    for (const look of [undefined, "quiet"] as const) {
        const name = look ?? "Classic";

        it(`${name}: the phone as a call link and the zone, no title or address`, () => {
            render(
                <BookingFlow
                    siteId="site_1"
                    page={PAGE}
                    look={look}
                    visit={VISIT}
                    apiUrl="https://api.test"
                    account={account()}
                />,
            );
            const note = noteIn();
            const call = within(note).getByRole("link", {
                name: "+91 80409 92210",
            });
            expect(call).toHaveAttribute("href", "tel:+918040992210");
            expect(call.className).toMatch(/min-h-11/);
            expect(note).toHaveTextContent(/Times are in India Standard Time$/);
            // No page title: the page's one h1 is the step's question.
            expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
                "What would you like to book?",
            );
            // The address stays under Where in Your booking, not here.
            expect(note).not.toHaveTextContent(/12th Main/);
        });

        it(`${name}: the zone alone when there is no phone`, () => {
            render(
                <BookingFlow
                    siteId="site_1"
                    page={PAGE}
                    look={look}
                    visit={{ ...VISIT, phone: null }}
                    apiUrl="https://api.test"
                    account={account()}
                />,
            );
            const note = noteIn();
            expect(within(note).queryByRole("link")).toBeNull();
            expect(note).toHaveTextContent("Times are in India Standard Time");
        });
    }
});

/**
 * What Classic's credit and QR suites pinned (`booking-flow-credit`,
 * `booking-flow-qr-source`, deleted with its page in U18), through board
 * C with no look and in one: a credit offered first, used, kept or paid
 * instead; a credit found once they sign in inside Your details; and the
 * QR tag the page was opened from, sent and never kept.
 */
describe.each([undefined, "quiet"] as const)(
    "credits and the QR tag, in board C under %s",
    (look) => {
        const MEMBERSHIP: OfferedCredit = {
            kind: "MEMBERSHIP",
            id: "sub_1",
            name: "Monthly 8",
            left: 3,
            allowance: 8,
            resetsOn: "2026-11-01",
        };
        beforeEach(() => window.localStorage.clear());

        function drawIn(acc: BookingAccount, opened: string | null = null) {
            window.history.replaceState(
                null,
                "",
                opened ? `/book?${opened}` : "/book",
            );
            return render(
                <BookingFlow
                    siteId="site_1"
                    page={PAGE}
                    apiUrl="https://api.test"
                    account={acc}
                    look={look}
                />,
            );
        }
        /** The class, its session, and the code inside Your details. */
        async function signInAtDetails() {
            fireEvent.click(screen.getByRole("radio", { name: /HIIT class/ }));
            fireEvent.click(action());
            await waitFor(() => expect(stepNow()).toBe("when"));
            fireEvent.click(
                await screen.findByRole("radio", { name: /4 places left/ }),
            );
            fireEvent.click(action());
            await waitFor(() => expect(stepNow()).toBe("details"));
            fireEvent.change(screen.getByLabelText("Your name"), {
                target: { value: "Asha Rao" },
            });
            const email = screen.getByLabelText("Email");
            fireEvent.change(email, { target: { value: "asha@example.in" } });
            await act(async () => {
                fireEvent.blur(email);
                await Promise.resolve();
            });
            const code = await screen.findByLabelText("Code");
            await act(async () => {
                fireEvent.change(code, { target: { value: "123456" } });
                await Promise.resolve();
            });
            await screen.findByText(/^Booking as/);
        }
        async function toPay(acc: BookingAccount, opened?: string) {
            drawIn(acc, opened);
            await toDetails(/4 places left/);
            fireEvent.click(action());
            await waitFor(() => expect(stepNow()).toBe("pay"));
        }
        const press = async () => {
            await act(async () => {
                fireEvent.click(action());
                await Promise.resolve();
            });
        };

        it("books with the pack's credit, sending no amount, and says what is left", async () => {
            const acc = account({ credit: vi.fn(() => ok({ credit: PACK })) });
            await toPay(acc);
            const use = await screen.findByRole("radio", {
                name: /Use 1 credit/,
            });
            expect(use).toHaveTextContent("use by 12 Nov");
            await press();
            expect(
                await screen.findByText(
                    "Used 1 credit from your 5 classes pack. 3 left, use by 12 Nov.",
                ),
            ).toBeVisible();
            const sent = vi.mocked(acc.book).mock.calls[0]?.[0];
            expect(sent).toMatchObject({
                pay: "CREDIT",
                packPurchaseId: "pp_1",
            });
            expect(sent).not.toHaveProperty("subscriptionId");
            expect(sent).not.toHaveProperty("amount");
        });

        it("a membership's class is Included, and books on the membership", async () => {
            const acc = account({
                credit: vi.fn(() => ok({ credit: MEMBERSHIP })),
            });
            await toPay(acc);
            const use = await screen.findByRole("radio", {
                name: /Use 1 credit/,
            });
            expect(use).toHaveTextContent("Included");
            await press();
            expect(
                await screen.findByText(
                    "Used 1 credit from your membership. 2 left in October.",
                ),
            ).toBeVisible();
            expect(acc.book).toHaveBeenCalledWith(
                expect.objectContaining({
                    pay: "CREDIT",
                    subscriptionId: "sub_1",
                }),
            );
        });

        it("can still pay at the desk instead, sending no credit", async () => {
            const acc = account({ credit: vi.fn(() => ok({ credit: PACK })) });
            await toPay(acc);
            await screen.findByRole("radio", { name: /Use 1 credit/ });
            fireEvent.click(
                screen.getByRole("radio", { name: /Pay at the desk/ }),
            );
            await press();
            await screen.findByRole("heading", { name: /^You're booked/ });
            const sent = vi.mocked(acc.book).mock.calls[0]?.[0];
            expect(sent).toMatchObject({ pay: "DESK" });
            expect(sent).not.toHaveProperty("packPurchaseId");
        });

        it.each([
            ["none", () => ok({ credit: null })],
            [
                "a failed read",
                () =>
                    Promise.resolve<Result<{ credit: OfferedCredit | null }>>({
                        ok: false,
                        status: 500,
                        message: "Something went wrong.",
                    }),
            ],
        ])(
            "offers no credit for %s, and booking works",
            async (_label, read) => {
                const acc = account({ credit: vi.fn<CreditFor>(read) });
                await toPay(acc);
                expect(
                    await screen.findByRole("radio", {
                        name: /Pay ₹500/,
                    }),
                ).toBeVisible();
                expect(
                    screen.queryByRole("radio", { name: /Use 1 credit/ }),
                ).toBeNull();
                await press();
                await screen.findByRole("heading", { name: /^You're booked/ });
            },
        );

        it("signing in inside Your details with a credit: says it was picked as a note, and charges nothing till they book", async () => {
            const credit = vi.fn<CreditFor>(() => ok({ credit: PACK }));
            const acc = account({ customer: null, credit });
            drawIn(acc);
            await signInAtDetails();
            const found =
                "You have a class credit for this, so we've picked it. Book with 1 credit, or choose another way to pay.";
            expect(await screen.findByText(found)).toBeVisible();
            expect(screen.queryByRole("alert")).toBeNull();
            expect(acc.book).not.toHaveBeenCalled();
            fireEvent.click(action());
            await waitFor(() => expect(stepNow()).toBe("pay"));
            expect(
                screen.getByRole("radio", { name: /Use 1 credit/ }),
            ).toHaveAttribute("aria-checked", "true");
            await press();
            await screen.findByRole("heading", { name: /^You're booked/ });
            expect(acc.book).toHaveBeenCalledWith(
                expect.objectContaining({
                    pay: "CREDIT",
                    packPurchaseId: "pp_1",
                }),
            );
        });

        it("signing in with no credit offers none, and books as usual", async () => {
            const acc = account({
                customer: null,
                credit: vi.fn(() => ok({ credit: null })),
            });
            drawIn(acc);
            await signInAtDetails();
            expect(screen.queryByText(/class credit/)).toBeNull();
            fireEvent.click(action());
            await waitFor(() => expect(stepNow()).toBe("pay"));
            await press();
            await screen.findByRole("heading", { name: /^You're booked/ });
            expect(acc.book).toHaveBeenCalledTimes(1);
        });

        it("keeps the QR tag through signing in inside Your details", async () => {
            const acc = account({ customer: null });
            drawIn(acc, "src=qr-h7c");
            await signInAtDetails();
            fireEvent.click(action());
            await waitFor(() => expect(stepNow()).toBe("pay"));
            await press();
            await screen.findByRole("heading", { name: /^You're booked/ });
            expect(acc.book).toHaveBeenCalledWith(
                expect.objectContaining({ source: "qr-h7c" }),
            );
        });

        it.each([
            ["no tag", null],
            ["a tag that isn't a QR code's", "src=newsletter"],
        ])("sends no source for %s", async (_label, opened) => {
            const acc = account();
            await toPay(acc, opened ?? undefined);
            await press();
            await screen.findByRole("heading", { name: /^You're booked/ });
            expect(vi.mocked(acc.book).mock.calls[0]?.[0]).not.toHaveProperty(
                "source",
            );
        });

        it("keeps the QR tag in no cookie and no storage, and a later visit without it sends none", async () => {
            const acc = account();
            const { unmount } = drawIn(acc, "src=qr-h7c");
            await toDetails(/4 places left/);
            fireEvent.click(action());
            await waitFor(() => expect(stepNow()).toBe("pay"));
            await press();
            await screen.findByRole("heading", { name: /^You're booked/ });
            expect(acc.book).toHaveBeenCalledWith(
                expect.objectContaining({ source: "qr-h7c" }),
            );
            const kept = [
                document.cookie,
                JSON.stringify({ ...window.localStorage }),
                JSON.stringify({ ...window.sessionStorage }),
            ].join("\n");
            expect(kept).not.toMatch(/qr-|h7c/);
            unmount();
            await toPay(acc);
            await press();
            await waitFor(() => expect(acc.book).toHaveBeenCalledTimes(2));
            expect(vi.mocked(acc.book).mock.calls[1]?.[0]).not.toHaveProperty(
                "source",
            );
        });
    },
);

/**
 * Signing in inside Your details where Classic's last step had its sheet
 * (A9, was `booking-flow.test.tsx`): an account with no name is asked for
 * one and it is sent; a code that can't be sent says so, with the
 * business's phone when it has one, and nothing is booked.
 */
describe.each([undefined, "quiet"] as const)(
    "signing in inside Your details, under %s",
    (look) => {
        function drawIn(acc: BookingAccount) {
            return render(
                <BookingFlow
                    siteId="site_1"
                    page={PAGE}
                    apiUrl="https://api.test"
                    account={acc}
                    look={look}
                    initialServiceId="svc_hiit"
                    initialDate="2026-10-05"
                    initialStart="18:30"
                    initialStep="details"
                />,
            );
        }

        it("asks an account with no name for one, and sends it with the booking", async () => {
            const acc = account({
                customer: { email: "asha@example.in", name: null },
            });
            drawIn(acc);
            const name = await screen.findByLabelText("Your name");
            // The session is chosen once its day is read.
            await waitFor(() =>
                expect(
                    screen.getByRole("complementary", { name: "Your booking" }),
                ).toHaveTextContent(/When.*6:30/),
            );
            fireEvent.click(action());
            expect(
                await screen.findAllByText("Add your name."),
            ).not.toHaveLength(0);
            expect(name).toHaveAttribute("aria-invalid", "true");
            expect(acc.book).not.toHaveBeenCalled();
            fireEvent.change(name, { target: { value: "  Asha Rao " } });
            fireEvent.click(action());
            await waitFor(() => expect(stepNow()).toBe("pay"));
            await act(async () => {
                fireEvent.click(action());
                await Promise.resolve();
            });
            await screen.findByRole("heading", { name: /^You're booked/ });
            expect(acc.book).toHaveBeenCalledWith(
                expect.objectContaining({ bookerName: "Asha Rao" }),
            );
        });

        it.each([
            ["+91 80 4120 8800", /Call/],
            [null, null],
        ])(
            "a code that can't be sent says so (phone %s), and nothing is booked",
            async (phone, call) => {
                const acc = account({
                    customer: null,
                    options: {
                        businessName: PAGE.businessName,
                        phone,
                        challenge: { required: false, siteKey: null },
                    },
                    signIn: {
                        requestCode: vi.fn(() =>
                            Promise.resolve({
                                ok: false as const,
                                reason: "unavailable" as const,
                            }),
                        ),
                        verifyCode: vi.fn(),
                    },
                });
                drawIn(acc);
                const email = await screen.findByLabelText("Email");
                fireEvent.change(email, {
                    target: { value: "meera@example.in" },
                });
                await act(async () => {
                    fireEvent.blur(email);
                    await Promise.resolve();
                });
                const said = await screen.findByText(
                    /We couldn't send your code/,
                );
                const box = said.closest("[role=alert]") ?? said.parentElement;
                if (call) expect(box).toHaveTextContent(call);
                else expect(box).not.toHaveTextContent(/call/i);
                expect(acc.book).not.toHaveBeenCalled();
            },
        );
    },
);

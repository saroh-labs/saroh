import type { LookId } from "@saroh/block-contract";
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
import { viewport } from "../test-viewport";
import type { SignedInBookRequest } from "./api";
import { resultOf } from "./api";
import type { BookingAccount } from "./booking-flow";
import BookingFlow from "./booking-flow";
import { PageFrame } from "./frames/page-frame";
import { PanelFrame } from "./frames/panel-frame";
import { LookBookingFlow } from "./look-flow";
import type { BookingPageData } from "./model";
import { isBookResult } from "./model";

/**
 * Booking in each look (DEC-172, plan U10, #1100; board C, plan U11): the
 * same steps in one frame for Folio, Quiet and Live — the steps beside
 * "Your booking" on a desk, one question a screen on a phone — with the
 * same questions and words, one filled button per view (none until there
 * is something to go on with), the code inside Your details, Escape and
 * Close leaving to where the booking was opened, and Back a step.
 */

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: router.replace }),
    usePathname: () => "/book",
}));

const API = "https://api.test";
// Classic (no look) books in the same frame since the Classic switch (C3).
const LOOKS: (LookId | undefined)[] = [undefined, "folio", "quiet", "live"];

const PAGE: BookingPageData = {
    businessName: "Prana Yoga",
    open: true,
    timezone: "Asia/Kolkata",
    payOnline: false,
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
            staff: ["Meera Iyer", "Kabir Menon"],
        },
        {
            id: "svc_hatha",
            name: "Hatha yoga",
            description: null,
            durationMinutes: 60,
            kind: "class",
            capacity: 12,
            priceCents: 60_000,
            currency: "INR",
            online: false,
            staff: ["Meera Iyer"],
        },
    ],
};

const EIGHT = "2026-10-22T02:30:00.000Z"; // Thu 22 Oct, 8 am in Kolkata

const DAYS = {
    timezone: "Asia/Kolkata",
    kind: "one",
    capacity: 1,
    staff: [
        { id: "staff_meera", name: "Meera Iyer" },
        { id: "staff_kabir", name: "Kabir Menon" },
    ],
    days: [
        {
            date: "2026-10-22",
            open: true,
            starts: [
                {
                    startAt: EIGHT,
                    endAt: "2026-10-22T03:30:00.000Z",
                    staffId: "staff_meera",
                    staffName: "Meera Iyer",
                    placesLeft: null,
                },
            ],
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

let booked: unknown[];
function serve() {
    booked = [];
    globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
        if (url.includes("/days")) return Promise.resolve(json(DAYS));
        if (url.endsWith("/book")) {
            booked.push(
                JSON.parse(typeof init?.body === "string" ? init.body : "{}"),
            );
            return Promise.resolve(
                json(
                    {
                        reference: "PY-24117",
                        startAt: EIGHT,
                        endAt: "2026-10-22T03:30:00.000Z",
                        serviceName: "Private session",
                        online: false,
                        meetingUrl: null,
                        state: "CONFIRMED",
                        holdExpiresAt: null,
                        payToken: null,
                        reach: { email: true },
                    },
                    201,
                ),
            );
        }
        return Promise.resolve(json({}));
    }) as unknown as typeof fetch;
}

function account(over: Partial<BookingAccount> = {}): BookingAccount {
    return {
        customer: null,
        options: {
            businessName: "Prana Yoga",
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
            const res = await fetch(`${API}/signed-in/${serviceId}/book`, {
                method: "POST",
                body: JSON.stringify({ serviceId, ...rest }),
            });
            const body: unknown = await res.json().catch(() => null);
            return resultOf(res.status, body, isBookResult);
        },
        signOut: vi.fn(() => Promise.resolve({ ok: true })),
        ...over,
    };
}

const here = () => new URLSearchParams(window.location.search);

const realFetch = globalThis.fetch;
beforeEach(() => {
    router.replace.mockClear();
    window.history.replaceState(null, "", "/book");
    serve();
});
afterEach(() => {
    globalThis.fetch = realFetch;
    vi.useRealTimers();
});

/** The step's one filled button, by what it says. */
const action = () =>
    screen
        .getAllByRole("button")
        .filter((b) => b.hasAttribute("data-booking-action"));

function draw(
    look: LookId | undefined,
    over: Partial<BookingAccount> = {},
    opened: string | null = null,
) {
    // As the server reads it from the address (`book/page.tsx`).
    if (opened) window.history.replaceState(null, "", `/book?${opened}`);
    const q = new URLSearchParams(opened ?? "");
    return render(
        <BookingFlow
            siteId="site_1"
            page={PAGE}
            apiUrl={API}
            account={account(over)}
            look={look}
            initialServiceId={q.get("service")}
            initialDate={q.get("date")}
            initialStart={q.get("start")}
            initialStep={
                q.get("step") as Parameters<
                    typeof BookingFlow
                >[0]["initialStep"]
            }
        />,
    );
}

const AT_DETAILS =
    "service=svc_private&date=2026-10-22&start=08:00&step=details";

describe.each(LOOKS)("booking in %s", (look) => {
    it("draws board C: the question beside Your booking, and no button until something is picked", () => {
        const { container } = draw(look);
        expect(
            container.querySelector('[data-booking-frame="sheets"]'),
        ).not.toBeNull();
        expect(
            screen.getByRole("heading", {
                level: 2,
                name: "What would you like to book?",
            }),
        ).toBeVisible();
        const card = screen.getByRole("complementary", {
            name: "Your booking",
        });
        expect(card).toHaveTextContent("WhatNot picked yet");
        expect(card).toHaveTextContent(
            "Pick what you'd like to book to go on.",
        );
        expect(action()).toHaveLength(0);
        fireEvent.click(screen.getByRole("radio", { name: /Private session/ }));
        expect(action()).toHaveLength(1);
        expect(action()[0]).toHaveTextContent("Continue · ₹2,500");
        // The price never hidden: the card's total says it too.
        expect(card).toHaveTextContent("Total₹2,500");
    });

    it("on a phone, shows no bar until there is something to go on with, then one", () => {
        viewport("phone");
        const { container } = draw(look);
        const bars = () =>
            Array.from(container.querySelectorAll("[data-booking-bar]")).filter(
                (bar) => !bar.closest(".max-\\[699px\\]\\:hidden"),
            );
        expect(bars()).toHaveLength(0);
        expect(action()).toHaveLength(0);
        // One question a screen: no card beside it.
        expect(
            screen.queryByRole("complementary", { name: "Your booking" }),
        ).toBeNull();
        fireEvent.click(screen.getByRole("radio", { name: /Private session/ }));
        expect(bars()).toHaveLength(1);
        expect(action()).toHaveLength(1);
    });

    it("leaves on Escape and on Close, to where it was opened, keeping the address's choices", () => {
        draw(look);
        fireEvent.keyDown(document, { key: "Escape" });
        expect(router.replace).toHaveBeenCalledWith("/");
        fireEvent.click(screen.getAllByRole("button", { name: /^Close/ })[0]);
        expect(router.replace).toHaveBeenCalledTimes(2);
    });

    it("a new visitor picks, gets a code inside Your details, and books at the desk", async () => {
        draw(look);
        fireEvent.click(screen.getByRole("radio", { name: /Private session/ }));
        // Choosing stays on the step; its button moves on.
        expect(here().get("step")).toBe("what");
        fireEvent.click(action()[0]);
        await waitFor(() => expect(here().get("step")).toBe("who"));
        expect(
            await screen.findByRole("radio", { name: /Meera Iyer/ }),
        ).toBeVisible();
        fireEvent.click(action()[0]);
        await waitFor(() => expect(here().get("step")).toBe("when"));
        // No button until a time is picked; then Continue with the price.
        expect(action()).toHaveLength(0);
        fireEvent.click(await screen.findByRole("radio", { name: /8:00 am/ }));
        expect(action()[0]).toHaveTextContent("Continue · ₹2,500");
        // Your booking fills as each step is answered.
        const card = screen.getByRole("complementary", {
            name: "Your booking",
        });
        expect(card).toHaveTextContent("WhatPrivate session");
        expect(card).toHaveTextContent("Length60 minutes");
        expect(card).toHaveTextContent("WhoMeera Iyer");
        expect(card).toHaveTextContent("WhenThu 22 Oct");
        fireEvent.click(action()[0]);
        await waitFor(() => expect(here().get("step")).toBe("details"));

        // Name and email, the same for every visitor; the code after the
        // email field is left.
        fireEvent.change(screen.getByLabelText("Your name"), {
            target: { value: "Asha Kumar" },
        });
        const email = screen.getByLabelText("Email");
        fireEvent.change(email, {
            target: { value: "asha.kumar@example.com" },
        });
        await act(async () => {
            fireEvent.blur(email);
            await Promise.resolve();
        });
        const code = await screen.findByLabelText("Code");
        expect(code).toHaveAttribute("autocomplete", "one-time-code");
        await act(async () => {
            fireEvent.change(code, { target: { value: "123456" } });
            await Promise.resolve();
        });
        expect(await screen.findByText("Booking as Asha Kumar")).toBeVisible();

        // How to pay is its own step; its button says what happens.
        fireEvent.click(action()[0]);
        await waitFor(() => expect(here().get("step")).toBe("pay"));
        expect(
            screen.getByRole("radio", { name: /Pay at the desk/ }),
        ).toHaveAttribute("aria-checked", "true");
        expect(action()[0]).toHaveTextContent("Confirm booking");
        await act(async () => {
            fireEvent.click(action()[0]);
            await Promise.resolve();
        });
        expect(
            await screen.findByRole("heading", {
                name: "You're booked, Asha.",
            }),
        ).toBeVisible();
        expect(here().get("step")).toBe("done");
        expect(booked).toHaveLength(1);
    });

    it("Back from Your details goes to When, with the time still chosen", async () => {
        draw(look, { customer: ASHA }, AT_DETAILS);
        await screen.findByText("Booking as Asha Kumar");
        fireEvent.click(
            screen.getAllByRole("button", { name: "Back a step" })[0],
        );
        await waitFor(() => expect(here().get("step")).toBe("when"));
        expect(
            await screen.findByRole("radio", { name: /8:00 am/ }),
        ).toHaveAttribute("aria-checked", "true");
    });
});

describe("board C on a desk (U11)", () => {
    it("keeps the steps answered above the question, each with Change, and the step's line", async () => {
        draw("folio", { customer: ASHA }, AT_DETAILS);
        await screen.findByText("Booking as Asha Kumar");
        expect(screen.getByText("Step 1 of 2: Your details")).toBeVisible();
        expect(
            screen.getByRole("button", {
                name: "Change what, Private session",
            }),
        ).toBeVisible();
        const when = await screen.findByRole("button", {
            name: /^Change when, Thu 22 Oct/,
        });
        fireEvent.click(when);
        await waitFor(() => expect(here().get("step")).toBe("when"));
        // Gone back to When: the time is still chosen.
        expect(
            await screen.findByRole("radio", { name: /8:00 am/ }),
        ).toHaveAttribute("aria-checked", "true");
    });

    it("says a failed booking in the error colour, above the button that failed", async () => {
        draw("quiet", { customer: ASHA }, AT_DETAILS);
        await screen.findByText("Booking as Asha Kumar");
        await waitFor(() =>
            expect(action()[0]).not.toHaveAttribute("aria-disabled"),
        );
        fireEvent.click(action()[0]);
        await waitFor(() => expect(here().get("step")).toBe("pay"));
        globalThis.fetch = vi.fn((url: string) =>
            Promise.resolve(url.endsWith("/book") ? json({}, 500) : json(DAYS)),
        ) as unknown as typeof fetch;
        await act(async () => {
            fireEvent.click(action()[0]);
            await Promise.resolve();
        });
        const alert = await screen.findByRole("alert");
        const card = screen.getByRole("complementary", {
            name: "Your booking",
        });
        // In the card, over the button that failed, in the error colour.
        expect(card).toContainElement(alert);
        expect(
            alert.compareDocumentPosition(action()[0]) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(alert.className).toMatch(/\bbg-destructive\b/);
    });
});

describe("board C on a phone (U11)", () => {
    it("asks one question a screen, says the step, and Back returns one", async () => {
        viewport("phone");
        draw("live", { customer: ASHA }, AT_DETAILS);
        await screen.findByText("Booking as Asha Kumar");
        expect(screen.getByText("Step 1 of 2: Your details")).toBeVisible();
        // Only this step's question, with the choices so far as chips.
        expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
        await waitFor(() =>
            expect(
                within(screen.getByRole("list", { name: "Chosen so far" }))
                    .getAllByRole("listitem")
                    .map((li) => li.textContent),
            ).toEqual(["Private session", "Meera Iyer", "Thu 22 Oct, 8:00 am"]),
        );
        fireEvent.click(screen.getByRole("button", { name: "Back a step" }));
        await waitFor(() => expect(here().get("step")).toBe("when"));
    });

    it("a reload keeps the step: the address opens on it", async () => {
        viewport("phone");
        draw("quiet", { customer: ASHA }, AT_DETAILS);
        expect(
            await screen.findByRole("heading", { name: "Your details" }),
        ).toBeVisible();
        expect(here().get("step")).toBe("details");
    });
});

describe("the frames board C replaced, parked (owner 8 Nov: kept, not deleted)", () => {
    it("Folio's panel still draws as a dialog named Book a time", () => {
        render(
            <PanelFrame
                look="folio"
                business="Prana Yoga"
                label="Book a time"
                countText="Step 1 of 3"
                count={{ at: 1, of: 3 }}
                stepName="What"
                onBack={null}
                onClose={() => undefined}
                heading={<h2>What would you like to book?</h2>}
                bar={null}
            >
                <p>Steps</p>
            </PanelFrame>,
        );
        expect(
            screen.getByRole("dialog", { name: "Book a time" }),
        ).toHaveAttribute("aria-modal", "true");
    });

    it("Quiet's page still draws its question and its bar", () => {
        render(
            <PageFrame
                look="quiet"
                business="Prana Yoga"
                label="Book a time"
                countText="Step 1 of 3"
                count={{ at: 1, of: 3 }}
                stepName="What"
                onBack={null}
                onClose={() => undefined}
                heading={<h2>What would you like to book?</h2>}
                bar={{
                    summary: "",
                    price: "₹2,500",
                    action: {
                        label: "Continue · ₹2,500",
                        onPress: () => undefined,
                        blocked: false,
                    },
                }}
            >
                <p>Steps</p>
            </PageFrame>,
        );
        expect(
            screen.getByRole("button", { name: "Continue · ₹2,500" }),
        ).toBeVisible();
    });
});

describe("signed in", () => {
    it.each(LOOKS)(
        "%s says Booking as, with Not you?, and no email field",
        async (look) => {
            draw(look, { customer: ASHA }, AT_DETAILS);
            expect(
                await screen.findByText("Booking as Asha Kumar"),
            ).toBeVisible();
            expect(
                screen.getAllByRole("button", { name: "Not you?" }).length,
            ).toBe(1);
            expect(screen.queryByLabelText("Email")).toBeNull();
        },
    );
});

describe("Classic", () => {
    it("books in board C since the switch (C3): the frame, never the numbered steps", () => {
        const { container } = render(
            <BookingFlow
                siteId="site_1"
                page={PAGE}
                apiUrl={API}
                account={account()}
            />,
        );
        expect(
            container.querySelector('[data-booking-frame="sheets"]'),
        ).not.toBeNull();
        expect(
            screen.queryByRole("heading", { name: "What would you like?" }),
        ).toBeNull();
    });

    it("board C draws in Classic's own shapes when given no look (U16)", () => {
        const { container } = render(
            <LookBookingFlow
                siteId="site_1"
                page={PAGE}
                apiUrl={API}
                account={account()}
            />,
        );
        expect(
            container.querySelector('[data-booking-frame="sheets"]'),
        ).not.toBeNull();
        expect(
            screen.getByRole("complementary", { name: "Your booking" }),
        ).toBeVisible();
        fireEvent.click(screen.getByRole("radio", { name: /Private session/ }));
        // Classic's filled button, not a look's sized one.
        const button = action()[0];
        expect(button).toHaveTextContent("Continue · ₹2,500");
        expect(button.className).not.toMatch(/data-site-look/);
    });
});

describe("a demo business, in a look (DEC-188)", () => {
    it.each(["folio", "quiet", "live"] as const)(
        "%s: says it is a demo where Book would be, never paused",
        (look) => {
            render(
                <BookingFlow
                    siteId="site_1"
                    page={{ ...PAGE, paused: true, demo: true }}
                    apiUrl={API}
                    account={account()}
                    look={look}
                />,
            );
            expect(
                screen.getByText(
                    "This is a demo. Booking, paying and sending things are turned off.",
                ),
            ).toBeInTheDocument();
            expect(screen.queryByText(/not taking bookings/i)).toBeNull();
            expect(screen.queryByRole("button", { name: /^Book/ })).toBeNull();
        },
    );
});

describe("booking paused, in a look (DEC-172, U15)", () => {
    it.each(["folio", "quiet", "live"] as const)(
        "%s: says so and offers Message us and Call as buttons, naming no plan",
        (look) => {
            render(
                <BookingFlow
                    siteId="site_1"
                    page={{ ...PAGE, paused: true }}
                    apiUrl={API}
                    account={account()}
                    look={look}
                    reach={{
                        phone: "+918040992210",
                        whatsapp: "https://wa.me/918040992210",
                        email: null,
                    }}
                />,
            );
            expect(
                screen.getByRole("heading", {
                    name: "We’re not taking bookings online right now.",
                }),
            ).toBeInTheDocument();
            const message = screen.getByRole("link", { name: "Message us" });
            expect(message.getAttribute("href")).toBe(
                "https://wa.me/918040992210",
            );
            const call = screen.getByRole("link", {
                name: "Call +91 80409 92210",
            });
            expect(call.getAttribute("href")).toBe("tel:+918040992210");
            // Both are buttons of equal standing: neither is the filled one.
            expect(message.className).toBe(call.className);
            expect(message.className).not.toMatch(/\bbg-site-accent\b/);
            expect(document.body.textContent).not.toMatch(/plan|limit/i);
        },
    );

    it("messages by email when the business has no WhatsApp", () => {
        render(
            <BookingFlow
                siteId="site_1"
                page={{ ...PAGE, paused: true }}
                apiUrl={API}
                account={account()}
                look="quiet"
                reach={{
                    phone: null,
                    whatsapp: null,
                    email: "hello@example.com",
                }}
            />,
        );
        expect(
            screen
                .getByRole("link", { name: "Message us" })
                .getAttribute("href"),
        ).toBe("mailto:hello@example.com");
        expect(screen.queryByRole("link", { name: /^Call/ })).toBeNull();
    });

    it("with no way to reach the business, says to get in touch and offers nothing dead", () => {
        render(
            <BookingFlow
                siteId="site_1"
                page={{ ...PAGE, paused: true }}
                apiUrl={API}
                account={account()}
                look="live"
                reach={{ phone: null, whatsapp: null, email: null }}
            />,
        );
        expect(screen.getByText(/get in touch with/)).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Message us" })).toBeNull();
    });

    it("not open at all says that, in the look", () => {
        render(
            <BookingFlow
                siteId="site_1"
                page={{ ...PAGE, open: false }}
                apiUrl={API}
                account={account()}
                look="folio"
            />,
        );
        expect(
            screen.getByRole("heading", {
                name: "Online booking isn’t open right now.",
            }),
        ).toBeInTheDocument();
    });
});

import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { readBag } from "../shop/bag-store";
import { AccountHome } from "./account-home";
import type {
    AccountOrder,
    AccountOrderDetail,
    AccountView,
    AccountHome as HomeData,
} from "./model";
import { orderLine, stepMark, visitLine } from "./model";
import { orderAgainPick } from "./order-again-pick";
import { AccountOrderPage } from "./order-page";
import { AccountOrders, trackHref } from "./orders-list";

/**
 * The account's Orders tab and Track in jsdom (round-2 plan A, A7): the
 * rows and their buttons, the sheet drawing the API's steps as they come,
 * a refund's line, a treatment's visits, and the failed and missing reads.
 * The look is the browser pass's; this pins the words and the links.
 */

const router = { push: vi.fn(), refresh: vi.fn(), replace: vi.fn() };
vi.mock("next/navigation", () => ({
    useRouter: () => router,
    usePathname: () => "/account/orders",
}));

beforeEach(() => {
    router.replace.mockReset();
});

const READY: AccountOrder = {
    ref: "ord_1",
    number: "1019",
    placedAt: "2026-10-02T06:00:00.000Z",
    total: "450.00",
    currency: "INR",
    open: true,
    status: "Ready",
    fulfilment: "Pick-up",
    items: [{ name: "Sourdough", quantity: 2 }],
    moreItems: 0,
};

const COLLECTED: AccountOrder = {
    ...READY,
    ref: "ord_0",
    number: "1012",
    open: false,
    status: "Collected",
};

const DETAIL: AccountOrderDetail = {
    ref: "ord_1",
    number: "1019",
    placedAt: "2026-10-02T06:00:00.000Z",
    total: "450.00",
    currency: "INR",
    fulfilment: "Pick-up",
    state: "open",
    status: "Ready",
    lines: [{ name: "Sourdough", quantity: 2, kind: "product", visits: null }],
    steps: [
        {
            label: "New",
            state: "done",
            line: "Done",
            at: "2026-10-02T06:00:00.000Z",
        },
        { label: "Preparing", state: "done", line: "Done", at: null },
        {
            label: "Ready",
            state: "now",
            line: "Now · At the counter. Show #1019",
            at: null,
        },
        { label: "Collected", state: "next", line: "Picked up", at: null },
    ],
    courier: null,
    refund: null,
    receipt: null,
};

function draw(
    track: Parameters<typeof AccountOrders>[0]["track"],
    extra: Partial<Parameters<typeof AccountOrders>[0]> = {},
) {
    return render(
        <AccountOrders
            orders={{ ok: true, value: [READY, COLLECTED] }}
            track={track}
            businessName="Rye & Co."
            shopHref={null}
            messagesHref={null}
            {...extra}
        />,
    );
}

describe("the words", () => {
    it("an order's line says when, how much and, on its way, how it leaves", () => {
        expect(orderLine(READY)).toBe("2 Oct 2026 · ₹450 · Pick-up");
        expect(orderLine(COLLECTED)).toBe("2 Oct 2026 · ₹450");
        expect([stepMark("done"), stepMark("now"), stepMark("next")]).toEqual([
            "✓",
            "●",
            "○",
        ]);
        const visit = {
            number: 2,
            startAt: "2026-10-05T04:30:00.000Z",
            timezone: "Asia/Kolkata",
            state: "booked" as const,
        };
        // Still to come: booked.
        expect(visitLine(visit, new Date("2026-10-01T00:00:00Z"))).toEqual({
            title: "Visit 2 · Mon 5 Oct, 10:00 am",
            state: "Booked",
        });
        // Over, and nobody has said how it went: its date alone, never
        // "Booked" (DEC-142).
        expect(visitLine(visit, new Date("2026-10-06T00:00:00Z"))).toEqual({
            title: "Visit 2 · Mon 5 Oct, 10:00 am",
            state: "",
        });
        // Marked by the business: said, whenever it is read.
        expect(
            visitLine(
                { ...visit, state: "done" },
                new Date("2026-10-06T00:00:00Z"),
            ).state,
        ).toBe("Done");
        expect(
            visitLine(
                { ...visit, state: "missed" },
                new Date("2026-10-06T00:00:00Z"),
            ).state,
        ).toBe("Missed");
        expect(
            visitLine({
                number: 3,
                startAt: null,
                timezone: null,
                state: "to-book",
            }),
        ).toEqual({ title: "Visit 3", state: "To book" });
    });
});

describe("Orders", () => {
    it("lists every order with its tag; one on its way has Track, a finished one Details", () => {
        draw(null);
        expect(screen.getByText("#1019 · 2 × Sourdough")).toBeInTheDocument();
        expect(screen.getByText("Ready")).toBeInTheDocument();
        expect(screen.getByText("Collected")).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Track order #1019" }),
        ).toHaveAttribute("href", trackHref("ord_1"));
        expect(
            screen.getByRole("link", { name: "Details of order #1012" }),
        ).toHaveAttribute("href", "/account/orders?order=ord_0");
        // No shop link while the shop doesn't take orders.
        expect(
            screen.queryByRole("link", { name: "Go to the shop" }),
        ).toBeNull();
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("offers the shop when it takes orders, and says so when there are none", () => {
        draw(null, {
            orders: { ok: true, value: [] },
            shopHref: "/shop",
            messagesHref: "/account/messages",
        });
        expect(screen.getByText(/^No orders yet\./)).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Go to the shop" }),
        ).toHaveAttribute("href", "/shop");
        expect(
            screen.getByRole("link", { name: "Send a message" }),
        ).toHaveAttribute("href", "/account/messages");
    });

    it("under a look, an empty list asks about a phone order, with Call and WhatsApp", () => {
        draw(null, {
            orders: { ok: true, value: [] },
            shopHref: null,
            messagesHref: "/account/messages",
            look: "quiet",
            reach: {
                phone: "+919800000000",
                whatsapp: "https://wa.me/919800000000",
                email: null,
            },
        });
        expect(
            screen.getByText(
                /Looking for an order you placed by phone\? Ask the team\./,
            ),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Call" })).toHaveAttribute(
            "href",
            "tel:+919800000000",
        );
        expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveAttribute(
            "href",
            "https://wa.me/919800000000",
        );
        expect(
            screen.getByRole("link", { name: "Send a message" }),
        ).toBeInTheDocument();
    });

    it("Classic's empty list stays as it was", () => {
        draw(null, {
            orders: { ok: true, value: [] },
            shopHref: null,
            messagesHref: "/account/messages",
            reach: { phone: "+919800000000", whatsapp: null, email: null },
        });
        expect(screen.queryByText(/placed by phone/)).toBeNull();
        expect(screen.queryByRole("link", { name: "Call" })).toBeNull();
    });

    it("a failed read says so and never reads as none", () => {
        draw(null, { orders: { ok: false } });
        expect(
            screen.getByText(/Orders couldn't be loaded/),
        ).toBeInTheDocument();
        expect(screen.queryByText(/^No orders yet/)).toBeNull();
    });
});

describe("Track", () => {
    it("draws the API's steps: done, now and next, each with its line", () => {
        draw({ ok: true, order: DETAIL });
        const sheet = screen.getByRole("dialog", { name: "Order #1019" });
        const steps = within(sheet).getAllByRole("listitem");
        expect(steps.map((s) => s.textContent)).toEqual([
            "✓ Done: New2 Oct 2026",
            "✓ Done: PreparingDone",
            "● Now: ReadyNow · At the counter. Show #1019",
            "○ Next: CollectedPicked up",
        ]);
        expect(steps[2]).toHaveAttribute("aria-current", "step");
        expect(
            within(sheet).getByText("Pick-up · 2 × Sourdough"),
        ).toBeInTheDocument();
        // No promise of a text: Saroh sends none about orders.
        expect(sheet.textContent).not.toMatch(/SMS|text you/i);
        // Without Messages (A13), the sheet closes instead.
        fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
        expect(router.replace).toHaveBeenCalledWith("/account/orders", {
            scroll: false,
        });
    });

    it("a pick-up says where to collect it, and when it's open (UX-025)", () => {
        draw({
            ok: true,
            order: {
                ...DETAIL,
                collectFrom: {
                    address: "12 Hill Road, Bandra",
                    hours: "Mon to Sat 10:00 am to 7:00 pm, Sun closed",
                },
            },
        });
        const sheet = screen.getByRole("dialog", { name: "Order #1019" });
        expect(sheet).toHaveTextContent("Pick-up from 12 Hill Road, Bandra");
        expect(sheet).toHaveTextContent(
            "Open Mon to Sat 10:00 am to 7:00 pm, Sun closed",
        );
    });

    it("a shipment links to the courier's tracking; a receipt opens its paper", () => {
        draw({
            ok: true,
            order: {
                ...DETAIL,
                fulfilment: "Shipping",
                receipt: "inv_1",
                courier: {
                    name: "Delhivery",
                    trackingNumber: "DL12345",
                    trackingUrl: "https://track.example.in/DL12345",
                },
            },
        });
        expect(
            screen.getByRole("link", { name: "Track with Delhivery" }),
        ).toHaveAttribute("href", "https://track.example.in/DL12345");
        expect(
            screen.getByRole("link", { name: "See the receipt" }),
        ).toHaveAttribute("href", "/account/receipts/inv_1");
    });

    it("a refunded order says so and where the money goes", () => {
        draw({
            ok: true,
            order: {
                ...DETAIL,
                state: "refunded",
                status: "Refunded",
                refund: "Money back in 5 to 7 days",
                steps: [
                    {
                        label: "New",
                        state: "done",
                        line: "Done",
                        at: "2026-10-02T06:00:00.000Z",
                    },
                    {
                        label: "Refunded",
                        state: "done",
                        line: "Money back in 5 to 7 days",
                        at: null,
                    },
                ],
            },
        });
        const sheet = screen.getByRole("dialog");
        expect(
            within(sheet).getByText("Refunded · Pick-up · 2 × Sourdough"),
        ).toBeInTheDocument();
        expect(
            within(sheet).getByText("Money back in 5 to 7 days"),
        ).toBeInTheDocument();
        expect(
            within(sheet).getByText(
                "The refund goes back to the way you paid.",
            ),
        ).toBeInTheDocument();
    });

    it("a treatment shows the service and its visits, and Message when Messages exists", () => {
        draw(
            {
                ok: true,
                order: {
                    ...DETAIL,
                    fulfilment: "Booking, in person",
                    lines: [
                        {
                            name: "Root canal",
                            quantity: 1,
                            kind: "service",
                            visits: [
                                {
                                    number: 1,
                                    startAt: "2026-10-08T04:30:00.000Z",
                                    timezone: "Asia/Kolkata",
                                    state: "done",
                                },
                                {
                                    number: 2,
                                    startAt: null,
                                    timezone: null,
                                    state: "to-book",
                                },
                            ],
                        },
                    ],
                },
            },
            { messagesHref: "/account/messages" },
        );
        expect(screen.getByText("Root canal · visits")).toBeInTheDocument();
        expect(
            screen.getByText("Visit 1 · Thu 8 Oct, 10:00 am"),
        ).toBeInTheDocument();
        expect(screen.getByText("To book")).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Message Rye & Co." }),
        ).toHaveAttribute("href", "/account/messages");
    });

    it("another customer's order, or a failed read, says so in the sheet", () => {
        const { unmount } = draw({ ok: false, reason: "missing" });
        expect(
            screen.getByText("We couldn't find that order in your account."),
        ).toBeInTheDocument();
        unmount();
        draw({ ok: false, reason: "unavailable" });
        expect(
            screen.getByText(/This order couldn't be loaded/),
        ).toBeInTheDocument();
    });
});

describe("Home's orders", () => {
    it("an order on its way has Track; a finished one has no button", () => {
        const account: AccountView = {
            name: "Farah Khan",
            email: "farah@example.in",
            phone: null,
            businessName: "Rye & Co.",
            tabs: [
                { key: "home", label: "Home" },
                { key: "orders", label: "Orders" },
                { key: "me", label: "Your details" },
            ],
            offers: { appointments: false, orders: true, plans: false },
            bookingsLabel: "Appointments",
            healthNotes: false,
        };
        const home: HomeData = {
            nextBooking: null,
            classes: { ok: true, value: null },
            orders: { ok: true, value: [READY, COLLECTED] },
            plan: { ok: true, value: null },
        };
        render(
            <AccountHome
                account={account}
                home={home}
                api={{ payInvoice: vi.fn(), leaveLine: vi.fn() }}
            />,
        );
        expect(
            screen.getByRole("link", { name: "Track order #1019" }),
        ).toHaveAttribute("href", "/account/orders?order=ord_1");
        expect(
            screen.queryByRole("link", { name: "Details of order #1012" }),
        ).toBeNull();
    });
});

describe("Order again (U13)", () => {
    const SITE = "site_again";
    const SOLD_OUT_TOO: AccountOrderDetail = {
        ...DETAIL,
        state: "done",
        status: "Collected",
        lines: [
            {
                name: "Sourdough",
                quantity: 2,
                kind: "product",
                visits: null,
                photo: { url: "https://example.com/loaf.jpg", alt: null },
                productId: "p_1",
                variantId: "v_1",
                listingId: "l_1",
                offered: true,
            },
            {
                name: "Seeded rye",
                quantity: 1,
                kind: "product",
                visits: null,
                photo: null,
                productId: "p_2",
                variantId: null,
                listingId: "l_2",
                offered: false,
            },
        ],
    };

    beforeEach(() => {
        window.localStorage.clear();
        router.push.mockReset();
    });

    it("puts only what is still sold here in the bag, and says one isn't", async () => {
        render(
            <AccountOrderPage
                lookup={{ ok: true, order: SOLD_OUT_TOO }}
                businessName="Rye & Co."
                messagesHref={null}
                ordersTab
                bagSite={SITE}
            />,
        );
        const items = screen.getByRole("region", { name: "Items" });
        expect(
            within(items).getByText("Quantity 1 · Not sold here any more"),
        ).toBeInTheDocument();
        fireEvent.click(
            within(items).getByRole("button", { name: "Order these again" }),
        );
        // One line, by listing, option and quantity: never a price.
        expect(readBag(SITE)).toEqual([
            { listingId: "l_1", variantId: "v_1", quantity: 2 },
        ]);
        expect(await within(items).findByRole("status")).toHaveTextContent(
            "1 item isn't sold here any more, so it isn't in your bag. View bag",
        );
        expect(
            within(items).getByRole("link", { name: "View bag" }),
        ).toHaveAttribute("href", "/cart");
        expect(router.push).not.toHaveBeenCalled();
    });

    it("with everything still sold, opens the bag", async () => {
        const all = {
            ...SOLD_OUT_TOO,
            lines: [SOLD_OUT_TOO.lines[0]],
        };
        render(
            <AccountOrderPage
                lookup={{ ok: true, order: all }}
                businessName="Rye & Co."
                messagesHref={null}
                ordersTab
                bagSite={SITE}
            />,
        );
        fireEvent.click(
            screen.getByRole("button", { name: "Order these again" }),
        );
        await waitFor(() => expect(router.push).toHaveBeenCalledWith("/cart"));
        expect(readBag(SITE)).toHaveLength(1);
    });

    it("isn't offered while the shop takes no orders, nor when nothing is sold here", () => {
        const { unmount } = render(
            <AccountOrderPage
                lookup={{ ok: true, order: SOLD_OUT_TOO }}
                businessName="Rye & Co."
                messagesHref={null}
                ordersTab
            />,
        );
        expect(
            screen.queryByRole("button", { name: "Order these again" }),
        ).toBeNull();
        unmount();
        render(
            <AccountOrderPage
                lookup={{
                    ok: true,
                    order: { ...SOLD_OUT_TOO, lines: [SOLD_OUT_TOO.lines[1]] },
                }}
                businessName="Rye & Co."
                messagesHref={null}
                ordersTab
                bagSite={SITE}
            />,
        );
        expect(
            screen.queryByRole("button", { name: "Order these again" }),
        ).toBeNull();
    });

    it("from the list, a finished order reads its lines on press", async () => {
        const orderAgain = vi
            .fn()
            .mockResolvedValue(orderAgainPick(SOLD_OUT_TOO.lines));
        render(
            <AccountOrders
                orders={{ ok: true, value: [READY, COLLECTED] }}
                track={null}
                businessName="Rye & Co."
                shopHref="/shop"
                messagesHref={null}
                look="quiet"
                bagSite={SITE}
                orderAgain={orderAgain}
            />,
        );
        // Only a finished order has it; the row is one link to its page.
        expect(
            screen.queryByRole("button", { name: "Order #1019 again" }),
        ).toBeNull();
        expect(
            screen.getByRole("link", { name: /^Order #1012/ }),
        ).toHaveAttribute("href", "/account/orders/ord_0");
        fireEvent.click(
            screen.getByRole("button", { name: "Order #1012 again" }),
        );
        expect(await screen.findByRole("status")).toHaveTextContent(
            /1 item isn't sold here any more/,
        );
        expect(orderAgain).toHaveBeenCalledWith("ord_0");
        expect(readBag(SITE)).toEqual([
            { listingId: "l_1", variantId: "v_1", quantity: 2 },
        ]);
    });

    it("an order that couldn't be read says so, and the bag is untouched", async () => {
        render(
            <AccountOrders
                orders={{ ok: true, value: [COLLECTED] }}
                track={null}
                businessName="Rye & Co."
                shopHref="/shop"
                messagesHref={null}
                bagSite={SITE}
                orderAgain={vi.fn().mockResolvedValue(null)}
            />,
        );
        fireEvent.click(
            screen.getByRole("button", { name: "Order #1012 again" }),
        );
        expect(await screen.findByRole("status")).toHaveTextContent(
            "We couldn't read this order. Try again in a moment.",
        );
        expect(readBag(SITE)).toEqual([]);
    });
});

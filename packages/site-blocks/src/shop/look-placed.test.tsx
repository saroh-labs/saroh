import type { LookId } from "@saroh/block-contract";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { classicTitle } from "../booking-flow/styles";
import { LookOrderPlaced, PlacedSkeleton } from "./look-placed";
import type { OrderConfirmationData } from "./order-confirmation";

/**
 * Order placed (plan U10, board FTS-Placed A): the receipt and what happens
 * next, only what is known, for every look and drawable with none.
 */

const LOOKS: (LookId | undefined)[] = ["folio", "quiet", "live", undefined];

const PAID_DELIVERY: OrderConfirmationData = {
    orderNumber: "CW-1042",
    placedAt: "2026-12-07T10:42:00.000Z",
    currency: "INR",
    lines: [
        {
            name: "Cedar candle",
            variant: "Large",
            quantity: 1,
            amount: "420.00",
        },
        { name: "Linen pouch", variant: null, quantity: 2, amount: "460.00" },
    ],
    subtotal: "880.00",
    delivery: "60.00",
    discount: null,
    total: "940.00",
    fulfilment: {
        type: "LOCAL_DELIVERY",
        label: "Delivery",
        pickup: null,
        deliverTo: {
            name: "Asha Kumar",
            lines: ["Flat 4B, Lake View", "Kolkata 700029"],
        },
    },
    refunded: false,
    toPay: null,
    paidOnline: true,
    reach: "EMAIL",
    email: "asha.kumar@example.com",
    gstin: "29AAAAA0000A1ZY",
    steps: [
        {
            label: "New",
            state: "now",
            line: "We have your order",
            at: "2026-12-07T10:42:00.000Z",
        },
        { label: "Packed", state: "next", line: "Ready to send", at: null },
        { label: "Delivered", state: "next", line: "At your door", at: null },
    ],
};

const ORDERS = "/account/orders?order=o-1";

describe.each(LOOKS)("Order placed (%s)", (look) => {
    it("a paid delivery shows lines, total, address, its first step and the orders link", () => {
        render(
            <LookOrderPlaced
                look={look}
                lookup={{ ok: true, order: PAID_DELIVERY }}
                businessName="Cedar & Wick"
                ordersHref={ORDERS}
            />,
        );
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
            "Thank you",
        );
        expect(screen.getByText(/Order CW-1042 is placed/)).toBeInTheDocument();
        expect(screen.getByText("Cedar candle")).toBeInTheDocument();
        expect(screen.getByText("Linen pouch")).toBeInTheDocument();
        const total = document.querySelector("[data-placed-total]");
        expect(total).toHaveTextContent("Paid");
        expect(total).toHaveTextContent("940");
        expect(screen.getByText("Deliver to")).toBeInTheDocument();
        expect(
            screen.getByText(/Asha Kumar, Flat 4B, Lake View, Kolkata 700029/),
        ).toBeInTheDocument();
        expect(screen.getByText("29AAAAA0000A1ZY")).toBeInTheDocument();
        const steps = document.querySelectorAll("[data-placed-steps] li");
        expect(steps).toHaveLength(3);
        expect(steps[0]).toHaveAttribute("aria-current", "step");
        expect(steps[0]).toHaveAttribute("data-step-state", "now");
        const orders = screen.getByRole("link", {
            name: "See it in your orders",
        });
        expect(orders).toHaveAttribute("href", ORDERS);
        // One filled button: the orders link.
        const filled = document.querySelectorAll("a.bg-site-accent");
        expect(filled).toHaveLength(1);
        expect(filled[0]).toBe(orders);
    });

    it("pay on handover says what's due", () => {
        render(
            <LookOrderPlaced
                look={look}
                lookup={{
                    ok: true,
                    order: {
                        ...PAID_DELIVERY,
                        paidOnline: false,
                        toPay: "Pay on delivery",
                    },
                }}
                businessName="Cedar & Wick"
            />,
        );
        const total = document.querySelector("[data-placed-total]");
        expect(total).toHaveTextContent("To pay on delivery");
        expect(total).toHaveTextContent("940");
        expect(
            screen.getByText(/You'll pay when your order is delivered/),
        ).toBeInTheDocument();
    });

    it("with the account area off there's no orders link (KTD-14)", () => {
        render(
            <LookOrderPlaced
                look={look}
                lookup={{ ok: true, order: PAID_DELIVERY }}
                businessName="Cedar & Wick"
            />,
        );
        expect(
            screen.queryByRole("link", { name: "See it in your orders" }),
        ).toBeNull();
        expect(
            screen.getByRole("link", { name: "Back to the shop" }),
        ).toHaveClass("bg-site-accent");
    });

    it("draws no progress line when the read has no steps", () => {
        const { steps: _, ...order } = PAID_DELIVERY;
        render(
            <LookOrderPlaced
                look={look}
                lookup={{ ok: true, order }}
                businessName="Cedar & Wick"
            />,
        );
        expect(document.querySelector("[data-placed-steps]")).toBeNull();
        expect(screen.queryByText("29AAAAA0000A1ZY")).not.toBeNull();
    });

    it("signed out offers the site's sign-in", () => {
        render(
            <LookOrderPlaced
                look={look}
                lookup={{ ok: false, reason: "signed-out" }}
                businessName="Cedar & Wick"
                signIn={<form aria-label="Sign in" />}
            />,
        );
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
            "Sign in to see this order",
        );
        expect(
            screen.getByRole("form", { name: "Sign in" }),
        ).toBeInTheDocument();
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("another customer's order is not found, with the ways to ask", () => {
        render(
            <LookOrderPlaced
                look={look}
                lookup={{ ok: false, reason: "missing" }}
                businessName="Cedar & Wick"
                reach={{ phone: "+918040992210", whatsapp: null, email: null }}
            />,
        );
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
            "We can't find that order",
        );
        expect(screen.getByRole("link", { name: /^Call / })).toHaveAttribute(
            "href",
            "tel:+918040992210",
        );
        expect(document.body.textContent).not.toMatch(/CW-1042/);
    });

    it("a read that failed says so and offers Try again", () => {
        render(
            <LookOrderPlaced
                look={look}
                lookup={{ ok: false, reason: "unavailable" }}
                businessName="Cedar & Wick"
                retryHref="/shop/order/o-1"
            />,
        );
        expect(screen.getByRole("alert")).toHaveTextContent(
            "We couldn't load your order",
        );
        expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute(
            "href",
            "/shop/order/o-1",
        );
    });
});

describe("Order placed with no look (Classic frame, U16)", () => {
    it("draws in Classic's shapes, never a look's", () => {
        render(
            <LookOrderPlaced
                lookup={{ ok: true, order: PAID_DELIVERY }}
                businessName="Cedar & Wick"
                ordersHref={ORDERS}
            />,
        );
        expect(screen.getByRole("heading", { level: 1 })).toHaveClass(
            ...classicTitle.split(" "),
        );
        for (const el of Array.from(document.querySelectorAll("a"))) {
            expect(el.classList.contains("rounded-site")).toBe(false);
        }
    });
});

describe("Order placed while it loads", () => {
    it("is a busy skeleton in the page's column", () => {
        render(<PlacedSkeleton />);
        const skeleton = screen.getByLabelText("Loading your order");
        expect(skeleton).toHaveAttribute("aria-busy", "true");
        expect(skeleton.className).toContain("max-w-[720px]");
    });
});

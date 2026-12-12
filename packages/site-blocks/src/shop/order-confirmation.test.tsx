import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LookOrderPlaced } from "./look-placed";
import type { OrderConfirmationData } from "./order-confirmation";
import { orderConfirmationHref } from "./order-confirmation";

/**
 * The order confirmation on a merchant's site (round-2 P4), drawn by
 * `LookOrderPlaced` with no look since the Classic switch (DEC-289): the
 * number, what was bought, the money and how it reaches them; back to the
 * shop, and to their Orders only when the account area serves. Never a
 * receipt email that wasn't sent.
 */

const ORDER: OrderConfirmationData = {
    orderNumber: "ORD-019",
    placedAt: "2026-09-29T08:02:00.000Z",
    currency: "INR",
    lines: [
        { name: "Sourdough", variant: "Large", quantity: 2, amount: "500.00" },
        { name: "Rye loaf", variant: null, quantity: 1, amount: "180.00" },
    ],
    subtotal: "680.00",
    delivery: null,
    discount: null,
    total: "680.00",
    fulfilment: {
        type: "PICKUP",
        label: "Pick-up",
        pickup: { name: "Hill Road", address: "12 Hill Road, Bandra" },
        deliverTo: null,
    },
    refunded: false,
    toPay: null,
};

describe("Order placed (P4), with no look", () => {
    it("says when the pick-up place is open (UX-025)", () => {
        render(
            <LookOrderPlaced
                lookup={{
                    ok: true,
                    order: {
                        ...ORDER,
                        fulfilment: {
                            ...ORDER.fulfilment,
                            pickup: {
                                name: "Hill Road",
                                address: "12 Hill Road, Bandra",
                                hours: "Mon to Sat 10:00 am to 7:00 pm, Sun closed",
                            },
                        },
                    },
                }}
                businessName="Rye & Co."
            />,
        );
        expect(document.body).toHaveTextContent(
            "Open Mon to Sat 10:00 am to 7:00 pm, Sun closed",
        );
    });

    it("links to their Orders when the account area serves", () => {
        render(
            <LookOrderPlaced
                lookup={{ ok: true, order: ORDER }}
                businessName="Rye & Co."
                ordersHref="/account/orders?order=ord_1"
            />,
        );
        expect(
            screen.getByRole("link", { name: "See it in your orders" }),
        ).toHaveAttribute("href", "/account/orders?order=ord_1");
    });

    it("says a later refund", () => {
        render(
            <LookOrderPlaced
                lookup={{ ok: true, order: { ...ORDER, refunded: true } }}
                businessName="Rye & Co."
            />,
        );
        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "This order was refunded",
            }),
        ).toBeTruthy();
        expect(screen.getByText("Paid, then refunded")).toBeTruthy();
    });

    it.each([
        ["signed-out", "Sign in to see this order"],
        ["missing", "We can't find that order"],
        ["unavailable", "We couldn't load your order"],
    ] as const)("says what went wrong when %s", (reason, title) => {
        render(
            <LookOrderPlaced
                lookup={{ ok: false, reason }}
                businessName="Rye & Co."
            />,
        );
        expect(
            screen.getByRole("heading", { level: 1, name: title }),
        ).toBeTruthy();
        expect(
            screen.getByRole("link", { name: "Back to the shop" }),
        ).toHaveAttribute("href", "/shop");
    });

    it("says who sold a placed order, in the business's legal name (DEC-121)", () => {
        render(
            <LookOrderPlaced
                lookup={{ ok: true, order: ORDER }}
                businessName="Rye & Co."
                soldBy="Sold by Rye Foods LLP"
            />,
        );
        expect(screen.getByText("Sold by Rye Foods LLP")).toHaveClass(
            "text-site-muted",
        );
        expect(document.body.textContent).not.toMatch(/responsible/);
    });

    it("offers to sign in where the page was opened signed out, ahead of the way back", () => {
        render(
            <LookOrderPlaced
                lookup={{ ok: false, reason: "signed-out" }}
                businessName="Rye & Co."
                signIn={<button type="button">Sign in</button>}
            />,
        );
        expect(
            screen.getByText("Orders show only to whoever placed them."),
        ).toBeTruthy();
        const signIn = screen.getByRole("button", { name: "Sign in" });
        const back = screen.getByRole("link", { name: "Back to the shop" });
        // Sign in leads; the shop is the other way out.
        expect(
            signIn.compareDocumentPosition(back) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(back.className).not.toContain("bg-site-accent");
    });

    it.each(["missing", "unavailable"] as const)(
        "offers no sign-in when the order is %s: signing in wouldn't mend it",
        (reason) => {
            render(
                <LookOrderPlaced
                    lookup={{ ok: false, reason }}
                    businessName="Rye & Co."
                    signIn={<button type="button">Sign in</button>}
                />,
            );
            expect(screen.queryByRole("button", { name: "Sign in" })).toBe(
                null,
            );
            expect(
                screen.getByRole("link", { name: "Back to the shop" })
                    .className,
            ).toContain("bg-site-accent");
        },
    );

    it("keeps the customer on the business's own site", () => {
        expect(orderConfirmationHref("ord_1")).toBe("/shop/order/ord_1");
        expect(orderConfirmationHref("a/b")).toBe("/shop/order/a%2Fb");
    });
});

describe("the order page says whether a message is coming", () => {
    it("says the address it emailed when the business's email sends the notice", () => {
        render(
            <LookOrderPlaced
                lookup={{
                    ok: true,
                    order: {
                        ...ORDER,
                        reach: "EMAIL_AND_ACCOUNT",
                        email: "asha@example.com",
                    },
                }}
                businessName="Rye & Co."
            />,
        );
        expect(document.body).toHaveTextContent(
            "We've emailed asha@example.com.",
        );
    });

    it("says it is saved in their account otherwise, and claims no email", () => {
        render(
            <LookOrderPlaced
                lookup={{
                    ok: true,
                    order: {
                        ...ORDER,
                        reach: "NONE",
                        email: "asha@example.com",
                    },
                }}
                businessName="Rye & Co."
            />,
        );
        expect(document.body).toHaveTextContent("It's saved in your account.");
        expect(document.body.textContent).not.toMatch(/emailed/);
    });

    it("says neither about an order that was refunded", () => {
        render(
            <LookOrderPlaced
                lookup={{
                    ok: true,
                    order: {
                        ...ORDER,
                        refunded: true,
                        reach: "EMAIL",
                        email: "asha@example.com",
                    },
                }}
                businessName="Rye & Co."
            />,
        );
        expect(document.body.textContent).not.toMatch(/emailed|saved in/);
    });
});

describe("the GST on a placed order's lines", () => {
    it("says it under each line that has some, in the bag's words", () => {
        const { container } = render(
            <LookOrderPlaced
                lookup={{
                    ok: true,
                    order: {
                        ...ORDER,
                        lines: [
                            {
                                name: "Sourdough",
                                variant: "Large",
                                quantity: 1,
                                amount: "1180.00",
                                gst: {
                                    mode: "ADDED" as const,
                                    rate: "18",
                                    listCents: 100000,
                                    gstCents: 18000,
                                    payCents: 118000,
                                },
                            },
                            {
                                name: "Rye loaf",
                                variant: null,
                                quantity: 1,
                                amount: "1000.00",
                                gst: {
                                    mode: "INCLUDED" as const,
                                    rate: "18",
                                    listCents: 100000,
                                    gstCents: 15254,
                                    payCents: 100000,
                                },
                            },
                            {
                                name: "Milk",
                                variant: null,
                                quantity: 1,
                                amount: "60.00",
                                gst: null,
                            },
                        ],
                    },
                }}
                businessName="Rye & Co."
            />,
        );
        expect(
            Array.from(container.querySelectorAll("[data-line-gst]")).map(
                (n) => n.textContent,
            ),
        ).toEqual(["₹1,000 + ₹180 GST (18%)", "includes ₹152.54 GST (18%)"]);
    });

    it("says nothing on an order with none", () => {
        const { container } = render(
            <LookOrderPlaced
                lookup={{ ok: true, order: ORDER }}
                businessName="Rye & Co."
            />,
        );
        expect(container.querySelector("[data-line-gst]")).toBeNull();
        expect(container.textContent).not.toContain("GST");
    });
});

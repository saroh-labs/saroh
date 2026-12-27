import { describe, expect, it } from "vitest";

import type { BookingPageLookup } from "./booking-page";
import { routeModulesOf, routeStatesOf } from "./route-states";

describe("the modules a page's buttons go to (KTD-9)", () => {
    it("reads the hero's two buttons and the Big button's", () => {
        expect(
            Array.from(
                routeModulesOf([
                    {
                        type: "hero",
                        content: {
                            cta: { href: "/shop" },
                            secondaryCta: { href: "/book?service=x" },
                        },
                    },
                    { type: "cta", content: { href: "/checkout" } },
                    { type: "richText", content: { href: "/book" } },
                ]),
            ).sort(),
        ).toEqual(["BOOK", "SHOP"]);
    });

    it("asks about bookings on a gym look's page, whose coaches and classes offer Book, and for the steps' button", () => {
        const coaches = [{ type: "person", content: {} }];
        expect(Array.from(routeModulesOf(coaches, "flow"))).toEqual(["BOOK"]);
        expect(routeModulesOf(coaches, "folio").size).toBe(0);
        expect(
            Array.from(
                routeModulesOf([
                    {
                        type: "features",
                        content: { button: { href: "/book" } },
                    },
                ]),
            ),
        ).toEqual(["BOOK"]);
    });

    it("asks for nothing when no button goes to a module", () => {
        expect(
            routeModulesOf([
                { type: "hero", content: { cta: { href: "/about" } } },
                { type: "cta", content: { href: "tel:+910000001001" } },
            ]).size,
        ).toBe(0);
    });
});

describe("the states, from the reads", () => {
    const booking = (open: boolean, services: number) =>
        ({
            ok: true,
            page: { open, services: Array.from({ length: services }) },
        }) as unknown as BookingPageLookup;

    it("a shop that serves is on; a 404 is off; a failed read says nothing", () => {
        expect(routeStatesOf({ ok: true, data: {} }, null)).toEqual({
            SHOP: "on",
        });
        expect(routeStatesOf({ ok: false, reason: "missing" }, null)).toEqual({
            SHOP: "off",
        });
        expect(
            routeStatesOf({ ok: false, reason: "unavailable" }, null),
        ).toEqual({});
    });

    it("bookings are on only while the booking page offers something", () => {
        expect(routeStatesOf(null, booking(true, 2))).toEqual({ BOOK: "on" });
        expect(routeStatesOf(null, booking(false, 2))).toEqual({
            BOOK: "off",
        });
        expect(routeStatesOf(null, booking(true, 0))).toEqual({
            BOOK: "off",
        });
        expect(
            routeStatesOf(null, { ok: false, reason: "unavailable" }),
        ).toEqual({});
    });
});

import { describe, expect, it } from "vitest";

import type { CheckoutQuote, QuoteLine } from "./api";
import { returnsLines } from "./bag-lines";
import { holdReason, overStock, stockNotice } from "./checkout-helpers";
import { cleanCode, codeSettled } from "./code-field";

const line = (over: Partial<QuoteLine> = {}): QuoteLine => ({
    listingId: "l-1",
    variantId: null,
    slug: "kurta",
    name: "Linen kurta",
    variantTitle: null,
    image: null,
    unitPrice: "100.00",
    quantity: 2,
    amount: "200.00",
    state: "ok",
    available: null,
    ...over,
});

const quote = (over: Partial<CheckoutQuote> = {}): CheckoutQuote => ({
    currency: "INR",
    lines: [line()],
    ways: [{ type: "PICKUP", label: "Pick-up", fee: null }],
    fulfilment: "PICKUP",
    subtotal: "200.00",
    delivery: "0.00",
    total: "200.00",
    ready: true,
    ...over,
});

/** The bag never asks for more than is left, and says why (UX-058). */
describe("overStock and stockNotice", () => {
    it("caps a line asking for more than is left, and says so", () => {
        const over = overStock([line({ state: "short", available: 1 })]);
        expect(over.map((o) => o.left)).toEqual([1]);
        expect(stockNotice(over)).toBe(
            "Only 1 left, so we've set your bag to 1.",
        );
    });

    it("leaves a line that fits, or one sold out, alone", () => {
        expect(
            overStock([line(), line({ state: "sold-out", available: 0 })]),
        ).toEqual([]);
        expect(stockNotice([])).toBeNull();
    });

    it("names each line when several are capped", () => {
        const over = overStock([
            line({ state: "short", available: 1, variantTitle: "M" }),
            line({
                listingId: "l-2",
                name: "Tote",
                state: "short",
                available: 2,
                quantity: 3,
            }),
        ]);
        expect(stockNotice(over)).toBe(
            "Fewer are left than you asked for, so we've set Linen kurta (M) to 1, Tote to 2.",
        );
    });
});

describe("holdReason", () => {
    const base = { way: "PICKUP" as const, addressOk: true, payable: true };

    it("says nothing while the quote is on its way, or when it can be placed", () => {
        expect(holdReason({ ...base, quote: null })).toBeNull();
        expect(holdReason({ ...base, quote: quote() })).toBeNull();
    });

    it("says why the button is held", () => {
        expect(
            holdReason({
                ...base,
                quote: quote({
                    lines: [line({ state: "sold-out", available: 0 })],
                }),
            }),
        ).toBe("Take out what's sold out to continue.");
        expect(
            holdReason({
                ...base,
                quote: quote({ lines: [line({ state: "gone" })] }),
            }),
        ).toBe("Take out what's no longer sold to continue.");
        expect(
            holdReason({
                ...base,
                way: null,
                quote: quote({ fulfilment: null }),
            }),
        ).toBe("Choose how your order reaches you.");
        expect(holdReason({ ...base, addressOk: false, quote: quote() })).toBe(
            "Add the address to deliver to.",
        );
    });
});

describe("the bag's discount code (DEC-104)", () => {
    it("tidies a code as the shop stores it, and refuses what can't be one", () => {
        expect(cleanCode("  save10 ")).toBe("SAVE10");
        expect(cleanCode("")).toBeNull();
        expect(cleanCode("two words")).toBeNull();
        expect(cleanCode("X".repeat(33))).toBeNull();
    });

    it("waits for the quote that judged the code, and not on an older API", () => {
        const base = {
            currency: "INR",
            lines: [],
            ways: [],
            fulfilment: null,
            subtotal: "0.00",
            delivery: "0.00",
            total: "0.00",
            ready: false,
        };
        expect(codeSettled(null, "SAVE10")).toBe(false);
        expect(codeSettled({ ...base, discount: null }, "SAVE10")).toBe(false);
        expect(
            codeSettled(
                {
                    ...base,
                    discount: { code: "SAVE10", applied: true, amount: "5.00" },
                },
                "SAVE10",
            ),
        ).toBe(true);
        expect(codeSettled({ ...base, discount: null }, null)).toBe(true);
        // An API before site codes never answers for one.
        expect(codeSettled(base, "SAVE10")).toBe(true);
    });
});

describe("returnsLines", () => {
    it("says one rule once when every line shares it", () => {
        expect(
            returnsLines([
                line({ returns: "Exchange within 7 days" }),
                line({
                    listingId: "l-2",
                    name: "Cotton scarf",
                    returns: " Exchange within 7 days ",
                }),
            ]),
        ).toEqual(["Returns: Exchange within 7 days"]);
    });

    it("names the products a rule covers when the bag holds more than one, or some have none", () => {
        expect(
            returnsLines([
                line({ returns: "Exchange within 7 days" }),
                line({
                    listingId: "l-2",
                    name: "Cotton scarf",
                    returns: "No returns on sale items",
                }),
                line({ listingId: "l-3", name: "Tote bag", returns: null }),
            ]),
        ).toEqual([
            "Returns for Linen kurta: Exchange within 7 days",
            "Returns for Cotton scarf: No returns on sale items",
        ]);
    });

    it("says nothing with no rule, and nothing for a line no longer sold", () => {
        expect(returnsLines([line(), line({ returns: " " })])).toEqual([]);
        expect(
            returnsLines([line({ state: "gone", returns: "Old rule" })]),
        ).toEqual([]);
    });
});

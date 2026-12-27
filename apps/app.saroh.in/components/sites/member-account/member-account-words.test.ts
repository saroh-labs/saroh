import { describe, expect, it } from "vitest";

import { rowsFor, savedWords } from "./member-account-words";

const ON = {
    membership: true,
    visits: true,
    packs: true,
    invoices: true,
    payOnline: true,
};

describe("member account words (DEC-316)", () => {
    it("says what members will notice", () => {
        expect(savedWords({ visits: false })).toBe(
            "Visits hidden from members.",
        );
        expect(savedWords({ invoices: true })).toBe(
            "Invoices and payments shown to members.",
        );
    });

    it("hides Pay while invoices are off", () => {
        expect(rowsFor(ON).map((r) => r.key)).toContain("payOnline");
        expect(
            rowsFor({ ...ON, invoices: false }).map((r) => r.key),
        ).not.toContain("payOnline");
    });
});

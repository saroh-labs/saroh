import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import { bookingSub } from "../account/bookings-model";
import { payingWords } from "../booking-flow/look-paying";
import { laterWords, payLaterText } from "../booking-flow/model";
import { payInPersonWords } from "./pay-in-person";

/**
 * Where people pay in person is the merchant's word (plan 2026-12-07-001
 * KTD-11), through one helper, "at the desk" only as its default.
 */

describe("payInPersonWords", () => {
    it("is the business's words, trimmed, or at the desk without any", () => {
        expect(payInPersonWords("at the salon")).toBe("at the salon");
        expect(payInPersonWords("  at the studio ")).toBe("at the studio");
        expect(payInPersonWords(undefined)).toBe("at the desk");
        expect(payInPersonWords(null)).toBe("at the desk");
        expect(payInPersonWords("   ")).toBe("at the desk");
        expect(payInPersonWords(7)).toBe("at the desk");
    });

    it("reaches every line that says it", () => {
        const visit = { online: false };
        expect(laterWords(visit, "Mira", "at the salon")).toMatchObject({
            label: "Pay at the salon",
            confirm: "Book and pay at the salon",
        });
        expect(laterWords(visit, "Mira").label).toBe("Pay at the desk");
        expect(payLaterText("₹800", false, "Mira", "at the salon")).toBe(
            "Pay ₹800 at the salon when you arrive.",
        );
        expect(
            payingWords({
                status: "failed",
                started: true,
                payError: null,
                place: "at the salon",
            }).body,
        ).toBe("Try again, or pay at the salon instead.");
        const row = {
            ref: "bk_1",
            service: "Haircut",
            startAt: "2026-09-20T04:30:00.000Z",
            timezone: "Asia/Kolkata",
            staff: null,
            online: false,
            state: "booked",
            paid: { how: "desk", amount: "800.00", currency: "INR" },
        } as unknown as Parameters<typeof bookingSub>[0];
        expect(bookingSub(row, "at the salon")).toBe("Paid ₹800 at the salon");
        expect(bookingSub(row)).toBe("Paid ₹800 at the desk");
    });
});

/** Every source file of the package, tests left out. */
function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return sources(path);
        return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)
            ? [path]
            : [];
    });
}

describe("no hard-coded pay-in-person place", () => {
    it('says "at the desk" only as the helper\'s default', () => {
        const root = join(__dirname, "..");
        const found = sources(root)
            .filter((path) => !path.endsWith("pay-in-person.ts"))
            .filter((path) => {
                // Comments may name the default; code may not.
                const code = readFileSync(path, "utf8")
                    .replace(/\/\*[\s\S]*?\*\//g, "")
                    .replace(/(^|[^:])\/\/.*$/gm, "$1");
                return /at the (front )?desk/i.test(code);
            })
            .map((path) => relative(root, path));
        expect(found).toEqual([]);
    });
});

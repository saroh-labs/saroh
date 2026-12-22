import { describe, expect, it } from "vitest";

import { bookedOf, classMonthWords, membershipOffer } from "./booked";

const ZONE = "Asia/Kolkata";
// 22 Dec 2026, 9 pm in Kolkata.
const NOW = Date.parse("2026-12-22T15:30:00Z");

describe("a membership's classes, worded by the class's month (DEC-315)", () => {
    it("says this month for a class this month, and names another month", () => {
        expect(classMonthWords("2026-12-28T01:00:00Z", ZONE, NOW)).toBe(
            "this month",
        );
        expect(classMonthWords("2027-01-04T01:00:00Z", ZONE, NOW)).toBe(
            "in January",
        );
        // Late on 31 Dec in UTC is already 1 Jan in Kolkata.
        expect(classMonthWords("2026-12-31T19:00:00Z", ZONE, NOW)).toBe(
            "in January",
        );
        // The same month a year on is not this month.
        expect(classMonthWords("2027-12-02T01:00:00Z", ZONE, NOW)).toBe(
            "in December",
        );
    });

    it("words the desk's offer and the done screen by the class's month", () => {
        const when = { startAt: "2027-01-04T01:00:00Z", zone: ZONE, now: NOW };
        expect(
            membershipOffer({ name: "8 classes a month", left: 3 }, when),
        ).toBe(
            "8 classes a month · 3 left in January, 2 after this. Cancelling gives it back.",
        );
        expect(
            membershipOffer(
                { name: "8 classes a month", left: 3 },
                { ...when, startAt: "2026-12-28T01:00:00Z" },
            ),
        ).toBe(
            "8 classes a month · 3 left this month, 2 after this. Cancelling gives it back.",
        );
        const booked = bookedOf({
            bookingId: "b1",
            customer: "Riya Menon",
            phone: null,
            service: { name: "Strength", minutes: 60 },
            person: null,
            startAt: when.startAt,
            zone: ZONE,
            now: NOW,
            amount: null,
            pay: { kind: "membership", left: 2 },
            business: null,
        });
        expect(booked.pay.sub).toBe(
            "2 left in January after this. Cancelling gives it back.",
        );
    });
});

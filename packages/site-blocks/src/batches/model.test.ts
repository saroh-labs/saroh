import { describe, expect, it } from "vitest";

import {
    batchIcs,
    capWords,
    daysText,
    doneWords,
    firstClassOn,
    heldUntilWords,
    inFilter,
    joinLabel,
    lengthText,
    payRow,
    signedInPlan,
    startChoices,
    timeText,
    waitlistWords,
    weekLetters,
} from "./model";

describe("batch words (DEC-315)", () => {
    it("says the days as the boards do", () => {
        expect(daysText([1, 2, 3, 4, 5])).toBe("Mon to Fri");
        expect(daysText([5, 1, 3])).toBe("Mon, Wed and Fri");
        expect(daysText([2, 4])).toBe("Tue and Thu");
        expect(daysText([6, 0])).toBe("Sat and Sun");
        expect(daysText([3])).toBe("Wed");
    });

    it("lights the batch's days, Monday first", () => {
        expect(weekLetters([2, 4]).map((d) => (d.on ? d.letter : "."))).toEqual(
            [".", "T", ".", "T", ".", ".", "."],
        );
    });

    it("one time and length format", () => {
        expect(timeText(390)).toBe("6:30 am");
        expect(timeText(1140)).toBe("7:00 pm");
        expect(lengthText(60)).toBe("60 min");
    });

    it("filters weekdays and weekends", () => {
        expect(inFilter([6, 0], "weekdays")).toBe(false);
        expect(inFilter([6, 0], "weekends")).toBe(true);
    });

    it("warns past a capped membership and says what fits", () => {
        expect(capWords(3, 12)).toEqual({
            over: true,
            text: "That is about 13 classes a month, more than the 12 in your membership. Pick 2 days, or drop in on the others.",
        });
        expect(capWords(2, 12)?.text).toBe(
            "About 9 classes a month. Your membership has 12.",
        );
        expect(capWords(5, null)).toBeNull();
    });

    it("never asks a member to drop days from a batch joined whole", () => {
        expect(capWords(5, 12, false)?.text).toBe(
            "This batch is about 22 classes a month, and your membership has 12. It covers fewer classes than this batch needs.",
        );
        expect(joinLabel([1, 2, 3, 4, 5], "2026-12-22", 12, false)).toEqual({
            label: "Your membership has too few classes",
            off: true,
        });
        // Too small for even one day: never "Pick 0 days".
        expect(capWords(2, 2)?.text).not.toContain("0 days");
    });

    it("the join button says what happens", () => {
        expect(joinLabel([1, 2, 3, 4, 5], "2026-12-22", null).label).toBe(
            "Join Mon to Fri from 22 Dec",
        );
        expect(joinLabel([1, 4], "2026-12-22", 12).label).toBe(
            "Join Mon and Thu from 22 Dec",
        );
        expect(joinLabel([], "2026-12-22", null)).toEqual({
            label: "Pick at least one day",
            off: true,
        });
        expect(joinLabel([1, 3, 5], "2026-12-22", 12)).toEqual({
            label: "Choose up to 2 days",
            off: true,
        });
    });

    it("starts this week, next week or in two", () => {
        const c = startChoices(
            "Asia/Kolkata",
            new Date("2026-12-22T04:00:00Z"),
        );
        expect(c.map((x) => `${x.label} ${x.sub}`)).toEqual([
            "22 Dec This week",
            "28 Dec Next week",
            "4 Jan In 2 weeks",
        ]);
    });

    it("says an unlimited membership is included", () => {
        expect(
            payRow({
                kind: "MEMBERSHIP",
                id: "s",
                name: "Coached strength",
                left: null,
                allowance: null,
                resetsOn: "2027-01-01",
            }),
        ).toEqual({
            name: "Coached strength",
            sub: "Unlimited classes · renews 1 Jan",
            tag: "Included",
        });
    });
});

describe("a freed place (DEC-315)", () => {
    it("says the hold, or the straight-away place, as the business chose", () => {
        expect(waitlistWords({})).toContain(
            "email you and hold it for 12 hours",
        );
        expect(waitlistWords({ freedPlace: "AUTO" })).toBe(
            "When a place opens it's yours, and your classes are booked.",
        );
    });

    it("says until when, in the class's zone", () => {
        expect(heldUntilWords("2026-12-23T13:00:00Z", "Asia/Kolkata")).toBe(
            "Wed 23 Dec, 6:30 pm",
        );
    });
});

describe("after joining (FD-VG6-2A)", () => {
    const zone = "Asia/Kolkata";
    // Tue 22 Dec 2026, 8:40 pm in India.
    const now = new Date("2026-12-22T15:10:00Z");

    it("says the first class, not the start week's day", () => {
        // A 6:30 pm batch Mon to Fri, joined this week on Tuesday evening.
        expect(
            firstClassOn({
                startsOn: "2026-12-22",
                days: [1, 2, 3, 4, 5],
                startMinute: 18 * 60 + 30,
                zone,
                now,
            }),
        ).toBe("2026-12-23");
        // Still to come today: today.
        expect(
            firstClassOn({
                startsOn: "2026-12-22",
                days: [2],
                startMinute: 21 * 60,
                zone,
                now,
            }),
        ).toBe("2026-12-22");
        // Mon and Thu from next week's Monday, Monday full.
        expect(
            firstClassOn({
                startsOn: "2026-12-28",
                days: [1, 4],
                startMinute: 7 * 60,
                zone,
                now,
                full: ["2026-12-28T01:30:00Z"],
            }),
        ).toBe("2026-12-31");
        const words = doneWords({
            batch: { name: "Morning strength", startMinute: 6 * 60 + 30 },
            days: [1, 2, 3, 4, 5],
            startsOn: "2026-12-22",
            joined: { status: "ACTIVE", booked: 7, full: [], position: null },
            pay: {
                kind: "MEMBERSHIP",
                id: "s",
                name: "Unlimited",
                left: null,
                allowance: null,
                resetsOn: "2027-01-05",
            },
            businessName: "Ironworks",
            zone,
            now,
        });
        expect(words.line).toContain("from 23 Dec.");
    });

    it("promises only what happened and what the business does", () => {
        const said = (
            joined: Partial<Parameters<typeof doneWords>[0]["joined"]>,
            over: Partial<Parameters<typeof doneWords>[0]> = {},
        ) =>
            doneWords({
                batch: { name: "Morning strength", startMinute: 390 },
                days: [1, 3],
                startsOn: "2026-12-28",
                joined: {
                    status: "ACTIVE",
                    booked: 4,
                    full: [],
                    position: null,
                    ...joined,
                },
                pay: {
                    kind: "MEMBERSHIP",
                    id: "s",
                    name: "Unlimited",
                    left: null,
                    allowance: null,
                    resetsOn: "2027-01-05",
                },
                businessName: "Ironworks",
                zone,
                now,
                ...over,
            }).sub;
        expect(said({})).not.toContain("remind");
        expect(said({}, { reminds: true })).toContain(
            "remind you the day before",
        );
        expect(said({ booked: 0 })).toBe(
            "Your place is kept. No class is booked yet: each one is booked as its date opens.",
        );
        // A day the business is closed, or the coach is off.
        const closed = ["2026-12-28T01:00:00Z", "2027-01-06T01:00:00Z"];
        expect(said({ closed })).toBe(
            "Every class is booked for you and paid with your membership. No class on 28 Dec and 6 Jan.",
        );
        expect(said({ closed, booked: 0 })).toContain("No class on 28 Dec");
        expect(
            firstClassOn({
                startsOn: "2026-12-28",
                days: [1, 3],
                startMinute: 390,
                zone,
                now,
                full: closed,
            }),
        ).toBe("2026-12-30");
        expect(said({ status: "PENDING", booked: 0 })).toBe(
            "Ironworks will say yes or no, and no class is booked until then. Their answer shows here.",
        );
    });

    it("makes a weekly calendar entry in the business's zone", () => {
        const ics = batchIcs({
            id: "b1",
            name: "Morning strength",
            businessName: "Ironworks, Bandra",
            days: [5, 1, 3],
            firstOn: "2026-12-23",
            startMinute: 6 * 60 + 30,
            durationMinutes: 60,
            zone,
            now,
        });
        expect(ics).toContain("DTSTART;TZID=Asia/Kolkata:20261223T063000");
        expect(ics).toContain("DTEND;TZID=Asia/Kolkata:20261223T073000");
        expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR");
        expect(ics).toContain("SUMMARY:Morning strength · Ironworks\\, Bandra");
        expect(ics.split("\r\n").length).toBeGreaterThan(5);
        expect(ics).not.toContain("EXDATE");
        // A day with no class for them is left out of the entry.
        expect(
            batchIcs({
                id: "b1",
                name: "Morning strength",
                businessName: "Ironworks",
                days: [5, 1, 3],
                firstOn: "2026-12-23",
                startMinute: 390,
                durationMinutes: 60,
                zone,
                now,
                skip: ["2026-12-21T01:00:00Z", "2027-01-01T01:00:00Z"],
            }),
        ).toContain("EXDATE;TZID=Asia/Kolkata:20270101T063000\r\n");
    });

    it("names the membership they're signed in with", () => {
        const pay = (allowance: number | null) => ({
            batchId: "b",
            pays: [
                {
                    kind: "MEMBERSHIP" as const,
                    id: "s",
                    name: "Coached strength",
                    left: allowance,
                    allowance,
                    resetsOn: "2027-01-01",
                },
            ],
            joined: null,
            position: null,
        });
        expect(
            signedInPlan({ batches: [pay(null)], ended: null, plans: [] }),
        ).toEqual({ name: "Coached strength", words: "unlimited classes" });
        expect(
            signedInPlan({ batches: [pay(12)], ended: null, plans: [] })?.words,
        ).toBe("12 classes a month");
        expect(
            signedInPlan({ batches: [], ended: null, plans: [] }),
        ).toBeNull();
        const unlimited = pay(null);
        unlimited.pays[0].name = "Unlimited";
        expect(
            signedInPlan({ batches: [unlimited], ended: null, plans: [] })
                ?.words,
        ).toBeNull();
    });
});

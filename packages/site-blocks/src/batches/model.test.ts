import { describe, expect, it } from "vitest";

import {
    capWords,
    daysText,
    heldUntilWords,
    inFilter,
    joinLabel,
    lengthText,
    payRow,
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

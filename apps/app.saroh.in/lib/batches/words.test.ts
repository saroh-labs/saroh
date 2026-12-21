import { describe, expect, it } from "vitest";

import { daysText, fillText, minuteOf, timeText } from "./words";

describe("batch words (DEC-315)", () => {
    it("says days as the boards do", () => {
        expect(daysText([1, 2, 3, 4, 5])).toBe("Mon to Fri");
        expect(daysText([5, 1, 3])).toBe("Mon, Wed and Fri");
        expect(daysText([2, 4])).toBe("Tue and Thu");
        expect(daysText([6, 0])).toBe("Sat and Sun");
        expect(daysText([3])).toBe("Wed");
    });

    it("says times and fill", () => {
        expect(timeText(390)).toBe("6:30 am");
        expect(timeText(780)).toBe("1:00 pm");
        expect(timeText(0)).toBe("12:00 am");
        expect(minuteOf("19:00")).toBe(1140);
        expect(
            fillText({ joined: 12, pending: 0, places: 12, waiting: 2 }),
        ).toBe("12 of 12 · 2 waiting");
        expect(
            fillText({ joined: 9, pending: 0, places: 12, waiting: 0 }),
        ).toBe("9 of 12 joined");
    });
});

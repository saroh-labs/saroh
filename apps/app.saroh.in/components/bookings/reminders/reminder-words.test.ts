import { describe, expect, it } from "vitest";

import { hourWords, hoursKey, savedWords } from "./reminder-words";

describe("Bookings › Reminders words", () => {
    it("says each change as the toast does", () => {
        expect(savedWords({ showCoach: false })).toBe(
            "Coach's name off. Saved.",
        );
        expect(savedWords({ links: "CODE" })).toBe(
            "Links ask for a sign-in code. Saved.",
        );
        expect(savedWords({ dayBeforeChannel: "BOTH" })).toBe(
            "Day before: email and WhatsApp. Saved.",
        );
        expect(savedWords({ soonChannel: "EMAIL" })).toBe(
            "2 hours before: email. Saved.",
        );
        expect(savedWords({ fromHour: 7, untilHour: 21 })).toBe(
            "Sending hours 7 am to 9 pm. Saved.",
        );
        expect(savedWords({ freeCancelHours: 12 })).toBe(
            "Free to move or cancel until 12 hours before. Saved.",
        );
    });

    it("keys the sending hours and says an hour", () => {
        expect(hoursKey({ fromHour: 6, untilHour: 22 })).toBe("6-22");
        expect(hourWords(21)).toBe("9 pm");
        expect(hourWords(12)).toBe("noon");
    });
});

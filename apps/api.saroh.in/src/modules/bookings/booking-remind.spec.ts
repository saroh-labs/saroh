import type { RemindableBooking, ReminderSwitches } from "./booking-remind";
import { dayBeforeAt, reminderEventKey, remindersDue } from "./booking-remind";

const ZONE = "Asia/Kolkata";
const HOURS = { fromHour: 7, untilHour: 21 };
const ALL: ReminderSwitches = {
    dayBefore: true,
    soon: true,
    dayBeforeClasses: true,
    dayBeforeOneToOne: true,
    soonClasses: true,
    soonOneToOne: true,
};
/** An Indian wall-clock time as an instant: "2026-12-23T06:30". */
const ist = (s: string) => new Date(`${s}:00+05:30`);

function booking(over: Partial<RemindableBooking> = {}): RemindableBooking {
    return {
        startAt: ist("2026-12-23T18:00"),
        createdAt: ist("2026-12-01T10:00"),
        status: "CONFIRMED",
        outcome: null,
        courseEnrollmentId: null,
        contactId: "c1",
        isClass: true,
        ...over,
    };
}

describe("booking reminders", () => {
    it("keys each reminder once per booking", () => {
        expect(reminderEventKey("24h", "b1")).toBe("reminder:24h:b1");
        expect(reminderEventKey("2h", "b1")).toBe("reminder:2h:b1");
    });

    it("sends the day-before one 24 hours before", () => {
        const b = booking();
        expect(
            remindersDue(b, ist("2026-12-22T17:45"), ZONE, HOURS, ALL),
        ).toEqual([]);
        expect(
            remindersDue(b, ist("2026-12-22T18:00"), ZONE, HOURS, ALL),
        ).toEqual(["24h"]);
    });

    it("moves an early class's day-before reminder into the sending hours", () => {
        expect(dayBeforeAt(ist("2026-12-23T06:30"), ZONE, HOURS)).toEqual(
            ist("2026-12-22T07:00"),
        );
        expect(dayBeforeAt(ist("2026-12-23T22:00"), ZONE, HOURS)).toEqual(
            ist("2026-12-22T20:45"),
        );
    });

    it("sends nothing outside the sending hours", () => {
        const b = booking({ startAt: ist("2026-12-23T06:30") });
        expect(
            remindersDue(b, ist("2026-12-22T06:45"), ZONE, HOURS, ALL),
        ).toEqual([]);
    });

    it("sends the 2-hour one only when that falls in the hours", () => {
        const evening = booking();
        expect(
            remindersDue(evening, ist("2026-12-23T16:00"), ZONE, HOURS, ALL),
        ).toEqual(["2h"]);
        const early = booking({ startAt: ist("2026-12-23T08:00") });
        expect(
            remindersDue(early, ist("2026-12-23T07:15"), ZONE, HOURS, ALL),
        ).toEqual([]);
    });

    it("skips bookings made late, cancelled, marked or a course's", () => {
        const now = ist("2026-12-22T18:00");
        expect(
            remindersDue(
                booking({ createdAt: ist("2026-12-22T17:00") }),
                now,
                ZONE,
                HOURS,
                ALL,
            ),
        ).toEqual([]);
        expect(
            remindersDue(
                booking({ status: "CANCELLED" }),
                now,
                ZONE,
                HOURS,
                ALL,
            ),
        ).toEqual([]);
        expect(
            remindersDue(
                booking({ outcome: "ATTENDED" }),
                now,
                ZONE,
                HOURS,
                ALL,
            ),
        ).toEqual([]);
        expect(
            remindersDue(
                booking({ courseEnrollmentId: "e1" }),
                now,
                ZONE,
                HOURS,
                ALL,
            ),
        ).toEqual([]);
        expect(
            remindersDue(booking({ contactId: null }), now, ZONE, HOURS, ALL),
        ).toEqual([]);
        const soon = ist("2026-12-23T16:00");
        expect(
            remindersDue(
                booking({ createdAt: ist("2026-12-23T15:30") }),
                soon,
                ZONE,
                HOURS,
                ALL,
            ),
        ).toEqual([]);
    });

    it("follows each switch and what it goes for", () => {
        const now = ist("2026-12-22T18:00");
        expect(
            remindersDue(booking(), now, ZONE, HOURS, {
                ...ALL,
                dayBefore: false,
            }),
        ).toEqual([]);
        expect(
            remindersDue(booking(), now, ZONE, HOURS, {
                ...ALL,
                dayBeforeClasses: false,
            }),
        ).toEqual([]);
        expect(
            remindersDue(booking({ isClass: false }), now, ZONE, HOURS, {
                ...ALL,
                dayBeforeClasses: false,
            }),
        ).toEqual(["24h"]);
    });
});

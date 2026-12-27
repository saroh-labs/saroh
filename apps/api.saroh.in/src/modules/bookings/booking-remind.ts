import { DateTime } from "luxon";

/**
 * Reminders before bookings (DEC-314, boards FD-VG3-1B): pure rules for
 * which reminder a booking is due now. The sweep is
 * `booking-remind.handler.ts`; the notice `site-accounts/notices/
 * booking-reminder.ts`.
 *
 * - **A day before**: 24 hours before the start, moved inside the
 *   business's sending hours on that day (an early class, before 9 am,
 *   gets it by the evening before; a late one a little earlier that
 *   evening). Skipped for a booking made less than 26 hours before: its
 *   confirmation is enough.
 * - **2 hours before**: only when that falls inside the sending hours;
 *   skipped for a booking made less than 3 hours before.
 * - Never for a booking that isn't confirmed, has an outcome, is a
 *   course's session, has no customer, or has started. Once per booking:
 *   the claim `reminder:24h:<id>` / `reminder:2h:<id>`.
 */

/** The `type` the sweep is registered under. */
export const BOOKING_REMIND_TYPE = "booking.remind";

/** How often the sweep runs: a "2 hours before" lands 1 h 45 to 2 h before. */
export const BOOKING_REMIND_EVERY_MS = 15 * 60 * 1000;

export type ReminderStage = "24h" | "2h";

const HOUR = 3_600_000;

/** How far ahead the sweep reads: a day, plus an evening's move, plus slack. */
export const REMIND_LOOKAHEAD_MS = 28 * HOUR;

export interface ReminderHours {
    fromHour: number;
    untilHour: number;
}

export interface RemindableBooking {
    startAt: Date;
    createdAt: Date;
    status: string;
    outcome: string | null;
    courseEnrollmentId: string | null;
    contactId: string | null;
    /** More than one place: a class. */
    isClass: boolean;
}

export interface ReminderSwitches {
    dayBefore: boolean;
    soon: boolean;
    dayBeforeClasses: boolean;
    dayBeforeOneToOne: boolean;
    soonClasses: boolean;
    soonOneToOne: boolean;
}

/** The claim that keeps each reminder to one. */
export function reminderEventKey(
    stage: ReminderStage,
    bookingId: string,
): string {
    return `reminder:${stage}:${bookingId}`;
}

/** Whether `at` is inside the sending hours, in `zone`. */
export function inHours(at: Date, zone: string, h: ReminderHours): boolean {
    const hour = DateTime.fromJSDate(at, { zone }).hour;
    return hour >= h.fromHour && hour < h.untilHour;
}

/**
 * When the day-before reminder goes: 24 hours before, moved inside that
 * day's sending hours (to their start when too early, to the last quarter
 * hour before their end when too late).
 */
export function dayBeforeAt(
    startAt: Date,
    zone: string,
    h: ReminderHours,
): Date {
    const target = DateTime.fromJSDate(startAt, { zone }).minus({ hours: 24 });
    if (target.hour < h.fromHour) {
        return target
            .set({ hour: h.fromHour, minute: 0, second: 0 })
            .toJSDate();
    }
    if (target.hour >= h.untilHour) {
        return target
            .set({ hour: h.untilHour, minute: 0, second: 0 })
            .minus({ minutes: 15 })
            .toJSDate();
    }
    return target.toJSDate();
}

/** Which reminders a booking is due now, in order; none when it is skipped. */
export function remindersDue(
    b: RemindableBooking,
    now: Date,
    zone: string,
    h: ReminderHours,
    on: ReminderSwitches,
): ReminderStage[] {
    if (
        b.status !== "CONFIRMED" ||
        b.outcome !== null ||
        b.courseEnrollmentId !== null ||
        b.contactId === null ||
        b.startAt.getTime() <= now.getTime() ||
        !inHours(now, zone, h)
    ) {
        return [];
    }
    const left = b.startAt.getTime() - now.getTime();
    const madeBefore = b.startAt.getTime() - b.createdAt.getTime();
    const due: ReminderStage[] = [];
    const dayBeforeFor = b.isClass ? on.dayBeforeClasses : on.dayBeforeOneToOne;
    if (
        on.dayBefore &&
        dayBeforeFor &&
        madeBefore >= 26 * HOUR &&
        // Within 3 hours of the start the 2-hour one says it.
        left > 3 * HOUR &&
        now.getTime() >= dayBeforeAt(b.startAt, zone, h).getTime()
    ) {
        due.push("24h");
    }
    const soonFor = b.isClass ? on.soonClasses : on.soonOneToOne;
    const soonAt = new Date(b.startAt.getTime() - 2 * HOUR);
    if (
        on.soon &&
        soonFor &&
        madeBefore >= 3 * HOUR &&
        inHours(soonAt, zone, h) &&
        now.getTime() >= soonAt.getTime() &&
        // A run missed for long: an hour before is too late to be useful.
        left > HOUR
    ) {
        due.push("2h");
    }
    return due;
}

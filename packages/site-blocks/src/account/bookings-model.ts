import type { BookingDays } from "../booking-flow/model";
import { dateIn } from "../booking-flow/model";
import { timeWords } from "../lib/clock";
import { payInPersonWords } from "../lib/pay-in-person";
import { accountMoney, bookingWhen } from "./model";

/**
 * The account's Bookings, as the site's server hands them to the page
 * (round-2 plan A, A6): the same shapes the API's allow-list
 * (`site-accounts/account-bookings-view.ts`) sends, checked field by field
 * on the site's server first (`saroh.app/lib/account-bookings-shape.ts`).
 * Plain data and pure words only: nothing here calls anything.
 */

export type AccountBookingState =
    // "requested": waiting for the business to confirm it (DEC-307).
    "booked" | "requested" | "attended" | "missed" | "cancelled";

export interface AccountCancelTerms {
    late: boolean;
    freeUntil: string | null;
    money: "refund" | "kept-late" | "kept-policy" | "order" | "none";
    credit: "back" | "kept" | null;
}

export interface AccountBookingRow {
    ref: string;
    service: string;
    serviceRef: string;
    startAt: string;
    endAt: string;
    timezone: string;
    staff: string | null;
    online: boolean | null;
    state: AccountBookingState;
    kind: "one" | "class";
    visit: { number: number; of: number } | null;
    cancelledLate: boolean;
    move: "sheet" | "page" | "call" | null;
    cancel: AccountCancelTerms | null;
    /** What was paid for it (UX-049); absent from an older API. */
    paid?: AccountBookingPaid | null;
    /** Still to pay for it (U13); absent from an older API. */
    due?: { amount: string; currency: string } | null;
    /**
     * The video link to join (U13): sent only while it is booked, online
     * and not over; absent from an older API.
     */
    meetingUrl?: string | null;
    /**
     * Its due can be paid online now ("Pay ₹X", owner 10 Dec): the
     * business takes money online. Absent from an older API: no.
     */
    payOnline?: boolean;
}

/** What a customer has paid for one booking (UX-049). */
export interface AccountBookingPaid {
    how: "online" | "desk" | "both" | "pack" | "membership";
    /** "800.00"; null for a class of a pack or membership. */
    amount: string | null;
    currency: string | null;
}

/**
 * "Paid ₹800 online", "Paid ₹1,200 at the desk", "Paid with your class
 * pack" — what a booking row says it was paid (UX-049); null when nothing
 * is paid yet.
 */
export function paidText(
    paid: AccountBookingPaid | null | undefined,
    /** Where the business is paid in person (`payInPersonWords`). */
    place?: string | null,
): string | null {
    if (!paid) return null;
    if (paid.how === "pack") return "Paid with your class pack";
    if (paid.how === "membership") return "Paid with your membership";
    const money =
        paid.amount && paid.currency
            ? accountMoney(paid.amount, paid.currency)
            : null;
    const how =
        paid.how === "online"
            ? "online"
            : paid.how === "desk"
              ? payInPersonWords(place)
              : `online and ${payInPersonWords(place)}`;
    return money ? `Paid ${money} ${how}` : `Paid ${how}`;
}

/**
 * What is still to pay (U13), on a line of its own; null when nothing is.
 * Before an in-person visit it names where they pay ("₹800 to pay at the
 * salon", the merchant's `payInPersonWords`). A video call has no desk,
 * and after the visit it is simply owed (DEC-273): "₹800 still to pay".
 * Cancelled or missed is not owed.
 */
export function dueText(
    row: Pick<AccountBookingRow, "due" | "online"> & {
        state?: AccountBookingState;
    },
    /** Where the business is paid in person (`payInPersonWords`). */
    place?: string | null,
    /** Its time has passed. */
    over = false,
): string | null {
    if (!row.due || row.state === "cancelled" || row.state === "missed") {
        return null;
    }
    const money = accountMoney(row.due.amount, row.due.currency);
    if (over || row.state === "attended" || row.online === true) {
        return `${money} still to pay`;
    }
    return `${money} to pay ${payInPersonWords(place)}`;
}

export interface AccountTreatmentVisit {
    number: number;
    ref: string | null;
    startAt: string | null;
    timezone: string | null;
    staff: string | null;
    online: boolean | null;
    state: "done" | "booked" | "missed" | "to-book";
}

export interface AccountTreatment {
    ref: string;
    name: string;
    total: string;
    currency: string;
    paid: boolean;
    visits: AccountTreatmentVisit[];
    done: number;
    bookNext: number | null;
}

export interface AccountBookings {
    comingUp: AccountBookingRow[];
    past: AccountBookingRow[];
    cancelled: AccountBookingRow[];
    treatments: AccountTreatment[];
}

export interface AccountTimes {
    service: string;
    staff: string | null;
    timezone: string;
    times: string[];
}

export interface AccountCancelResult {
    booking: AccountBookingRow;
    refund: {
        amount: string;
        currency: string;
        status: "SENT" | "CONFIRMING" | "REFUSED";
    } | null;
    kept: { amount: string; currency: string } | null;
    order: boolean;
    /**
     * The business is told (A14): the cancel happened now and its notice to
     * the team is queued. Absent from an API before A14, read as false.
     */
    told?: boolean;
}

export const BOOKINGS_HREF = "/account/bookings";

/** Where a class is moved: the booking page, on that class. */
export function moveClassHref(ref: string): string {
    return `/book?move=${encodeURIComponent(ref)}`;
}

// ---- Words ------------------------------------------------------------------

const STATE_TAG: Record<AccountBookingState, string> = {
    booked: "Booked",
    requested: "Requested",
    attended: "Attended",
    missed: "Missed",
    cancelled: "Cancelled",
};

/** "Check-up · Mon 5 Oct, 10:00 am". */
export function bookingTitle(row: AccountBookingRow): string {
    return `${row.service} · ${bookingWhen(row.startAt, row.timezone)}`;
}

/** Where its calendar file is served (`ics/route.ts`, U13). */
export function calendarHref(ref: string): string {
    return `/account/bookings/${encodeURIComponent(ref)}/ics`;
}

/**
 * A row's first line under the service (board C): "Sat 13 Dec, 11:00 am,
 * with Tenzing", or ", class" for a class with nobody named.
 */
export function bookingWhenLine(row: AccountBookingRow): string {
    const when = bookingWhen(row.startAt, row.timezone);
    if (row.staff) return `${when}, with ${row.staff}`;
    return row.kind === "class" ? `${when}, class` : when;
}

/** "11:00 am to 11:45 am" after the day: the booking page's time. */
export function bookingSpan(row: AccountBookingRow): string {
    const start = bookingWhen(row.startAt, row.timezone);
    const end = new Date(row.endAt);
    if (!start || Number.isNaN(end.getTime())) return start;
    return `${start} to ${timeWords(end, row.timezone)}`;
}

/**
 * Where it happens: a video call says so; in person, the business's one
 * place (`where`), else nothing, since the row can't know which.
 */
export function bookingWhere(
    row: AccountBookingRow,
    where?: string | null,
): string | null {
    if (row.online === true) return "Video call";
    const said = where?.trim();
    if (!said) return null;
    return said;
}

/**
 * A row's line under its time (board C): the visit, what's paid, where, a
 * late cancel. "Paid ₹900 online. 12 MG Road, Bengaluru". What is still
 * due has a line of its own (`dueText`).
 */
export function bookingRowLine(
    row: AccountBookingRow,
    place?: string | null,
    where?: string | null,
): string {
    return [
        row.visit ? `Visit ${row.visit.number} of ${row.visit.of}` : null,
        row.state === "cancelled" ? null : paidText(row.paid, place),
        bookingWhere(row, where),
        row.cancelledLate ? "Cancelled late" : null,
    ]
        .filter(Boolean)
        .join(". ");
}

/** "Visit 2 of 3 · With Dr. Rao · Video call · Paid ₹800 online · Cancelled late". */
export function bookingSub(
    row: AccountBookingRow,
    place?: string | null,
): string {
    return [
        row.visit ? `Visit ${row.visit.number} of ${row.visit.of}` : null,
        row.staff ? `With ${row.staff}` : null,
        row.online === true ? "Video call" : null,
        row.state === "cancelled" ? null : paidText(row.paid, place),
        row.cancelledLate ? "Cancelled late" : null,
    ]
        .filter(Boolean)
        .join(" · ");
}

/**
 * A booking's tag. One whose time has passed (`past`) with nothing recorded
 * has none: its date is in its title, and it reads "Attended" or "Missed"
 * only once the business has marked it (DEC-142, amending DEC-073). Never
 * "Booked" for something that is over.
 */
export function bookingTag(
    row: AccountBookingRow,
    past = false,
): string | null {
    if (past && row.state === "booked") return null;
    return STATE_TAG[row.state];
}

/** Whether a booking's time has passed, as its row's end says. */
export function bookingOver(row: AccountBookingRow, now: Date): boolean {
    const end = new Date(row.endAt).getTime();
    return !Number.isNaN(end) && end <= now.getTime();
}

/**
 * What the cancel sheet says will happen, from the terms the API worked
 * out: the free-cancel deadline, then the money, then a class credit.
 */
export function cancelNote(
    terms: AccountCancelTerms,
    timezone: string,
): string {
    const parts: string[] = [];
    if (terms.late) {
        parts.push(
            terms.freeUntil
                ? `It's past the free-cancellation time (${bookingWhen(terms.freeUntil, timezone)}).`
                : "It's past the free-cancellation time.",
        );
    } else if (terms.freeUntil) {
        parts.push(
            `Free to cancel until ${bookingWhen(terms.freeUntil, timezone)}.`,
        );
    } else {
        parts.push("Free to cancel.");
    }
    const money: Record<AccountCancelTerms["money"], string | null> = {
        refund: "What you paid online is refunded.",
        "kept-late": "What you paid online is kept.",
        "kept-policy": "What you paid online isn't refunded automatically.",
        order: "Money for this treatment is refunded from its order.",
        none: null,
    };
    const said = money[terms.money];
    if (said) parts.push(said);
    if (terms.credit === "back") parts.push("Your class credit goes back.");
    if (terms.credit === "kept") parts.push("The class counts as used.");
    return parts.join(" ");
}

/** What the page says once a cancel has gone through. */
export function cancelledText(result: AccountCancelResult): string {
    // "The team has been told" only when it is (A14).
    const parts = result.told
        ? ["Cancelled. The team has been told."]
        : ["Cancelled."];
    const { refund, kept } = result;
    if (refund) {
        const amount = accountMoney(refund.amount, refund.currency);
        parts.push(
            refund.status === "REFUSED"
                ? `The refund of ${amount} didn't go through. Contact the business about it.`
                : `${amount} is being refunded to the way you paid.`,
        );
    } else if (kept) {
        parts.push(
            `The ${accountMoney(kept.amount, kept.currency)} you paid online is kept.`,
        );
    }
    return parts.join(" ");
}

/**
 * What a move says it did: "Moved to Tue 6 Oct at 11:00 am." and, once the
 * business really is told of it (A14), "‹Business› has been told."
 */
export function movedText(
    label: string,
    businessName: string,
    told: boolean,
): string {
    const name = businessName.trim();
    return told
        ? `Moved to ${label}. ${name || "The team"} has been told.`
        : `Moved to ${label}.`;
}

/** How many days the Move sheet's strip shows: the booking page's two weeks. */
const STRIP_DAYS = 14;

/**
 * The sheet's free times as the booking page's two weeks (UX-055), so Move
 * draws the same day strip and slot grid: one day each from today in the
 * business's zone, with that day's times. A day with none reads "No times"
 * — the account doesn't know whether the business is closed then.
 */
export function timesAsDays(
    times: AccountTimes,
    now: Date = new Date(),
): BookingDays {
    const zone = times.timezone;
    // From today, or from the first free time should a clock be behind.
    const first = times.times.reduce<string | null>(
        (min, iso) => (min === null || iso < min ? iso : min),
        null,
    );
    const today = dateIn(now.toISOString(), zone);
    const from =
        first && dateIn(first, zone) < today ? dateIn(first, zone) : today;
    const [y, m, d] = from.split("-").map(Number);
    const days: BookingDays["days"] = [];
    for (let i = 0; i < STRIP_DAYS; i += 1) {
        const date = new Date(Date.UTC(y, m - 1, d + i))
            .toISOString()
            .slice(0, 10);
        const starts = times.times
            .filter((iso) => dateIn(iso, zone) === date)
            .map((iso) => ({
                startAt: iso,
                endAt: iso,
                staffId: null,
                staffName: times.staff,
                placesLeft: null,
            }));
        days.push({ date, open: starts.length > 0, starts });
    }
    return { timezone: zone, kind: "one", capacity: 1, days };
}

/** "Mon 5 Oct at 10:00 am", a free time in the sheet. */
export function timeLabel(iso: string, timezone: string): string {
    return bookingWhen(iso, timezone).replace(", ", " at ");
}

const VISIT_TAG: Record<AccountTreatmentVisit["state"], string> = {
    done: "Done",
    booked: "Booked",
    missed: "Missed",
    "to-book": "To book",
};

/** The same calendar day in `timezone`. */
function sameDay(a: Date, b: Date, timezone: string): boolean {
    try {
        const day = new Intl.DateTimeFormat("en-CA", { timeZone: timezone });
        return day.format(a) === day.format(b);
    } catch {
        return a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
    }
}

/** A treatment visit's title, line and tag (the design's clinic card). */
export function treatmentVisitWords(
    visit: AccountTreatmentVisit,
    treatment: AccountTreatment,
    now: Date,
): { title: string; sub: string; tag: string; today: boolean } {
    const when =
        visit.startAt && visit.timezone
            ? ` · ${bookingWhen(visit.startAt, visit.timezone)}`
            : "";
    const today =
        visit.state === "booked" &&
        visit.startAt !== null &&
        sameDay(new Date(visit.startAt), now, visit.timezone ?? "UTC");
    const waiting = treatment.visits.some((v) => v.state === "booked");
    const sub =
        visit.state === "to-book"
            ? treatment.bookNext === visit.number
                ? "Ready to book."
                : waiting
                  ? "We'll plan this one with you at your next visit."
                  : "Booked after the one before."
            : [
                  visit.staff ? `With ${visit.staff}` : null,
                  visit.online === true ? "Video call" : null,
              ]
                  .filter(Boolean)
                  .join(" · ");
    // Over, and nobody has said how it went: the date alone (DEC-142).
    const passed =
        visit.state === "booked" &&
        !today &&
        visit.startAt !== null &&
        new Date(visit.startAt).getTime() < now.getTime();
    return {
        title: `Visit ${visit.number}${when}`,
        sub,
        tag: today ? "Today" : passed ? "" : VISIT_TAG[visit.state],
        today,
    };
}

/** "1 of 3 visits done". */
export function treatmentSub(treatment: AccountTreatment): string {
    const n = treatment.visits.length;
    return `${treatment.done} of ${n} ${n === 1 ? "visit" : "visits"} done`;
}

/** "Paid ₹9,000 for the whole treatment. …", while visits are left. */
export function treatmentLead(treatment: AccountTreatment): string | null {
    if (treatment.visits.length <= 1) return null;
    if (treatment.done >= treatment.visits.length) return null;
    const price = accountMoney(treatment.total, treatment.currency);
    return `${treatment.paid ? `Paid ${price}` : price} for the whole treatment. Each visit is booked when the one before is done.`;
}

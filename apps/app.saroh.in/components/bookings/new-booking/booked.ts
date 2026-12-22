import type { PayLinkResult } from "@/components/bookings/booking-page/pay-link-panel";
import { formatTimeRange } from "@/lib/format/datetime";
import { firstName } from "@/lib/names";
import { methodLabel } from "@/lib/payments/method-words";
import type { PaidBy, PayChoice } from "@/lib/services/booking-pay";
import { BOOKING_WORDS } from "@/lib/services/booking-words";
import { whenWords } from "@/lib/services/new-booking";
import { zoneShortName } from "@/lib/services/time-picker";

import type { Booked } from "./done-step";

/** "Pays at the visit · ₹800", or the words alone without a price. */
export function withAmount(words: string, amount: string | null): string {
    return amount ? `${words} · ${amount}` : words;
}

/** "10:45 am": when a booking of `minutes` starting then ends. */
export function endWords(
    startAt: string,
    minutes: number,
    zone: string,
): string {
    const end = new Date(Date.parse(startAt) + minutes * 60_000).toISOString();
    return whenWords(end, zone).split(", ")[1] ?? "";
}

/** How it was paid, as Book sent it. */
export type BookedPay =
    | { kind: "pack"; left: number }
    /** From a membership (DEC-315): `left` after this, null for unlimited. */
    | { kind: "membership"; left: number | null }
    /** A free service (DEC-261): nothing to pay. */
    | { kind: "free" }
    | { kind: PayChoice; paidBy: PaidBy | null; link: PayLinkResult | null };

/**
 * What the done screen says (BKMNewBookingStep6): who is booked with whom
 * and when, how it is paid, and the message's words for it.
 */
export function bookedOf(input: {
    bookingId: string;
    customer: string;
    phone: string | null;
    service: { name: string; minutes: number };
    /** Who they'll see, by name; null for a service nobody takes. */
    person: string | null;
    startAt: string;
    zone: string;
    now: number;
    amount: string | null;
    pay: BookedPay;
    business: string | null;
}): Booked {
    const { startAt, zone, amount, pay, person } = input;
    const first = firstName(input.customer);
    const end = new Date(
        Date.parse(startAt) + input.service.minutes * 60_000,
    ).toISOString();
    const [day = "", time = ""] = whenWords(startAt, zone).split(", ");
    const link = pay.kind === "LINK" ? pay.link : null;
    const paidWord = pay.kind === "PAID" ? (methodLabel(pay.paidBy) ?? "") : "";
    return {
        bookingId: input.bookingId,
        customer: input.customer,
        phone: input.phone,
        service: input.service.name,
        withName: person,
        startAt,
        timeZone: zone,
        zone: zoneShortName(zone, input.now),
        when: `${day}, ${formatTimeRange(startAt, end, zone)}`,
        line: person
            ? `With ${firstName(person)} on ${day} at ${time}`
            : `On ${day} at ${time}`,
        pay:
            pay.kind === "free"
                ? { title: BOOKING_WORDS.free, sub: "Nothing to pay" }
                : pay.kind === "membership"
                  ? {
                        title: `From ${first}'s membership`,
                        sub:
                            pay.left === null
                                ? "Included, nothing to pay"
                                : `${pay.left} left ${classMonthWords(startAt, zone, input.now)} after this. Cancelling gives it back.`,
                    }
                  : pay.kind === "pack"
                    ? {
                          title: `From ${first}'s class pack`,
                          sub: `${pay.left} left after this. Cancelling gives it back.`,
                      }
                    : pay.kind === "LINK"
                      ? {
                            title: withAmount("Awaiting payment", amount),
                            sub: "Send the payment link below",
                        }
                      : pay.kind === "PAID"
                        ? {
                              title: withAmount(`Paid by ${paidWord}`, amount),
                              sub: "Recorded with the booking",
                          }
                        : {
                              title: withAmount("Pays at the visit", amount),
                              sub: "Take it when they come",
                          },
        message:
            pay.kind === "free"
                ? { kind: "free" }
                : pay.kind === "membership"
                  ? { kind: "membership" }
                  : pay.kind === "pack"
                    ? { kind: "pack" }
                    : pay.kind === "LINK"
                      ? {
                            kind: "link",
                            amount,
                            url: link?.ok ? link.url : null,
                        }
                      : pay.kind === "PAID"
                        ? { kind: "paid", amount }
                        : { kind: "visit", amount },
        link,
        business: input.business,
    };
}

/**
 * "this month", or "in January" for a class in another month: a
 * membership's classes are counted in the class's own month (DEC-315).
 */
export function classMonthWords(
    startAt: string,
    zone: string,
    now: number,
): string {
    const at = Date.parse(startAt);
    if (Number.isNaN(at)) return "this month";
    const month = (ms: number, year: boolean) =>
        new Intl.DateTimeFormat("en-GB", {
            timeZone: zone,
            month: "long",
            ...(year ? { year: "numeric" } : {}),
        }).format(ms);
    return month(at, true) === month(now, true)
        ? "this month"
        : `in ${month(at, false)}`;
}

/**
 * The membership row's note (DEC-315), as the site words it: "Monthly
 * unlimited · Included in their membership" or "8 classes a month · 3
 * left this month, 2 after this. Cancelling gives it back." — "in
 * January" for a class next month.
 */
export function membershipOffer(
    m: { name: string; left: number | null },
    when: { startAt: string; zone: string; now: number },
): string {
    if (m.left === null) return `${m.name} · Included in their membership`;
    return `${m.name} · ${m.left} left ${classMonthWords(when.startAt, when.zone, when.now)}, ${m.left - 1} after this. Cancelling gives it back.`;
}

import type { Prisma } from "@saroh/database";

import type { PayWord } from "../bookings/booking-money";
import {
    bookingPay,
    bookingPrice,
    howPaid,
    isFreeBooking,
    shownPaidWith,
} from "../bookings/booking-money";
import {
    BOOKING_PAPER,
    BOOKING_PAPER_PAYMENTS,
    BOOKING_PAPER_SELECT,
} from "../bookings/desk-take";

/*
 * Whether a class is already paid for (DEC-313): one that is, is never
 * refused or flagged at the door because a plan or pack has ended since.
 * Read by the scan, a check-in by hand and Today alike.
 */

/** What {@link classPay} and {@link classIsPaid} read of a booking. */
export const CLASS_PAY_SELECT = {
    status: true,
    outcome: true,
    startAt: true,
    endAt: true,
    paidWith: true,
    snapshot: true,
    orderId: true,
    courseEnrollmentId: true,
    subscriptionId: true,
    service: { select: { name: true, priceCents: true } },
    packRedemption: { select: { reversedAt: true } },
    invoices: {
        where: BOOKING_PAPER,
        select: {
            ...BOOKING_PAPER_SELECT,
            paymentIntents: BOOKING_PAPER_PAYMENTS,
        },
    },
    order: { select: { paymentStatus: true } },
    subscription: { select: { status: true, currentPeriodEnd: true } },
    courseEnrollment: {
        select: {
            status: true,
            price: true,
            invoices: {
                where: { status: "PAID" },
                select: { id: true },
                take: 1,
            },
        },
    },
} satisfies Prisma.BookingSelect;

type ClassPayRow = Prisma.BookingGetPayload<{
    select: typeof CLASS_PAY_SELECT;
}>;

/** The one payment word (DEC-272), as Calendar says it. */
export function classPay(b: ClassPayRow, now: Date): PayWord | null {
    // A hold is unpaid however it means to pay (`notConfirmedRefusal`).
    if (b.status === "PENDING") return "AWAITING_PAYMENT";
    const free = isFreeBooking(b.snapshot, b.service.priceCents);
    return bookingPay(
        {
            ...b,
            paidWith: shownPaidWith(howPaid(b), free),
            free,
            priceCents:
                bookingPrice(b.snapshot).priceCents ?? b.service.priceCents,
            paper: b.invoices,
        },
        now,
    ).word;
}

/**
 * Paid for: with money, a pack's class, a paid order or course, or a
 * membership's month that covers it. A paused membership covers nothing
 * while it is paused, and a free class was never paid for: there the
 * business's own rule decides.
 */
export function classIsPaid(b: ClassPayRow, now: Date): boolean {
    // Marked Didn't come first, a part payment would read as paid.
    switch (classPay({ ...b, outcome: null }, now)) {
        case "PAID":
        case "PACK":
            return true;
        case "MEMBERSHIP":
            return (
                b.subscription !== null &&
                b.subscription.status !== "PAUSED" &&
                b.startAt < b.subscription.currentPeriodEnd
            );
        case "ON_ORDER":
            return b.order?.paymentStatus === "PAID";
        case "WITH_COURSE":
            return (
                b.courseEnrollment?.status === "ACTIVE" &&
                (b.courseEnrollment.invoices.length > 0 ||
                    b.courseEnrollment.price.isZero())
            );
        default:
            return false;
    }
}

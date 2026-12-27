import type { Booking, Prisma } from "@saroh/database";

import { settleTreatmentInTx } from "../orders/treatment-fulfil";
import { BookingEventType } from "./booking-event-type";
import type { BookingOutcome } from "./dto";

/*
 * Saying how an appointment went (#241), as one write shared by the booking
 * detail's Arrived / No-show and Order Detail's "Mark visit N attended"
 * (B14): the booking's outcome, its history line, and — for a visit of a
 * treatment (E9) — the order, which is fulfilled once its last visit is
 * attended.
 *
 * The caller holds the order's lock when the booking is a visit (the
 * documented order: order, then booking), and has already checked that the
 * outcome can be said now (`outcomeTooEarly`, or the card's stricter "once
 * it has started").
 */

type Tx = Prisma.TransactionClient;

/** How a check-in was made (DEC-313), as `Visit.how` stores it. */
export type VisitHow = "QR" | "MEMBER_CODE" | "STAFF" | "KIOSK";

/**
 * A booking marked Came is a visit (DEC-313): it gets its `Visit` row, saying
 * how and who marked it; marked anything else, the row goes. A booking with
 * no contact has nobody to count it for.
 */
export async function syncVisitInTx(
    tx: Tx,
    actor: { organizationId: string; userId: string | null },
    booking: Pick<Booking, "id" | "contactId">,
    outcome: BookingOutcome | null,
    visit: { how: VisitHow; flag?: string | null },
): Promise<void> {
    if (outcome !== "ATTENDED" || !booking.contactId) {
        await tx.visit.deleteMany({ where: { bookingId: booking.id } });
        return;
    }
    const exists = await tx.visit.findUnique({
        where: { bookingId: booking.id },
        select: { id: true },
    });
    if (exists) return;
    await tx.visit.create({
        data: {
            organizationId: actor.organizationId,
            contactId: booking.contactId,
            bookingId: booking.id,
            how: visit.how,
            markedByUserId: visit.how === "STAFF" ? actor.userId : null,
            flag: visit.flag ?? null,
        },
        select: { id: true },
    });
}

/** Take a visit's order lock before its booking is written (E9's order). */
export async function lockVisitOrderInTx(
    tx: Tx,
    orderId: string | null,
): Promise<void> {
    if (!orderId) return;
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
}

/**
 * Write the outcome and its history line, then settle the treatment the
 * booking is a visit of. The slot it is about goes on the line, like
 * CANCELLED, so the history says which appointment.
 */
export async function writeOutcomeInTx(
    tx: Tx,
    actor: { organizationId: string; userId: string | null },
    booking: Pick<Booking, "id" | "startAt" | "orderId">,
    outcome: BookingOutcome,
    visit: {
        how: VisitHow;
        flag?: string | null;
        /** Kept on the history line (a class joined at the desk). */
        data?: Prisma.InputJsonObject;
    } = { how: "STAFF" },
): Promise<Booking> {
    const updated = await tx.booking.update({
        where: { id: booking.id },
        data: { outcome },
    });
    await syncVisitInTx(tx, actor, updated, outcome, visit);
    await tx.bookingEvent.create({
        data: {
            bookingId: booking.id,
            organizationId: actor.organizationId,
            type:
                outcome === "ATTENDED"
                    ? BookingEventType.Attended
                    : BookingEventType.NoShow,
            actorUserId: actor.userId,
            fromStartAt: booking.startAt,
            ...(visit.data ? { data: visit.data } : {}),
        },
        select: { id: true },
    });
    if (booking.orderId) {
        await settleTreatmentInTx(tx, actor, booking.orderId);
    }
    return updated;
}

/**
 * Why a booking nobody has confirmed yet can't be marked: one waiting to be
 * paid for, or for the team's answer (DEC-307). Null when it stands.
 */
export function notConfirmedRefusal(status: string): string | null {
    if (status === "PENDING") return "This booking hasn't been paid for yet.";
    if (status === "REQUESTED") {
        return "This booking is waiting for an answer. Confirm it in Bookings first.";
    }
    return null;
}

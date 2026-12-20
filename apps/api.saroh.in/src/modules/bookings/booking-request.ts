import {
    BadRequestException,
    ConflictException,
    NotFoundException,
} from "@nestjs/common";
import type { Booking, Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";
import { DateTime } from "luxon";

import { queueCalendarSyncInTx } from "../calendar-sync/queue-sync";
import { suggestFromBookingNoteInTx } from "../customer-workspace/attention-suggest";
import { BookingEventType } from "./booking-event-type";
import { lockBookingInTx } from "./booking-hold";

/*
 * Booking requests (DEC-307): a service set to "I approve each booking"
 * takes a customer's own booking as REQUESTED. It holds its place
 * (`holdsPlace`) but is not confirmed: nothing that counts confirmed
 * bookings counts it, and the customer is told only once the team decides.
 * Confirm is here; Turn down is the booking's own cancel, which tells the
 * customer it is off.
 *
 * Undo until midnight (DEC-307) for Confirm, Came / No-show and Move is
 * here too: each reverses only what was done on the business's own day,
 * and writes its own history line.
 */

type Tx = Prisma.TransactionClient;

export interface RequestActor {
    organizationId: string;
    userId: string | null;
}

/** A deposit is taken when booked; a request takes nothing until confirmed. */
export const APPROVAL_WITH_DEPOSIT =
    "A service that takes a deposit when it's booked can't also wait for you to approve each booking. Turn the deposit off first.";

export function assertApprovalWithoutDeposit(
    approve: boolean,
    depositMode: string,
): void {
    if (approve && depositMode !== "NONE") {
        throw new BadRequestException({
            message: APPROVAL_WITH_DEPOSIT,
            details: { field: "approveEachBooking" },
        });
    }
}

export const NOT_A_REQUEST =
    "This booking isn't waiting for you to confirm it.";

async function lockedBooking(tx: Tx, bookingId: string): Promise<Booking> {
    await lockBookingInTx(tx, bookingId);
    const booking = await tx.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new NotFoundException("Booking not found");
    return booking;
}

/** Tell the customer (and the person it is with) about this event. */
async function notifyInTx(
    tx: Tx,
    booking: Booking,
    eventId: string,
    reason: "confirmed" | "rescheduled",
): Promise<void> {
    await tx.job.create({
        data: {
            organizationId: booking.organizationId,
            type: "booking.notify",
            payload: {
                bookingId: booking.id,
                serviceId: booking.serviceId,
                contactId: booking.contactId,
                reason,
                eventId,
            },
        },
        select: { id: true },
    });
}

/**
 * Confirm a request: CONFIRMED, its history line naming who, the
 * customer's "confirmed" notice (`booking.notify`, keyed to that line) and
 * the Google Calendar copy, in one transaction under the booking's locks.
 * Pressed twice, the second finds it confirmed and changes nothing.
 */
export async function confirmRequest(
    found: Booking,
    actor: RequestActor,
): Promise<Booking> {
    return prisma.$transaction(async (tx) => {
        const booking = await lockedBooking(tx, found.id);
        if (booking.status === "CONFIRMED") return booking;
        if (booking.status !== "REQUESTED") {
            throw new ConflictException({
                message: NOT_A_REQUEST,
                details: { reason: "not-requested" },
            });
        }
        const confirmed = await tx.booking.update({
            where: { id: booking.id },
            data: { status: "CONFIRMED" },
        });
        const event = await tx.bookingEvent.create({
            data: {
                bookingId: booking.id,
                organizationId: actor.organizationId,
                type: BookingEventType.Confirmed,
                actorUserId: actor.userId,
                toStartAt: booking.startAt,
            },
            select: { id: true },
        });
        // Confirmed now, so its booking-page note waits for staff (C12).
        await suggestFromBookingNoteInTx(tx, confirmed);
        await notifyInTx(tx, confirmed, event.id, "confirmed");
        await queueCalendarSyncInTx(tx, {
            organizationId: actor.organizationId,
            bookingId: booking.id,
            staffId: booking.staffId,
        });
        return confirmed;
    });
}

// ── Undo until midnight ─────────────────────────────────────────────────────

/** What Undo reverses: Came / No-show, Confirm, Move. */
export const UNDO_ACTIONS = ["OUTCOME", "CONFIRM", "MOVE"] as const;
export type UndoAction = (typeof UNDO_ACTIONS)[number];

export const UNDO_TOO_LATE =
    "It can be undone only on the day it was done. Change the booking instead.";
export const NOTHING_TO_UNDO = "There's nothing here to undo.";
export const VISIT_OUTCOME_STAYS =
    "This visit is part of an order, so how it went is changed on the order.";
export const CONFIRM_BILLED =
    "A bill has gone out for it, so it stays confirmed. Cancel it instead.";
export const MOVE_BACK_TAKEN =
    "The time it was at has been taken since, so it stays at the new time. Move it by hand.";

/** Whether `at` is on the business's day of `now` (before its midnight). */
export function onBusinessDay(at: Date, now: Date, zone: string): boolean {
    const day = (d: Date) => DateTime.fromJSDate(d, { zone }).toISODate();
    return day(at) === day(now);
}

const OUTCOME_EVENTS: string[] = [
    BookingEventType.Attended,
    BookingEventType.NoShow,
];

/** The newest line of these kinds, or null. */
function lastEvent(tx: Tx, bookingId: string, types: string[]) {
    return tx.bookingEvent.findFirst({
        where: { bookingId, type: { in: types } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
            id: true,
            type: true,
            createdAt: true,
            fromStartAt: true,
            toStartAt: true,
        },
    });
}

function tooLate(): ConflictException {
    return new ConflictException({
        message: UNDO_TOO_LATE,
        details: { reason: "too-late" },
    });
}

function nothing(): ConflictException {
    return new ConflictException({
        message: NOTHING_TO_UNDO,
        details: { reason: "nothing" },
    });
}

/**
 * Take Came / No-show off again: only while it still says what the
 * newest line said, on the day it was said. A treatment's visit settles
 * its order, which an undo here would not unsettle, so it is refused.
 */
export async function undoOutcome(
    found: Booking,
    actor: RequestActor,
    clock: { now: Date; zone: string },
): Promise<Booking> {
    if (found.orderId) {
        throw new ConflictException({
            message: VISIT_OUTCOME_STAYS,
            details: { reason: "visit" },
        });
    }
    return prisma.$transaction(async (tx) => {
        const booking = await lockedBooking(tx, found.id);
        const last = await lastEvent(tx, booking.id, OUTCOME_EVENTS);
        if (!booking.outcome || last?.type !== booking.outcome) {
            throw nothing();
        }
        if (!onBusinessDay(last.createdAt, clock.now, clock.zone)) {
            throw tooLate();
        }
        const cleared = await tx.booking.update({
            where: { id: booking.id },
            data: { outcome: null },
        });
        await tx.bookingEvent.create({
            data: {
                bookingId: booking.id,
                organizationId: actor.organizationId,
                type: BookingEventType.OutcomeCleared,
                actorUserId: actor.userId,
                fromStartAt: booking.startAt,
            },
            select: { id: true },
        });
        return cleared;
    });
}

/**
 * Put a confirmed request back to waiting: only a booking confirmed from a
 * request today, with no bill out for it. Its Google Calendar copy goes
 * (the sync reads the status). The customer was told it was confirmed and
 * isn't told again: a message that has left can't be unsent (DEC-307).
 */
export async function undoConfirm(
    found: Booking,
    actor: RequestActor,
    clock: { now: Date; zone: string },
): Promise<Booking> {
    return prisma.$transaction(async (tx) => {
        const booking = await lockedBooking(tx, found.id);
        const last = await lastEvent(tx, booking.id, [
            BookingEventType.Confirmed,
            BookingEventType.ConfirmUndone,
        ]);
        if (
            booking.status !== "CONFIRMED" ||
            last?.type !== BookingEventType.Confirmed
        ) {
            throw nothing();
        }
        if (!onBusinessDay(last.createdAt, clock.now, clock.zone)) {
            throw tooLate();
        }
        const billed = await tx.invoice.count({
            where: {
                bookingId: booking.id,
                source: "BOOKING",
                status: { in: ["ISSUED", "PAID"] },
            },
        });
        if (billed > 0) {
            throw new ConflictException({
                message: CONFIRM_BILLED,
                details: { reason: "billed" },
            });
        }
        const back = await tx.booking.update({
            where: { id: booking.id },
            data: { status: "REQUESTED" },
        });
        await tx.bookingEvent.create({
            data: {
                bookingId: booking.id,
                organizationId: actor.organizationId,
                type: BookingEventType.ConfirmUndone,
                actorUserId: actor.userId,
                fromStartAt: booking.startAt,
            },
            select: { id: true },
        });
        await queueCalendarSyncInTx(tx, {
            organizationId: actor.organizationId,
            bookingId: booking.id,
            staffId: booking.staffId,
        });
        return back;
    });
}

/**
 * Where Undo moves a booking back to: the time its newest move came from,
 * when that move was today and nothing has moved it since. The move
 * itself is the booking's own (`moveFoundBooking`), so the time is checked
 * as any move's and the customer is told it moved back.
 */
export async function moveBackTarget(
    booking: Booking,
    clock: { now: Date; zone: string },
): Promise<Date> {
    const last = await lastEvent(prisma, booking.id, [
        BookingEventType.Rescheduled,
    ]);
    if (
        !last?.fromStartAt ||
        last.toStartAt?.getTime() !== booking.startAt.getTime()
    ) {
        throw nothing();
    }
    if (!onBusinessDay(last.createdAt, clock.now, clock.zone)) {
        throw tooLate();
    }
    return last.fromStartAt;
}

/** Any refusal of the move back, said plainly as a 409. */
export function moveBackRefused(err: unknown): unknown {
    if (
        err instanceof ConflictException ||
        err instanceof BadRequestException
    ) {
        return new ConflictException({
            message: MOVE_BACK_TAKEN,
            details: { reason: "slot-taken" },
        });
    }
    return err;
}

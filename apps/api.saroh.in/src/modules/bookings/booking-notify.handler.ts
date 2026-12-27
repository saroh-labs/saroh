import { Injectable, Logger } from "@nestjs/common";
import type { Job, Prisma } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import { mailboxKey } from "../../common/mailbox-key";
import { meetLinkPending } from "../calendar-sync/calendar-target";
import { noticeOf } from "../notifications/notice-target";
import { enqueueTeamAlert } from "../notifications/team-alerts";
import { bookingNoticeKey } from "../site-accounts/customer-notify-queue";
import { CustomerNotifyService } from "../site-accounts/customer-notify.handler";
import type { NoticeKind } from "../site-accounts/notify-templates";
import { teamNotice } from "../site-accounts/notify-templates";
import { BookingEventType } from "./booking-event-type";
import { queueStaffAlertsInTx } from "./booking-mine";

/** The `type` this handler is registered under. */
export const BOOKING_NOTIFY_TYPE = "booking.notify";

/** The team inbox's notice types for what a customer did themselves. */
export const BOOKING_MOVED_NOTIFICATION_TYPE = "booking.moved";
export const BOOKING_CANCELLED_NOTIFICATION_TYPE = "booking.cancelled";
/** A booking the customer made themselves (F14's "New booking"). */
export const BOOKING_NEW_NOTIFICATION_TYPE = "booking.new";
/** A customer's booking waiting for the team to confirm it (DEC-307). */
export const BOOKING_REQUEST_NOTIFICATION_TYPE = "booking.request";

/**
 * What a booking, a move, a cancel or a payment that confirms a hold
 * enqueues, on its own transaction. `eventId` is the BookingEvent it is
 * about; jobs enqueued before A14 carry none, and are read from the
 * booking's latest event.
 */
export interface BookingNotifyPayload {
    bookingId: string;
    serviceId?: string;
    contactId?: string | null;
    reason?:
        | "booked"
        | "rescheduled"
        | "reassigned"
        | "cancelled"
        | "confirmed"
        | "lapsed"
        // A customer's booking waiting for the team (DEC-307).
        | "requested";
    eventId?: string;
    /**
     * A move made while the booking was a hold awaiting payment (#1137):
     * the customer isn't told it moved, even if it is paid by the time
     * this runs — the payment's confirmation gives the new time.
     */
    held?: boolean;
    /**
     * A place in a class the business cancelled as a whole (U17, #1148):
     * the customer hears "‹Business› cancelled this class".
     */
    classCancelled?: boolean;
    /**
     * A cancel of a request (DEC-308): the team turned it down, or nobody
     * confirmed it before its time. Told as that, never as "cancelled".
     */
    request?: "declined" | "expired";
    /** How many times a reassign's notice has waited for its new Meet link (DEC-233). */
    meetWaits?: number;
}

/** A reassign's notice waits this long for the new Meet link, this many times, then goes. */
export const MEET_WAIT_MS = 30_000;
export const MEET_WAITS = 6;

type Tx = Prisma.TransactionClient;

/**
 * Consumer for `booking.notify` (round-2 A14), enqueued on every booking,
 * move and cancel since S4-002 and dead-lettered until now.
 *
 * On one transaction, in the business's RLS context:
 * - **The team** is told when the customer booked, moved or cancelled it
 *   themselves (on the site, or from their account): a `Notification` in
 *   the workspace inbox, once per event. It is what the account's
 *   "‹Business› has been told" stands on. F14 added the booking itself
 *   ("New booking") and the email to whoever chose it (`team.alert`).
 * - **The customer** is told through `customer.notify`'s service
 *   ({@link CustomerNotifyService}): their thread when it is live, and
 *   email to a verified account through the business's own provider.
 * - **The person it is with** (#1138, "Bookings with you"): their own
 *   alert and email, queued as `team.alert` (`booking-mine.ts`), when they
 *   have a login and didn't do it themselves.
 *
 * Idempotent per event: both sides claim a `CustomerNotice` row first.
 */
@Injectable()
export class BookingNotifyHandler {
    private readonly logger = new Logger(BookingNotifyHandler.name);

    constructor(private readonly notices: CustomerNotifyService) {}

    readonly handle = async (job: Job): Promise<void> => {
        const payload = payloadOf(job.payload);
        if (!payload || !job.organizationId) {
            this.logger.warn(
                `${BOOKING_NOTIFY_TYPE} job ${job.id} names no booking; nothing to tell`,
            );
            return;
        }
        const organizationId = job.organizationId;
        // Handed to someone whose Google Calendar is making the booking a
        // new Meet (DEC-233): the customer hears once it is saved, with the
        // new link, never the old one; past the waits it goes as it is.
        const waits = payload.meetWaits ?? 0;
        if (
            payload.reason === "reassigned" &&
            waits < MEET_WAITS &&
            (await runInOrgContext(organizationId, () =>
                meetLinkPending(organizationId, payload.bookingId),
            ))
        ) {
            await runInOrgContext(organizationId, () =>
                prisma.job.create({
                    data: {
                        organizationId,
                        type: BOOKING_NOTIFY_TYPE,
                        payload: { ...payload, meetWaits: waits + 1 },
                        runAt: new Date(Date.now() + MEET_WAIT_MS),
                    },
                    select: { id: true },
                }),
            );
            return;
        }
        await runInOrgContext(organizationId, () =>
            prisma.$transaction((tx) =>
                tellAboutBooking(tx, this.notices, {
                    organizationId,
                    jobId: job.id,
                    payload,
                    now: new Date(),
                }),
            ),
        );
    };
}

/** The booking notices this handler sends. */
type BookingNoticeKind = Extract<
    NoticeKind,
    | "BOOKING_CONFIRMED"
    | "BOOKING_MOVED"
    | "BOOKING_CANCELLED"
    | "BOOKING_LAPSED"
    | "BOOKING_REQUESTED"
    | "BOOKING_REQUEST_DECLINED"
    | "BOOKING_REQUEST_EXPIRED"
>;

/** What a booking event is, as a customer notice. */
export function noticeKind(
    eventType: string | null,
    reason: BookingNotifyPayload["reason"],
    request?: BookingNotifyPayload["request"],
): BookingNoticeKind {
    // A request that ended unbooked (DEC-308): turned down, or too late.
    if (request === "declined") return "BOOKING_REQUEST_DECLINED";
    if (request === "expired") return "BOOKING_REQUEST_EXPIRED";
    // An unpaid hold whose time ran out (#1137): "has lapsed", not
    // "cancelled".
    if (eventType === BookingEventType.Lapsed) return "BOOKING_LAPSED";
    // A request's first line is BOOKED too, but it isn't booked yet
    // (DEC-307): its confirm is a line of its own, told as confirmed.
    if (reason === "requested") return "BOOKING_REQUESTED";
    if (eventType === BookingEventType.Rescheduled) return "BOOKING_MOVED";
    // Given to someone else (#1157): the customer hears it as a change to
    // their booking, "now with Meera", through the same notice.
    if (eventType === BookingEventType.Reassigned) return "BOOKING_MOVED";
    if (eventType === BookingEventType.Cancelled) return "BOOKING_CANCELLED";
    if (eventType === BookingEventType.Booked) return "BOOKING_CONFIRMED";
    if (reason === "rescheduled" || reason === "reassigned") {
        return "BOOKING_MOVED";
    }
    if (reason === "cancelled") return "BOOKING_CANCELLED";
    if (reason === "lapsed") return "BOOKING_LAPSED";
    return "BOOKING_CONFIRMED";
}

/** Tell the team (when the customer did it) and the customer. */
export async function tellAboutBooking(
    tx: Tx,
    notices: Pick<CustomerNotifyService, "notify">,
    input: {
        organizationId: string;
        jobId: string;
        payload: BookingNotifyPayload;
        now: Date;
    },
): Promise<void> {
    const { organizationId, payload } = input;
    const booking = await tx.booking.findFirst({
        where: { id: payload.bookingId, organizationId },
        select: {
            id: true,
            status: true,
            startAt: true,
            timezone: true,
            staffId: true,
            bookerName: true,
            bookerEmail: true,
            service: { select: { name: true } },
            contact: { select: { firstName: true, lastName: true } },
        },
    });
    if (!booking) return;

    const event = await tx.bookingEvent.findFirst({
        where: payload.eventId
            ? { id: payload.eventId, bookingId: booking.id }
            : { bookingId: booking.id },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
            id: true,
            type: true,
            actorUserId: true,
            fromStartAt: true,
            toStartAt: true,
            fromStaffId: true,
            toStaffId: true,
        },
    });
    const kind = noticeKind(
        event?.type ?? null,
        payload.reason,
        payload.request,
    );

    const key = event?.id ?? `job:${input.jobId}`;
    // Confirmed or turned down before this ran: that is told instead, so
    // nobody hears of the request (DEC-307).
    if (kind === "BOOKING_REQUESTED" && booking.status !== "REQUESTED") return;

    // The customer's notice first: it takes the plan-meter lock when Saroh
    // emails it (DEC-086), and that lock comes before any row this
    // transaction writes, the team's notice included (`backend-jobs.md`).
    // A booking still waiting for its payment (a hold) is not told it has
    // moved (#1137): it isn't booked yet, and the confirmation its payment
    // sends gives the time it has then.
    const awaitingPayment =
        payload.held === true || booking.status === "PENDING";
    if (
        !(kind === "BOOKING_MOVED" && awaitingPayment) &&
        !(await requestEndToldToday(
            tx,
            organizationId,
            kind,
            booking,
            input.now,
        ))
    ) {
        await notices.notify(
            tx,
            organizationId,
            {
                kind,
                eventKey: bookingNoticeKey(key),
                bookingId: booking.id,
                bookingEventId: event?.id ?? null,
                ...(kind === "BOOKING_CANCELLED" &&
                payload.classCancelled === true
                    ? { classCancelled: true }
                    : {}),
            },
            input.now,
        );
    }

    // The person it is with, in their own alerts (#1138). Not for a lapse
    // (#1137): a hold that ran out was never booked with them. Not for a
    // request (DEC-307): its confirm tells them once it is booked.
    // Nor for a request that ended unbooked (DEC-308): it was never with
    // anyone, and its end was the team's doing or nobody's.
    if (
        kind !== "BOOKING_LAPSED" &&
        kind !== "BOOKING_REQUESTED" &&
        kind !== "BOOKING_REQUEST_DECLINED" &&
        kind !== "BOOKING_REQUEST_EXPIRED"
    ) {
        await queueStaffAlertsInTx(tx, organizationId, {
            bookingId: booking.id,
            bookingStaffId: booking.staffId,
            event: event ?? null,
            kind,
        });
    }

    // The customer did it themselves: no team member behind the event. A
    // booking they made is the team's "New booking" (F14), as a move or a
    // cancel always was. A lapse (#1137) carries no actor either, but
    // nobody chose it: the team is not told "‹customer› cancelled".
    if (
        event?.actorUserId === null &&
        kind !== "BOOKING_LAPSED" &&
        kind !== "BOOKING_REQUEST_DECLINED" &&
        kind !== "BOOKING_REQUEST_EXPIRED"
    ) {
        await tellTeam(tx, organizationId, {
            key,
            kind,
            bookingId: booking.id,
            who: customerName(booking),
            service: booking.service.name,
            startAt:
                kind === "BOOKING_CANCELLED"
                    ? (event.fromStartAt ?? booking.startAt)
                    : (event.toStartAt ?? booking.startAt),
            fromStartAt: kind === "BOOKING_MOVED" ? event.fromStartAt : null,
            timeZone: booking.timezone,
        });
    }
}

/**
 * A request turned down or run out (DEC-308) whose booker this business
 * already told of another ended request in the last day: not told again,
 * so a stranger's address typed into many requests gets one such email a
 * day from the business at most (D2).
 */
export async function requestEndToldToday(
    tx: Tx,
    organizationId: string,
    kind: string,
    booking: { id: string; bookerEmail: string | null },
    now: Date,
): Promise<boolean> {
    if (
        (kind !== "BOOKING_REQUEST_DECLINED" &&
            kind !== "BOOKING_REQUEST_EXPIRED") ||
        !booking.bookerEmail
    ) {
        return false;
    }
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    // One mailbox however its address is written (mailboxKey), so the
    // business's ended bookings of the day are read and matched here.
    const mailbox = mailboxKey(booking.bookerEmail);
    const theirs = (
        await tx.booking.findMany({
            where: {
                organizationId,
                id: { not: booking.id },
                bookerEmail: { not: null },
                cancelledAt: { gte: since },
            },
            select: { id: true, bookerEmail: true },
            orderBy: { cancelledAt: "desc" },
            take: 500,
        })
    ).filter((b) => b.bookerEmail && mailboxKey(b.bookerEmail) === mailbox);
    if (!theirs.length) return false;
    const told = await tx.customerNotice.findFirst({
        where: {
            organizationId,
            bookingId: { in: theirs.map((b) => b.id) },
            kind: {
                in: ["BOOKING_REQUEST_DECLINED", "BOOKING_REQUEST_EXPIRED"],
            },
            createdAt: { gte: since },
        },
        select: { id: true },
    });
    return told !== null;
}

/** "Asha Rao", the booker's name, or "A customer". */
function customerName(booking: {
    bookerName: string | null;
    contact: { firstName: string | null; lastName: string | null } | null;
}): string {
    const contact = [booking.contact?.firstName, booking.contact?.lastName]
        .filter(Boolean)
        .join(" ")
        .trim();
    // `||`, not `??`: an empty name falls through too.
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
    return contact || booking.bookerName?.trim() || "A customer";
}

/** The team's inbox notice, once per event. */
async function tellTeam(
    tx: Tx,
    organizationId: string,
    input: {
        key: string;
        kind:
            | "BOOKING_CONFIRMED"
            | "BOOKING_MOVED"
            | "BOOKING_CANCELLED"
            | "BOOKING_REQUESTED";
        bookingId: string;
        who: string;
        service: string;
        startAt: Date;
        fromStartAt: Date | null;
        timeZone: string;
    },
): Promise<void> {
    const eventKey = `team:${bookingNoticeKey(input.key)}`;
    const claimed = await tx.customerNotice.createMany({
        data: [
            {
                organizationId,
                eventKey,
                kind: "TEAM_TOLD",
                bookingId: input.bookingId,
            },
        ],
        skipDuplicates: true,
    });
    if (claimed.count === 0) return;
    const words = teamNotice(input.kind, input.who, input);
    const notification = await tx.notification.create({
        data: {
            organizationId,
            // It opens the booking; a request opens Home, where it is
            // confirmed or turned down (DEC-307).
            ...noticeOf(TEAM_NOTICE_TYPE[input.kind], {
                bookingId: input.bookingId,
            }),
            title: words.title,
            body: words.body,
        },
        select: { id: true },
    });
    await tx.customerNotice.update({
        where: { organizationId_eventKey: { organizationId, eventKey } },
        data: { notificationId: notification.id },
    });
    // The email to whoever chose it (F14) is its own job: telling the team
    // and telling the customer are two things.
    await enqueueTeamAlert(tx, organizationId, {
        event: "booking",
        notificationId: notification.id,
    });
}

const TEAM_NOTICE_TYPE = {
    BOOKING_CONFIRMED: BOOKING_NEW_NOTIFICATION_TYPE,
    BOOKING_MOVED: BOOKING_MOVED_NOTIFICATION_TYPE,
    BOOKING_CANCELLED: BOOKING_CANCELLED_NOTIFICATION_TYPE,
    BOOKING_REQUESTED: BOOKING_REQUEST_NOTIFICATION_TYPE,
} as const;

function payloadOf(value: unknown): BookingNotifyPayload | null {
    if (typeof value !== "object" || value === null) return null;
    const p = value as Partial<BookingNotifyPayload>;
    return typeof p.bookingId === "string" && p.bookingId.length > 0
        ? (p as BookingNotifyPayload)
        : null;
}

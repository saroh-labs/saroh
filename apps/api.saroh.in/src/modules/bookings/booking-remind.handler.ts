import { Injectable, Logger } from "@nestjs/common";
import type { Job, Prisma } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import { noticeOn } from "../communications/notice-settings";
import { BILLING_ORGANIZATION } from "../organizations/organization-lifecycle.policy";
import {
    CUSTOMER_NOTIFY_TYPE,
    enqueueCustomerNotice,
} from "../site-accounts/customer-notify-queue";
import type { ReminderStage } from "./booking-remind";
import {
    BOOKING_REMIND_EVERY_MS,
    BOOKING_REMIND_TYPE,
    REMIND_LOOKAHEAD_MS,
    reminderEventKey,
    remindersDue,
} from "./booking-remind";
import { reminderSettings } from "./reminder-settings";
import { businessTimezone } from "./staff-availability";

/** Businesses read a page at a time, and bookings per business per run. */
const BUSINESS_PAGE = 200;
const BOOKINGS_PER_BUSINESS = 1000;

/** The key that lets one waiting run of the chain exist at a time. */
const CHAIN_LOCK = `job-chain:${BOOKING_REMIND_TYPE}`;

const KIND: Record<
    ReminderStage,
    "BOOKING_REMINDER" | "BOOKING_REMINDER_SOON"
> = { "24h": "BOOKING_REMINDER", "2h": "BOOKING_REMINDER_SOON" };

type Tx = Prisma.TransactionClient;

/**
 * `booking.remind` (DEC-314): every 15 minutes, for each business with a
 * reminder turned on, the confirmed bookings starting in the next day or
 * so, and a `customer.notify` for each reminder due now
 * (`booking-remind.ts`), keyed `reminder:24h:<id>` / `reminder:2h:<id>` so
 * a booking gets each once. The notice reads the booking again when it
 * goes, so one cancelled in between says nothing.
 *
 * The overdue sweep's shape (`invoices/overdue-remind.handler.ts`): one
 * waiting run at a time under the advisory lock `job-chain:booking.remind`,
 * reschedules itself (ADR-007), each business in its own RLS context, and
 * one that fails is logged while the rest go on.
 */
@Injectable()
export class BookingRemindHandler {
    private readonly logger = new Logger(BookingRemindHandler.name);

    readonly handle = async (_job: Job): Promise<void> => {
        const now = new Date();
        try {
            const r = await this.sweep(now);
            if (r.queued + r.failed > 0) {
                this.logger.log(
                    `booking_remind businesses=${r.businesses} queued=${r.queued} failed=${r.failed}`,
                );
            }
        } catch (error) {
            this.logger.error(
                `booking_remind failed before it finished: ${nameOf(error)}`,
            );
        }
        const next = new Date(now.getTime() + BOOKING_REMIND_EVERY_MS);
        if (!(await this.schedule(next))) {
            throw new Error(
                "Could not schedule the next booking reminder run; retrying this one",
            );
        }
    };

    /** Every business with a reminder on, a page at a time. */
    async sweep(
        now: Date,
    ): Promise<{ businesses: number; queued: number; failed: number }> {
        const counts = { businesses: 0, queued: 0, failed: 0 };
        let after = "";
        for (;;) {
            // Off is the default, so a row turned on is the business's choice.
            const rows = await prisma.customerNoticeSetting.findMany({
                where: {
                    kind: { in: ["REMINDER_DAY_BEFORE", "REMINDER_SOON"] },
                    enabled: true,
                    organizationId: { gt: after },
                    organization: BILLING_ORGANIZATION,
                },
                orderBy: { organizationId: "asc" },
                distinct: ["organizationId"],
                take: BUSINESS_PAGE,
                select: { organizationId: true },
            });
            for (const { organizationId } of rows) {
                counts.businesses += 1;
                try {
                    counts.queued += await runInOrgContext(organizationId, () =>
                        prisma.$transaction((tx) =>
                            queueDueReminders(tx, organizationId, now),
                        ),
                    );
                } catch (error) {
                    counts.failed += 1;
                    this.logger.error(
                        `booking_remind organization=${organizationId} failed: ${nameOf(error)}`,
                    );
                }
            }
            if (rows.length < BUSINESS_PAGE) break;
            after = rows[rows.length - 1].organizationId;
        }
        return counts;
    }

    /** Leave one waiting run, unless one is already waiting. */
    async schedule(runAt: Date): Promise<boolean> {
        try {
            await prisma.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${CHAIN_LOCK}))`;
                const waiting = await tx.job.count({
                    where: { type: BOOKING_REMIND_TYPE, status: "PENDING" },
                });
                if (waiting > 0) return;
                await tx.job.create({
                    data: { type: BOOKING_REMIND_TYPE, payload: {}, runAt },
                });
            });
            return true;
        } catch (error) {
            this.logger.error(
                `Could not schedule the next booking reminder run: ${nameOf(error)}`,
            );
            return false;
        }
    }

    /** Restart the chain when nothing is waiting or running. Never throws. */
    async ensureScheduled(now: Date = new Date()): Promise<void> {
        try {
            const live = await prisma.job.count({
                where: {
                    type: BOOKING_REMIND_TYPE,
                    status: { in: ["PENDING", "PROCESSING"] },
                },
            });
            if (live > 0) return;
            await this.schedule(now);
        } catch (error) {
            this.logger.error(
                `Could not check the booking reminder chain: ${nameOf(error)}`,
            );
        }
    }
}

/**
 * One business's reminders due now, queued on the caller's transaction (in
 * its RLS context). Returns how many were queued.
 */
export async function queueDueReminders(
    tx: Tx,
    organizationId: string,
    now: Date,
): Promise<number> {
    const [dayBefore, soon] = await Promise.all([
        noticeOn(tx, organizationId, "REMINDER_DAY_BEFORE"),
        noticeOn(tx, organizationId, "REMINDER_SOON"),
    ]);
    if (!dayBefore && !soon) return 0;
    const [settings, zone] = await Promise.all([
        reminderSettings(tx, organizationId),
        businessTimezone(tx, organizationId),
    ]);
    const bookings = await tx.booking.findMany({
        where: {
            organizationId,
            status: "CONFIRMED",
            outcome: null,
            courseEnrollmentId: null,
            contactId: { not: null },
            startAt: {
                gt: now,
                lte: new Date(now.getTime() + REMIND_LOOKAHEAD_MS),
            },
        },
        orderBy: [{ startAt: "asc" }, { id: "asc" }],
        take: BOOKINGS_PER_BUSINESS,
        select: {
            id: true,
            startAt: true,
            createdAt: true,
            status: true,
            outcome: true,
            courseEnrollmentId: true,
            contactId: true,
            timezone: true,
            service: { select: { capacity: true } },
        },
    });
    const due = bookings.flatMap((b) =>
        remindersDue(
            { ...b, isClass: b.service.capacity > 1 },
            now,
            b.timezone || zone,
            settings,
            { dayBefore, soon, ...settings },
        ).map((stage) => ({ id: b.id, stage })),
    );
    if (due.length === 0) return 0;
    const keys = due.map((d) => reminderEventKey(d.stage, d.id));
    // Told already, or waiting to be: the job's claim makes it once anyway;
    // this keeps a 15-minute run from queueing it again every time.
    const [told, waiting] = await Promise.all([
        tx.customerNotice.findMany({
            where: { organizationId, eventKey: { in: keys } },
            select: { eventKey: true },
        }),
        tx.job.findMany({
            where: {
                organizationId,
                type: CUSTOMER_NOTIFY_TYPE,
                status: { in: ["PENDING", "PROCESSING"] },
                OR: keys.map((k) => ({
                    payload: { path: ["eventKey"], equals: k },
                })),
            },
            select: { payload: true },
        }),
    ]);
    const skip = new Set([
        ...told.map((t) => t.eventKey),
        ...waiting.map(
            (j) => (j.payload as { eventKey?: string } | null)?.eventKey ?? "",
        ),
    ]);
    let queued = 0;
    for (const { id, stage } of due) {
        const eventKey = reminderEventKey(stage, id);
        if (skip.has(eventKey)) continue;
        await enqueueCustomerNotice(tx, organizationId, {
            kind: KIND[stage],
            eventKey,
            bookingId: id,
        });
        queued += 1;
    }
    return queued;
}

/** An error's name, never its message (it may carry a customer's details). */
function nameOf(error: unknown): string {
    return error instanceof Error ? error.name : "unknown";
}

import { ConflictException, Injectable, Logger } from "@nestjs/common";
import type { Job, Prisma } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import { countOverlapping } from "../bookings/availability";
import { spendCreditInTx } from "../bookings/booking-credit";
import { reserve } from "../bookings/reservation";
import { loadClosures } from "../bookings/staff-availability";
import { creditFor, keptCredit } from "./batch-credit";
import { enrollmentStarts, loadBatchRules } from "./batch-rules";

/*
 * The batch job (DEC-315): every live member of a running batch holds real
 * bookings a rolling few weeks ahead (the business's "Book places ahead"),
 * paid with their membership or pack. Seats, check-in and reminders then
 * work on them unchanged. A self-requeuing chain like the overdue reminders
 * (`invoices/overdue-remind.handler.ts`), no cron.
 *
 * IDEMPOTENT: each class is booked with the key `batch:<enrollment>:<start>`,
 * so a run delivered twice replays the same booking, and a start that
 * already has a booking for the enrollment, cancelled included (a day the
 * member skipped), is never booked again.
 */

export const BATCH_BOOK_TYPE = "batches.book";
const EVERY_MS = 60 * 60_000;
const CHAIN_LOCK = `job-chain:${BATCH_BOOK_TYPE}`;
const PAGE = 200;

export interface BookedRun {
    booked: number;
    /** Starts that were full (the member waits for them). */
    full: Date[];
    /** Starts with no class: the business closed, or the coach off. */
    closed: Date[];
}

/** The idempotency key of an enrollment's class at a start. */
export function batchBookingKey(enrollmentId: string, startAt: Date): string {
    return `batch:${enrollmentId}:${startAt.toISOString()}`;
}

/**
 * Book one enrollment's classes up to the business's horizon. Never throws
 * for a class it could not book (full, no credit, the business closed or the
 * coach off, already booked by hand): it moves on, and the next run tries the
 * dates still open. Only days the batch still runs are booked.
 */
export async function bookEnrollment(
    enrollmentId: string,
    now: Date = new Date(),
): Promise<BookedRun> {
    const out: BookedRun = { booked: 0, full: [], closed: [] };
    const e = await prisma.batchEnrollment.findUnique({
        where: { id: enrollmentId },
        include: {
            batch: {
                include: {
                    service: true,
                    rules: { select: { dayOfWeek: true } },
                },
            },
            contact: { select: { email: true, removedAt: true } },
        },
    });
    if (e?.status !== "ACTIVE" || e.batch.status !== "ACTIVE") return out;
    if (e.contact.removedAt) return out;
    const { batch } = e;
    const service = batch.service;
    if (service.deletedAt || service.status !== "ACTIVE") return out;
    const rules = await loadBatchRules(prisma, e.organizationId);
    const starts = enrollmentStarts({
        days: e.days.filter((d) => batch.rules.some((r) => r.dayOfWeek === d)),
        startMinute: batch.startMinute,
        zone: service.timezone,
        startsOn: e.startsOn.toISOString().slice(0, 10),
        from: now,
        until: new Date(now.getTime() + rules.aheadWeeks * 7 * 86_400_000),
        keepUntil: e.keepUntil,
    });
    if (starts.length === 0) return out;
    const had = new Set(
        (
            await prisma.booking.findMany({
                where: {
                    batchEnrollmentId: e.id,
                    startAt: { gte: starts[0] },
                },
                select: { startAt: true },
            })
        ).map((b) => b.startAt.getTime()),
    );
    const account = e.customerAccountId
        ? await prisma.customerAccount.findFirst({
              where: { id: e.customerAccountId },
              select: { id: true },
          })
        : null;
    if (!account && !e.contact.email) return out;
    const away = await awayTimes(
        e.organizationId,
        batch.staffId,
        starts[0],
        new Date(
            starts[starts.length - 1].getTime() +
                service.durationMinutes * 60_000,
        ),
    );
    let place = e;
    for (const startAt of starts) {
        if (had.has(startAt.getTime())) continue;
        const endAt = new Date(
            startAt.getTime() + service.durationMinutes * 60_000,
        );
        if (countOverlapping({ startAt, endAt }, away) > 0) {
            out.closed.push(startAt);
            continue;
        }
        const credit = await creditFor(prisma, place, batch, startAt, rules);
        if (!credit) continue;
        const kept = keptCredit(credit);
        if (
            kept.subscriptionId !== place.subscriptionId ||
            kept.packPurchaseId !== place.packPurchaseId
        ) {
            await prisma.batchEnrollment.update({
                where: { id: e.id },
                data: kept,
            });
            place = { ...place, ...kept };
        }
        try {
            await reserve(
                undefined,
                service,
                startAt,
                endAt,
                {
                    startAt: startAt.toISOString(),
                    idempotencyKey: batchBookingKey(e.id, startAt),
                    ...(account ? {} : { bookerEmail: e.contact.email }),
                },
                {
                    source: "batch",
                    actorUserId: null,
                    ...(account
                        ? {
                              account: {
                                  accountId: account.id,
                                  contactId: e.contactId,
                              },
                          }
                        : {}),
                },
                {
                    onRace: "That time is fully booked.",
                    tries: 3,
                    inTx: async (tx: Prisma.TransactionClient, booking) => {
                        // Left, taken out or removed since this run read it.
                        const [live] = await tx.$queryRaw<
                            ({ status: string } | undefined)[]
                        >`SELECT status FROM "BatchEnrollment" WHERE id = ${e.id} FOR SHARE`;
                        if (live?.status !== "ACTIVE") {
                            throw new ConflictException(
                                "They are no longer in this batch.",
                            );
                        }
                        // The business's "Free to skip a day until" (DEC-315).
                        // Worked out first: this sets a deadline, not a move.
                        const freeCancelUntil = new Date(
                            startAt.getTime() - rules.skipHours * 3_600_000,
                        );
                        await tx.booking.update({
                            where: { id: booking.id },
                            data: { freeCancelUntil },
                        });
                        await spendCreditInTx(tx, {
                            organizationId: e.organizationId,
                            bookingId: booking.id,
                            contactId: booking.contactId ?? e.contactId,
                            serviceId: service.id,
                            startAt,
                            credit,
                            batchId: batch.id,
                        });
                    },
                },
                {
                    staffId: batch.staffId,
                    perPerson: false,
                    paidWith: credit.kind === "PACK" ? "PACK" : "MEMBERSHIP",
                    subscriptionId:
                        credit.kind === "MEMBERSHIP"
                            ? credit.subscriptionId
                            : null,
                    batchEnrollmentId: e.id,
                },
            );
            out.booked += 1;
        } catch (err) {
            if (
                err instanceof ConflictException &&
                /fully booked/i.test(err.message)
            ) {
                out.full.push(startAt);
                continue;
            }
            // The credit is used up, the membership ended, or they booked
            // that class themselves: nothing more to do for this date.
            if (err instanceof Error && "getStatus" in err) continue;
            throw err;
        }
    }
    return out;
}

/** When the class can't run: the business closed, or the batch's coach off. */
async function awayTimes(
    organizationId: string,
    staffId: string | null,
    from: Date,
    to: Date,
): Promise<{ startAt: Date; endAt: Date }[]> {
    const [closed, off] = await Promise.all([
        loadClosures(prisma, organizationId, from, to),
        staffId
            ? prisma.staffTimeOff.findMany({
                  where: {
                      organizationId,
                      staffId,
                      startAt: { lt: to },
                      endAt: { gt: from },
                  },
                  select: { startAt: true, endAt: true },
              })
            : [],
    ]);
    return [...closed, ...off];
}

/** `batches.book`: every live enrollment, business by business. */
@Injectable()
export class BatchBookHandler {
    private readonly logger = new Logger(BatchBookHandler.name);

    readonly handle = async (_job: Job): Promise<void> => {
        const now = new Date();
        try {
            const n = await this.sweep(now);
            if (n > 0) this.logger.log(`batches_book booked=${n}`);
        } catch (error) {
            this.logger.error(
                `batches_book failed before it finished: ${nameOf(error)}`,
            );
        }
        if (!(await this.schedule(new Date(now.getTime() + EVERY_MS)))) {
            throw new Error("Could not schedule the next batch booking run");
        }
    };

    async sweep(now: Date): Promise<number> {
        let booked = 0;
        let after = "";
        for (;;) {
            const page = await prisma.batchEnrollment.findMany({
                where: {
                    status: "ACTIVE",
                    batch: { status: "ACTIVE" },
                    id: { gt: after },
                },
                orderBy: { id: "asc" },
                take: PAGE,
                select: { id: true, organizationId: true },
            });
            for (const e of page) {
                try {
                    const r = await runInOrgContext(e.organizationId, () =>
                        bookEnrollment(e.id, now),
                    );
                    booked += r.booked;
                } catch (error) {
                    this.logger.error(
                        `batches_book enrollment=${e.id} failed: ${nameOf(error)}`,
                    );
                }
            }
            if (page.length < PAGE) break;
            after = page[page.length - 1].id;
        }
        return booked;
    }

    async schedule(runAt: Date): Promise<boolean> {
        try {
            await prisma.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${CHAIN_LOCK}))`;
                const waiting = await tx.job.count({
                    where: { type: BATCH_BOOK_TYPE, status: "PENDING" },
                });
                if (waiting > 0) return;
                await tx.job.create({
                    data: { type: BATCH_BOOK_TYPE, payload: {}, runAt },
                });
            });
            return true;
        } catch (error) {
            this.logger.error(
                `Could not schedule the next batch booking run: ${nameOf(error)}`,
            );
            return false;
        }
    }

    async ensureScheduled(now: Date = new Date()): Promise<void> {
        try {
            const live = await prisma.job.count({
                where: {
                    type: BATCH_BOOK_TYPE,
                    status: { in: ["PENDING", "PROCESSING"] },
                },
            });
            if (live === 0) await this.schedule(now);
        } catch (error) {
            this.logger.error(
                `Could not check the batch booking chain: ${nameOf(error)}`,
            );
        }
    }
}

/** An error's name, never its message (it may carry a customer's details). */
function nameOf(error: unknown): string {
    return error instanceof Error ? error.name : "unknown";
}

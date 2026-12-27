import {
    BadRequestException,
    ConflictException,
    HttpException,
    Injectable,
    NotFoundException,
    Optional,
} from "@nestjs/common";
import { prisma, runInOrgContext } from "@saroh/database";
import { DateTime } from "luxon";

import { appointmentsOpen } from "../bookings/appointments-open";
import { cancelFoundBooking } from "../bookings/booking-cancel";
import type { PublicCredit } from "../bookings/booking-credit";
import { loadBookingRules } from "../bookings/booking-rules";
import type { ServiceLevel } from "../bookings/class-level";
import { levelOf } from "../bookings/class-level";
import { offeredOnSite } from "../bookings/public-booking-page";
import type { PublicTimetableService } from "../bookings/public-timetable";
import { serviceCharge } from "../bookings/service-price";
import { fallbackZone } from "../bookings/staff-availability";
import { noticeOn } from "../communications/notice-settings";
import type { GstOnPrice } from "../invoices/gst-price";
import { loadPriceTerms } from "../invoices/price-terms";
import type { WindowLimiter } from "../rate-limits/shared-window";
import { SharedRateLimiter } from "../rate-limits/shared-window";
import type { CustomerContext } from "../site-accounts/customer-context.decorator";
import { enqueueCustomerNotice } from "../site-accounts/customer-notify-queue";
import { bookEnrollment } from "./batch-book";
import { batchPays, creditFor, packsJoin, tooFewClasses } from "./batch-credit";
import {
    askTeamInTx,
    holdsBatchPlace,
    placeFreed,
    placeInLine,
    takeHeldPlace,
} from "./batch-offer";
import {
    batchRules,
    classesAMonth,
    dayOf,
    endOfWeek,
    loadBatchRules,
    nextStart,
    placesShown,
} from "./batch-rules";

/*
 * Batches on the business's site (DEC-315, FD-VG6-1A, FD-VG6-2A): the
 * public cards, what a signed-in member may pay with, joining, the
 * batch's waitlist and leaving. An explicit allow-list like every public
 * read: a batch's name, class, time, days, coach by display name, places
 * left as the business chose to show them, and the drop-in price only
 * when the business shows it. Never who joined.
 */

export interface PublicBatch {
    id: string;
    name: string;
    /** The batch's own short line; null: none said. */
    description: string | null;
    serviceId: string;
    serviceName: string;
    durationMinutes: number;
    days: number[];
    startMinute: number;
    staffName: string | null;
    /** The coach's profile photo (DEC-318); null for none. */
    staffPhotoUrl: string | null;
    /** The class's level and discipline (DEC-318); null: not said. */
    level: ServiceLevel | null;
    category: string | null;
    places: number;
    /** Places left as shown: null when the business keeps it quiet; 0 Full. */
    placesLeft: number | null;
    full: boolean;
    /** The single-class price, when shown to visitors; null otherwise. */
    priceCents: number | null;
    currency: string | null;
    gst: GstOnPrice | null;
    pickDays: boolean;
    approval: boolean;
    /** A freed place: emailed and held 12 hours (OFFER), or given straight away. */
    freedPlace: "OFFER" | "AUTO";
    openForSingles: boolean;
    /** This week's single classes at its time (the booking page's own). */
    singles: { startAt: string; date: string; placesLeft: number }[];
}

export interface PublicBatches {
    timezone: string;
    batches: PublicBatch[];
    /** Packs book the next classes of a batch (NEXT) or singles only. */
    packs: "NEXT" | "SINGLES";
    skipHours: number;
    /** A single class is free to cancel until then; null: no such rule. */
    freeCancelHours: number | null;
    /** The business emails a reminder the day before each class. */
    remindsDayBefore: boolean;
}

export interface MemberBatchStanding {
    batchId: string;
    /** The batch's name and its class's zone, for the account's held places. */
    name: string;
    timezone: string;
    /** What pays, first is the one chosen by default. */
    pays: PublicCredit[];
    joined: {
        days: number[];
        startsOn: string;
        status: string;
        /** What paid has ended and nothing else can: no class is booked. */
        needsCredit: boolean;
    } | null;
    /** Their place in the line while waiting. */
    position: number | null;
    /** A freed place held for them until then (ISO); null when none is. */
    offeredUntil: string | null;
}

export interface MemberBatches {
    batches: MemberBatchStanding[];
    /** The membership that ended most recently, when none is live. */
    ended: { name: string; endedOn: string } | null;
    /** Live memberships on sale that include classes, for "Batches are for members". */
    plans: { id: string; name: string; classesPerMonth: number | null }[];
}

export interface JoinInput {
    days: number[];
    startsOn: string;
    pay: "MEMBERSHIP" | "PACK";
    creditId: string;
}

export interface JoinResult {
    status: "ACTIVE" | "PENDING" | "WAITING";
    booked: number;
    /** Dates that were full: they wait for those. */
    full: string[];
    /** Dates with no class: the business closed, or the coach off. */
    closed: string[];
    position: number | null;
}

/** Where a place stood when it ended. */
interface EndedPlace {
    keptUntil: string;
    was: string;
}

const READS = 120;

@Injectable()
export class MemberBatchesService {
    constructor(
        @Optional()
        private readonly limiter: WindowLimiter = new SharedRateLimiter(
            "batch-reads",
            READS,
            60_000,
        ),
    ) {}

    /** The site's batch cards (public). */
    async publicRead(
        siteId: string,
        caller: string,
        timetable: PublicTimetableService,
        now: Date = new Date(),
    ): Promise<PublicBatches> {
        if (!(await this.limiter.take(caller))) {
            throw new HttpException(
                "Too many requests. Try again shortly.",
                429,
            );
        }
        const site = await prisma.site.findFirst({
            where: { id: siteId, deletedAt: null },
            select: { organizationId: true },
        });
        if (!site) throw new NotFoundException("Nothing to show here");
        const org = site.organizationId;
        const read = await runInOrgContext(org, async () => {
            const rules = await loadBatchRules(prisma, org);
            if (!(await appointmentsOpen(org))) return null;
            const batches = await prisma.classBatch.findMany({
                where: {
                    organizationId: org,
                    status: "ACTIVE",
                    service: {
                        ...offeredOnSite(org, siteId),
                        capacity: { gt: 1 },
                    },
                },
                orderBy: { startMinute: "asc" },
                include: {
                    service: true,
                    staff: { select: { id: true, name: true } },
                    rules: { select: { dayOfWeek: true } },
                    _count: {
                        select: {
                            enrollments: { where: holdsBatchPlace(now) },
                        },
                    },
                },
            });
            const terms =
                batches.length > 0 ? await loadPriceTerms(prisma, org) : null;
            const reminds = await noticeOn(prisma, org, "REMINDER_DAY_BEFORE");
            const { freeCancelHours } = await loadBookingRules(prisma, org);
            return { rules, batches, terms, reminds, freeCancelHours };
        });
        if (!read || read.batches.length === 0) {
            return {
                timezone: fallbackZone(null),
                batches: [],
                packs: read?.rules.packs ?? "NEXT",
                skipHours: read?.rules.skipHours ?? 12,
                freeCancelHours: read?.freeCancelHours ?? null,
                remindsDayBefore: read?.reminds ?? false,
            };
        }
        const { rules, batches, terms } = read;
        const photos = await runInOrgContext(org, () =>
            timetable.staffPhotos(
                org,
                batches.flatMap((b) => b.staff?.id ?? []),
            ),
        );
        const week = await timetable
            .read(
                siteId,
                [...new Set(batches.map((b) => b.serviceId))],
                caller,
                now,
            )
            .catch(() => null);
        return {
            timezone: week?.timezone ?? batches[0].service.timezone,
            packs: rules.packs,
            skipHours: rules.skipHours,
            freeCancelHours: read.freeCancelHours,
            remindsDayBefore: read.reminds,
            batches: batches.map((b) => {
                const own = batchRules(rules, b);
                const open = b.openForSingles && rules.singlesFill;
                const days = mondayFirst(b.rules.map((r) => r.dayOfWeek));
                const left = Math.max(0, b.places - b._count.enrollments);
                const zone = b.service.timezone;
                const charge =
                    rules.dropInPrice && terms
                        ? serviceCharge(b.service, terms)
                        : null;
                return {
                    id: b.id,
                    name: b.name,
                    description: b.description,
                    serviceId: b.serviceId,
                    serviceName: b.service.name,
                    durationMinutes: b.service.durationMinutes,
                    days,
                    startMinute: b.startMinute,
                    staffName: b.staff?.name ?? null,
                    staffPhotoUrl: b.staff
                        ? (photos.get(b.staff.id) ?? null)
                        : null,
                    level: levelOf(b.service.level),
                    category: b.service.category,
                    places: b.places,
                    placesLeft: placesShown(left, own.placesLeft),
                    full: left <= 0,
                    priceCents: charge ? b.service.priceCents : null,
                    currency: charge ? b.service.currency : null,
                    gst: charge?.gst ?? null,
                    pickDays: own.pickDays,
                    approval: own.approval,
                    freedPlace: own.freedPlace,
                    openForSingles: open,
                    singles: open
                        ? (week?.sessions ?? [])
                              .filter((s) => {
                                  if (s.serviceId !== b.serviceId) return false;
                                  const l = DateTime.fromISO(s.startAt, {
                                      zone,
                                  });
                                  return (
                                      days.includes(dayOf(l)) &&
                                      l.hour * 60 + l.minute === b.startMinute
                                  );
                              })
                              .map((s) => ({
                                  startAt: s.startAt,
                                  date: s.date,
                                  placesLeft: s.placesLeft,
                              }))
                        : [],
                };
            }),
        };
    }

    /** What the signed-in member may pay each batch with, and where they stand. */
    async standing(
        customer: CustomerContext,
        now: Date = new Date(),
    ): Promise<MemberBatches> {
        const who = {
            organizationId: customer.organizationId,
            contactId: customer.contactId,
        };
        const rules = await loadBatchRules(prisma, customer.organizationId);
        const packs = await packsJoin(prisma, customer.organizationId, rules);
        const mineHere = {
            contactId: customer.contactId,
            status: { not: "ENDED" },
        };
        const batches = await prisma.classBatch.findMany({
            where: {
                organizationId: customer.organizationId,
                status: "ACTIVE",
                // This site's, and any they are in already.
                OR: [
                    {
                        service: offeredOnSite(
                            customer.organizationId,
                            customer.siteId,
                        ),
                    },
                    { enrollments: { some: mineHere } },
                ],
            },
            include: {
                service: true,
                rules: { select: { dayOfWeek: true } },
                enrollments: { where: mineHere },
            },
        });
        const out: MemberBatchStanding[] = [];
        for (const b of batches) {
            const next = nextStart(b, now);
            const pays = next
                ? await batchPays(prisma, who, b, next, packs)
                : [];
            const found = b.enrollments.length > 0 ? b.enrollments[0] : null;
            // A hold that ran out is theirs no longer (the job ends it).
            const lapsed =
                found?.status === "OFFERED" &&
                (!found.offeredUntil || found.offeredUntil <= now);
            const mine = lapsed ? null : found;
            const offered = mine?.status === "OFFERED";
            out.push({
                batchId: b.id,
                name: b.name,
                timezone: b.service.timezone,
                pays,
                joined:
                    mine && mine.status !== "WAITING" && !offered
                        ? {
                              days: mine.days,
                              startsOn: mine.startsOn
                                  .toISOString()
                                  .slice(0, 10),
                              status: mine.status,
                              needsCredit:
                                  mine.status === "ACTIVE" &&
                                  next !== null &&
                                  !(await creditFor(
                                      prisma,
                                      mine,
                                      b,
                                      next,
                                      rules,
                                  )),
                          }
                        : null,
                position:
                    mine?.status === "WAITING"
                        ? await placeInLine(prisma, mine)
                        : null,
                offeredUntil:
                    offered && mine.offeredUntil
                        ? mine.offeredUntil.toISOString()
                        : null,
            });
        }
        const live = await prisma.customerSubscription.count({
            where: { ...who, status: { in: ["ACTIVE", "PAUSED"] } },
        });
        const last = live
            ? null
            : await prisma.customerSubscription.findFirst({
                  where: { ...who, status: "CANCELLED" },
                  orderBy: { updatedAt: "desc" },
                  select: {
                      updatedAt: true,
                      cancelledAt: true,
                      plan: { select: { name: true } },
                  },
              });
        const plans = await prisma.subscriptionPlan.findMany({
            where: {
                organizationId: customer.organizationId,
                status: "ACTIVE",
                OR: [
                    { classAccess: { in: ["ALL", "CHOSEN"] } },
                    { classAccess: null, classesPerMonth: { gt: 0 } },
                ],
            },
            orderBy: { createdAt: "asc" },
            take: 4,
            select: { id: true, name: true, classesPerMonth: true },
        });
        return {
            batches: out,
            ended: last
                ? {
                      name: last.plan.name,
                      endedOn: (last.cancelledAt ?? last.updatedAt)
                          .toISOString()
                          .slice(0, 10),
                  }
                : null,
            plans,
        };
    }

    /** Join a batch, or its waitlist when it is full. */
    async join(
        customer: CustomerContext,
        batchId: string,
        input: JoinInput,
        waitlist: boolean,
        now: Date = new Date(),
    ): Promise<JoinResult> {
        const batch = await prisma.classBatch.findFirst({
            where: {
                id: batchId,
                organizationId: customer.organizationId,
                status: "ACTIVE",
                // Only what this site shows can be joined from it.
                service: offeredOnSite(
                    customer.organizationId,
                    customer.siteId,
                ),
            },
            include: { service: true, rules: { select: { dayOfWeek: true } } },
        });
        // Appointments switched off: the site shows no batches, so none joins.
        if (!batch || !(await appointmentsOpen(customer.organizationId))) {
            throw new NotFoundException("That batch was not found");
        }
        const rules = batchRules(
            await loadBatchRules(prisma, customer.organizationId),
            batch,
        );
        const own = new Set(batch.rules.map((r) => r.dayOfWeek));
        const days = [...new Set(input.days)];
        if (days.length === 0 || days.some((d) => !own.has(d))) {
            throw new BadRequestException({
                message: "Pick at least one of the batch's days.",
                field: "days",
            });
        }
        if (!rules.pickDays && days.length !== own.size) {
            throw new BadRequestException({
                message: "This batch is joined for all its days.",
                field: "days",
            });
        }
        const zone = batch.service.timezone;
        const today = DateTime.fromJSDate(now, { zone }).startOf("day");
        const startsOn = DateTime.fromISO(input.startsOn, { zone });
        if (
            !startsOn.isValid ||
            startsOn < today ||
            startsOn > today.plus({ weeks: 3 })
        ) {
            throw new BadRequestException({
                message: "Pick a start in the next three weeks.",
                field: "startsOn",
            });
        }
        // What pays must be one the member is offered for this batch now.
        const next = nextStart(batch, now) ?? now;
        const who = {
            organizationId: customer.organizationId,
            contactId: customer.contactId,
        };
        const credit = (
            await batchPays(
                prisma,
                who,
                batch,
                next,
                await packsJoin(prisma, customer.organizationId, rules),
            )
        ).find((p) => p.kind === input.pay && p.id === input.creditId);
        if (!credit) {
            throw new BadRequestException({
                message: "That membership or pack doesn't pay for this batch.",
                field: "pay",
            });
        }
        if (
            credit.kind === "MEMBERSHIP" &&
            tooFewClasses(credit, days.length)
        ) {
            throw new BadRequestException({
                message: `That is about ${classesAMonth(days.length)} classes a month, more than the ${credit.allowance} in your membership.`,
                field: "days",
            });
        }
        const data = {
            organizationId: customer.organizationId,
            batchId,
            contactId: customer.contactId,
            customerAccountId: customer.accountId,
            days,
            startsOn: new Date(`${startsOn.toISODate()}T00:00:00Z`),
            payWith: credit.kind,
            subscriptionId: credit.kind === "MEMBERSHIP" ? credit.id : null,
            packPurchaseId: credit.kind === "PACK" ? credit.id : null,
        };
        const made = await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM "ClassBatch" WHERE id = ${batchId} FOR UPDATE`;
            const mine = await tx.batchEnrollment.findFirst({
                where: {
                    batchId,
                    contactId: customer.contactId,
                    status: { not: "ENDED" },
                },
            });
            if (mine)
                throw new ConflictException("You're already in this batch.");
            const taken = await tx.batchEnrollment.count({
                where: { batchId, ...holdsBatchPlace(now) },
            });
            if (taken >= batch.places) {
                if (!waitlist) {
                    throw new ConflictException({
                        message:
                            "Someone just took the last place. You can join the waitlist, or book the days that still have room.",
                        details: { reason: "batch-full" },
                    });
                }
                // After the last in line, gaps and all: a count would put
                // them ahead once someone has left.
                const last = await tx.batchEnrollment.aggregate({
                    where: { batchId, status: { not: "ENDED" } },
                    _max: { position: true },
                });
                return tx.batchEnrollment.create({
                    data: {
                        ...data,
                        status: "WAITING",
                        position: (last._max.position ?? 0) + 1,
                    },
                });
            }
            const joined = await tx.batchEnrollment.create({
                data: {
                    ...data,
                    status: rules.approval ? "PENDING" : "ACTIVE",
                },
            });
            if (rules.approval) {
                await askTeamInTx(tx, customer.organizationId, joined.id);
            }
            return joined;
        });
        if (made.status !== "ACTIVE") {
            return {
                status: made.status as "PENDING" | "WAITING",
                booked: 0,
                full: [],
                closed: [],
                position:
                    made.status === "WAITING"
                        ? await placeInLine(prisma, made)
                        : null,
            };
        }
        const run = await bookEnrollment(made.id, now);
        return {
            status: "ACTIVE",
            booked: run.booked,
            full: run.full.map((d) => d.toISOString()),
            closed: run.closed.map((d) => d.toISOString()),
            position: null,
        };
    }

    /**
     * Leave: this week stays booked; later classes are let go, their
     * credits handed back, and the first in the batch's line takes the place.
     */
    async leave(
        customer: CustomerContext,
        batchId: string,
        now: Date = new Date(),
    ): Promise<EndedPlace> {
        const e = await prisma.batchEnrollment.findFirst({
            where: {
                batchId,
                organizationId: customer.organizationId,
                contactId: customer.contactId,
                status: { not: "ENDED" },
            },
            select: { id: true },
        });
        const ended =
            e && (await endPlace(customer.organizationId, e.id, null, now));
        if (!ended) throw new NotFoundException("You're not in this batch.");
        return ended;
    }

    /** Take the place held for them (BATCH_PLACE_OFFER's link). */
    take(
        customer: CustomerContext,
        batchId: string,
        now: Date = new Date(),
    ): ReturnType<typeof takeHeldPlace> {
        return takeHeldPlace(customer, batchId, now);
    }
}

function mondayFirst(days: number[]): number[] {
    return [...new Set(days)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
}

/**
 * End a live place: the member leaves (`takenOutBy` null), or the business
 * takes someone who joined out of the batch, naming who did. Null when there
 * is no such place any more.
 */
export async function endPlace(
    organizationId: string,
    enrollmentId: string,
    takenOutBy: string | null,
    now: Date,
): Promise<EndedPlace | null> {
    const e = await prisma.batchEnrollment.findFirst({
        where: { id: enrollmentId, organizationId, status: { not: "ENDED" } },
        include: {
            batch: { include: { service: { select: { timezone: true } } } },
        },
    });
    if (!e) return null;
    const keepUntil = endOfWeek(now, e.batch.service.timezone);
    const was = await prisma.$transaction(async (tx) => {
        // Where it stands now, under its lock: a second press ends nothing,
        // and one given a place since the page was read has classes to let go.
        const [place] = await tx.$queryRaw<
            ({ status: string } | undefined)[]
        >`SELECT status FROM "BatchEnrollment" WHERE id = ${e.id} FOR UPDATE`;
        const status = place?.status;
        if (!status || status === "ENDED") return null;
        await tx.batchEnrollment.update({
            where: { id: e.id },
            data: { status: "ENDED", endedAt: now, keepUntil },
        });
        // One message for all of it, never one per class.
        if (status === "ACTIVE") {
            await enqueueCustomerNotice(tx, organizationId, {
                kind: "BATCH_LEFT",
                eventKey: `batch-left:${e.id}`,
                batchEnrollmentId: e.id,
            });
        }
        return status;
    });
    if (!was) return null;
    const later = await prisma.booking.findMany({
        where: {
            batchEnrollmentId: e.id,
            status: { not: "CANCELLED" },
            startAt: { gt: keepUntil },
        },
    });
    for (const b of later) {
        await cancelFoundBooking(
            b,
            { organizationId, userId: takenOutBy, mayRefundByHand: false },
            now,
            // The business's own cancel is never late for the member.
            { leavesBatch: true, returnCredit: takenOutBy !== null },
            // A batch class is paid with a credit: no money to send back.
            () => Promise.resolve("REFUSED" as const),
        );
    }
    if (was !== "WAITING") await placeFreed(e.batchId, now);
    return { keptUntil: keepUntil.toISOString(), was };
}

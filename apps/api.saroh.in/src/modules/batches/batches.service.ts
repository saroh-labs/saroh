import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";
import { DateTime } from "luxon";

import type { OrganizationContext } from "../../common/types/organization-context";
import { requireBookingPower } from "../bookings/booking-access";
import type { OwnDiary } from "../bookings/own-diary";
import {
    isOwnBooking,
    ownBookingsWhere,
    ownDiaryOf,
} from "../bookings/own-diary";
import { fallbackZone } from "../bookings/staff-availability";
import { allows } from "../organizations/organization-policy";
import { enqueueCustomerNotice } from "../site-accounts/customer-notify-queue";
import { siteOriginOf } from "../sites/site-origin";
import type { ClassAccess } from "../subscriptions/class-access";
import {
    CLASS_ACCESS_SELECT,
    includesClass,
} from "../subscriptions/class-access";
import { bookEnrollment } from "./batch-book";
import { creditFor } from "./batch-credit";
import { placeFreed } from "./batch-offer";
import type { BatchOwn, BatchRules } from "./batch-rules";
import {
    BATCH_DESCRIPTION_MAX,
    batchDescription,
    batchesPath,
    checkedChange,
    dayOf,
    FREED_PLACE,
    loadBatchRules,
    nextStart,
    PLACES_LEFT,
    rulesOf,
} from "./batch-rules";
import { endPlace } from "./member-batches";

/*
 * Bookings › Batches for the team (DEC-315, FD-VG6-3B): the list, one
 * batch's joined, single classes and waitlist, making and changing a batch,
 * stopping it, and the batch settings (FD-VG6-4). Owner and Admin change
 * them (`service:write`); Staff read (`booking:read`). Every write is
 * checked here.
 */

const EDIT_REFUSAL = "Only the owner or an admin can make or change batches.";
const SETTINGS_REFUSAL =
    "Only the owner and admins change these, because they change what every member sees.";

type Tx = Prisma.TransactionClient;

export interface BatchPlanTick {
    id: string;
    name: string;
    classesPerMonth: number | null;
    /** Includes every class (ALL, or a plan from before with a limit). */
    everyClass: boolean;
    /** Classes it includes whole, every batch of them with it. */
    serviceIds: string[];
}

export interface BatchRow {
    id: string;
    name: string;
    /** Its own short line on the site's cards; null: none said. */
    description: string | null;
    serviceId: string;
    serviceName: string;
    durationMinutes: number;
    capacity: number;
    days: number[];
    startMinute: number;
    staffId: string | null;
    staffName: string | null;
    places: number;
    joined: number;
    waiting: number;
    pending: number;
    singlesThisWeek: number;
    openForSingles: boolean;
    status: "ACTIVE" | "STOPPED";
    own: BatchOwn;
    /** The memberships that include it, by name. */
    plans: { id: string; name: string }[];
}

export interface BatchesView {
    timezone: string;
    batches: BatchRow[];
    classes: {
        id: string;
        name: string;
        durationMinutes: number;
        capacity: number;
    }[];
    staff: { id: string; name: string }[];
    plans: BatchPlanTick[];
    /** "Strength class runs at 6:30 am on 5 weekdays. Make it one batch." */
    suggestion: {
        serviceId: string;
        serviceName: string;
        startMinute: number;
        days: number[];
    } | null;
    canEdit: boolean;
}

export interface BatchDetail {
    batch: BatchRow;
    /** The class's zone, for its dates. */
    timezone: string;
    joined: {
        id: string;
        contactId: string;
        name: string;
        joinedOn: string;
        days: number[];
        pays: string;
        /** What paid has ended and nothing else can: no class is booked. */
        needsCredit: boolean;
        status: "ACTIVE" | "PENDING";
    }[];
    /** Where a person joins it on the business's site; null: no page shows batches. */
    joinUrl: string | null;
    singles: {
        bookingId: string;
        contactId: string | null;
        name: string;
        startAt: string;
        paidWith: string | null;
        email: string | null;
    }[];
    waiting: {
        id: string;
        contactId: string;
        name: string;
        since: string;
        /** A freed place emailed to them and held until then; null waiting. */
        heldUntil: string | null;
    }[];
    /** Single classes at its time, average a day, the last 8 weeks. */
    weeks: { week: string; average: number }[];
    canEdit: boolean;
}

export interface BatchCheck {
    /** People with single bookings at these times in the next 2 weeks. */
    booked: number;
    /** Days the coach is busy with something else at this time. */
    busy: { day: number; what: string }[];
}

export interface BatchInput {
    serviceId?: string;
    name?: string;
    description?: string | null;
    days?: number[];
    startMinute?: number;
    staffId?: string | null;
    places?: number;
    openForSingles?: boolean;
    planIds?: string[];
    placesLeft?: string | null;
    pickDays?: boolean | null;
    approval?: boolean | null;
    freedPlace?: string | null;
}

export interface BatchSettingsView extends BatchRules {
    canEdit: boolean;
    batches: {
        id: string;
        name: string;
        own: BatchOwn;
        days: number[];
        startMinute: number;
        durationMinutes: number;
        staffName: string | null;
    }[];
}

function personName(c: {
    firstName: string | null;
    lastName: string | null;
    email: string;
}): string {
    const name = [c.firstName, c.lastName].filter(Boolean).join(" ").trim();
    return name || c.email;
}

const BATCH_INCLUDE = {
    service: {
        select: {
            name: true,
            durationMinutes: true,
            capacity: true,
            timezone: true,
            id: true,
            visits: true,
        },
    },
    staff: { select: { name: true } },
    rules: { select: { dayOfWeek: true } },
    enrollments: {
        where: { status: { not: "ENDED" } },
        select: { status: true },
    },
    planAccess: { select: { plan: { select: { id: true, name: true } } } },
} satisfies Prisma.ClassBatchInclude;

type BatchWith = Prisma.ClassBatchGetPayload<{ include: typeof BATCH_INCLUDE }>;

@Injectable()
export class BatchesService {
    // ── Reads ──────────────────────────────────────────────────────────

    async list(
        ctx: OrganizationContext,
        now: Date = new Date(),
    ): Promise<BatchesView> {
        requireBookingPower(ctx, "booking:read");
        const org = ctx.organizationId;
        const [batches, classes, staff, plans, rules] = await Promise.all([
            prisma.classBatch.findMany({
                where: { organizationId: org },
                include: BATCH_INCLUDE,
            }),
            prisma.service.findMany({
                where: {
                    organizationId: org,
                    deletedAt: null,
                    status: "ACTIVE",
                    capacity: { gt: 1 },
                },
                orderBy: { name: "asc" },
                select: {
                    id: true,
                    name: true,
                    durationMinutes: true,
                    capacity: true,
                    timezone: true,
                },
            }),
            prisma.staffMember.findMany({
                where: { organizationId: org, status: "ACTIVE" },
                orderBy: { name: "asc" },
                select: { id: true, name: true },
            }),
            this.planTicks(org),
            prisma.availabilityRule.findMany({
                where: {
                    organizationId: org,
                    batchId: null,
                    service: {
                        deletedAt: null,
                        status: "ACTIVE",
                        capacity: { gt: 1 },
                    },
                },
                select: {
                    serviceId: true,
                    dayOfWeek: true,
                    startMinute: true,
                },
            }),
        ]);
        // Calendar only sees the batches on their own diary (DEC-111).
        const own = await ownDiaryOf(prisma, ctx);
        const rows = await this.rows(
            batches.filter((b) => isOwnBooking(own, b)),
            plans,
            now,
        );
        const timezone =
            classes.length > 0 ? classes[0].timezone : fallbackZone(null);
        return {
            timezone,
            batches: rows,
            classes: classes.map(({ timezone: _z, ...c }) => c),
            staff: own ? staff.filter((s) => s.id === own.staffId) : staff,
            plans: own
                ? []
                : plans.map(({ items: _i, classAccess: _a, ...p }) => p),
            suggestion: own ? null : suggestionOf(rules, batches, classes),
            canEdit: allows(ctx, "service:write"),
        };
    }

    async detail(
        ctx: OrganizationContext,
        id: string,
        now: Date = new Date(),
    ): Promise<BatchDetail> {
        requireBookingPower(ctx, "booking:read");
        const batch = await this.own(ctx, id);
        const own = await ownDiaryOf(prisma, ctx);
        if (!isOwnBooking(own, batch)) {
            throw new NotFoundException("Batch not found");
        }
        // An email, or one standing in for a missing name, needs contact:read.
        const emails = allows(ctx, "contact:read");
        const nameOf = (c: Parameters<typeof personName>[0]) =>
            personName(emails ? c : { ...c, email: "Someone" });
        const plans = await this.planTicks(ctx.organizationId);
        const [row] = await this.rows([batch], plans, now);
        const enrollments = await prisma.batchEnrollment.findMany({
            where: { batchId: id, status: { not: "ENDED" } },
            orderBy: [{ position: "asc" }, { createdAt: "asc" }],
            include: {
                contact: {
                    select: { firstName: true, lastName: true, email: true },
                },
            },
        });
        const subs = await prisma.customerSubscription.findMany({
            where: {
                id: {
                    in: enrollments.flatMap((e) =>
                        e.subscriptionId ? [e.subscriptionId] : [],
                    ),
                },
            },
            select: { id: true, plan: { select: { name: true } } },
        });
        const planOf = new Map(subs.map((s) => [s.id, s.plan.name]));
        const singles = await this.singleBookings(batch, now, 14, own);
        const next = batch.status === "ACTIVE" ? nextStart(batch, now) : null;
        const rules = await loadBatchRules(prisma, ctx.organizationId);
        const unpaid = new Set<string>();
        for (const e of enrollments) {
            if (
                next &&
                e.status === "ACTIVE" &&
                !(await creditFor(prisma, e, batch, next, rules))
            ) {
                unpaid.add(e.id);
            }
        }
        return {
            batch: row,
            timezone: batch.service.timezone,
            joined: enrollments
                .filter((e) => e.status === "ACTIVE" || e.status === "PENDING")
                .map((e) => ({
                    id: e.id,
                    contactId: e.contactId,
                    name: nameOf(e.contact),
                    joinedOn: e.createdAt.toISOString(),
                    days: e.days,
                    pays:
                        e.payWith === "PACK"
                            ? "Class pack"
                            : (planOf.get(e.subscriptionId ?? "") ??
                              "Membership"),
                    needsCredit: unpaid.has(e.id),
                    status: e.status as "ACTIVE" | "PENDING",
                })),
            joinUrl: await this.joinUrl(ctx.organizationId, id),
            singles: singles.map((b) => ({
                bookingId: b.id,
                contactId: b.contactId,
                name: b.contact ? nameOf(b.contact) : (b.bookerName ?? ""),
                startAt: b.startAt.toISOString(),
                paidWith: b.paidWith,
                email: emails ? (b.contact?.email ?? b.bookerEmail) : null,
            })),
            waiting: enrollments
                .filter((e) => e.status === "WAITING" || e.status === "OFFERED")
                .map((e) => ({
                    id: e.id,
                    contactId: e.contactId,
                    name: nameOf(e.contact),
                    since: e.createdAt.toISOString(),
                    // A freed place emailed to them, held until then.
                    heldUntil:
                        e.status === "OFFERED" && e.offeredUntil
                            ? e.offeredUntil.toISOString()
                            : null,
                })),
            weeks: await this.weeks(batch, now),
            canEdit: allows(ctx, "service:write"),
        };
    }

    /** Before saving: who is booked at these times, and is the coach free. */
    async check(
        ctx: OrganizationContext,
        input: {
            serviceId: string;
            days: number[];
            startMinute: number;
            staffId?: string | null;
            batchId?: string;
        },
        now: Date = new Date(),
    ): Promise<BatchCheck> {
        // For the make and edit sheet only: it says how busy a coach is.
        requireBookingPower(ctx, "service:write", EDIT_REFUSAL);
        const service = await this.classOf(ctx, input.serviceId);
        const days = checkedDays(input.days);
        const zone = service.timezone;
        const until = new Date(now.getTime() + 14 * 86_400_000);
        const atTime = (d: Date) => {
            const l = DateTime.fromJSDate(d, { zone });
            return (
                days.includes(dayOf(l)) &&
                l.hour * 60 + l.minute === input.startMinute
            );
        };
        const bookings = await prisma.booking.findMany({
            where: {
                organizationId: ctx.organizationId,
                serviceId: service.id,
                status: { not: "CANCELLED" },
                batchEnrollmentId: null,
                startAt: { gte: now, lt: until },
            },
            select: { startAt: true, contactId: true },
        });
        const booked = new Set(
            bookings.filter((b) => atTime(b.startAt)).map((b) => b.contactId),
        ).size;
        const busy: BatchCheck["busy"] = [];
        if (input.staffId) {
            const end = input.startMinute + service.durationMinutes;
            const theirs = await prisma.booking.findMany({
                where: {
                    organizationId: ctx.organizationId,
                    staffId: input.staffId,
                    status: { not: "CANCELLED" },
                    serviceId: { not: service.id },
                    startAt: { gte: now, lt: until },
                },
                select: {
                    startAt: true,
                    endAt: true,
                    service: { select: { name: true } },
                },
            });
            for (const b of theirs) {
                const s = DateTime.fromJSDate(b.startAt, { zone });
                const e = DateTime.fromJSDate(b.endAt, { zone });
                const from = s.hour * 60 + s.minute;
                const to = from + e.diff(s, "minutes").minutes;
                const day = dayOf(s);
                if (
                    days.includes(day) &&
                    from < end &&
                    to > input.startMinute &&
                    !busy.some((x) => x.day === day)
                ) {
                    busy.push({ day, what: b.service.name });
                }
            }
        }
        return { booked, busy };
    }

    /** This batch, open to join, on a published page that shows batches. */
    private async joinUrl(
        organizationId: string,
        batchId: string,
    ): Promise<string | null> {
        const sites = await prisma.site.findMany({
            where: {
                organizationId,
                deletedAt: null,
                currentPublicationId: { not: null },
            },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: {
                id: true,
                currentPublication: { select: { snapshot: true } },
            },
        });
        for (const site of sites) {
            const path = batchesPath(site.currentPublication?.snapshot);
            if (path === null) continue;
            const origin = await siteOriginOf(organizationId, {
                siteId: site.id,
            });
            if (origin) return `${origin}${path}?batch=${batchId}&join=1`;
        }
        return null;
    }

    // ── Writes ─────────────────────────────────────────────────────────

    async create(
        ctx: OrganizationContext,
        input: BatchInput,
    ): Promise<BatchRow> {
        requireBookingPower(ctx, "service:write", EDIT_REFUSAL);
        if (!input.serviceId) {
            throw new BadRequestException({
                message: "Choose the class.",
                field: "serviceId",
            });
        }
        const service = await this.classOf(ctx, input.serviceId);
        const name = checkedName(input.name);
        const days = checkedDays(input.days ?? []);
        const startMinute = checkedMinute(
            input.startMinute,
            service.durationMinutes,
        );
        const places = checkedPlaces(input.places, service.capacity);
        const staffId = await this.checkedStaff(ctx, input.staffId);
        const id = await prisma.$transaction(async (tx) => {
            const batch = await tx.classBatch.create({
                data: {
                    organizationId: ctx.organizationId,
                    serviceId: service.id,
                    name,
                    description: checkedDescription(input.description),
                    staffId,
                    startMinute,
                    endMinute: startMinute + service.durationMinutes,
                    places,
                    openForSingles: input.openForSingles ?? true,
                    ...ownOf(input),
                },
            });
            await this.linkDays(tx, batch, days);
            if (input.planIds) {
                await this.setPlans(
                    tx,
                    ctx,
                    batch.id,
                    service.id,
                    input.planIds,
                );
            }
            return batch.id;
        });
        return this.row(ctx, id);
    }

    async update(
        ctx: OrganizationContext,
        id: string,
        input: BatchInput,
    ): Promise<BatchRow> {
        requireBookingPower(ctx, "service:write", EDIT_REFUSAL);
        const batch = await this.own(ctx, id);
        const data: Prisma.ClassBatchUpdateInput = { ...ownOf(input) };
        if (input.name !== undefined) data.name = checkedName(input.name);
        if (input.description !== undefined) {
            data.description = checkedDescription(input.description);
        }
        if (input.places !== undefined) {
            data.places = checkedPlaces(input.places, batch.service.capacity);
        }
        if (input.openForSingles !== undefined) {
            data.openForSingles = input.openForSingles;
        }
        if (input.staffId !== undefined) {
            const staffId = await this.checkedStaff(ctx, input.staffId);
            data.staff = staffId
                ? { connect: { id: staffId } }
                : { disconnect: true };
        }
        if (input.startMinute !== undefined) {
            const startMinute = checkedMinute(
                input.startMinute,
                batch.service.durationMinutes,
            );
            if (startMinute !== batch.startMinute) {
                throw new BadRequestException({
                    message:
                        "A batch keeps its time. Make a new batch for another time.",
                    field: "startMinute",
                });
            }
        }
        await prisma.$transaction(async (tx) => {
            await tx.classBatch.update({ where: { id }, data });
            if (input.days) {
                const days = checkedDays(input.days);
                if (batch.status === "STOPPED") {
                    // It sells nothing while stopped: kept for its return.
                    await tx.classBatch.update({
                        where: { id },
                        data: { stoppedDays: days },
                    });
                } else {
                    await this.linkDays(tx, batch, days);
                }
                await dropDaysInTx(tx, id, days);
            }
            if (input.planIds) {
                await this.setPlans(
                    tx,
                    ctx,
                    id,
                    batch.serviceId,
                    input.planIds,
                );
            }
        });
        // More places, or a batch now adding straight away: fill from the line.
        if (
            (input.places !== undefined && input.places > batch.places) ||
            input.freedPlace !== undefined
        ) {
            await placeFreed(id);
        }
        return this.row(ctx, id);
    }

    /**
     * Stop: no new dates are made; classes already booked stay. The times
     * the batch added stop selling; the class's own stay as single classes.
     */
    async stop(ctx: OrganizationContext, id: string): Promise<BatchRow> {
        requireBookingPower(ctx, "service:write", EDIT_REFUSAL);
        const batch = await this.own(ctx, id);
        await prisma.$transaction(async (tx) => {
            const { count } = await tx.classBatch.updateMany({
                where: { id, status: "ACTIVE" },
                data: {
                    status: "STOPPED",
                    stoppedAt: new Date(),
                    stoppedDays: daysOf(batch),
                },
            });
            if (count > 0) await this.linkDays(tx, batch, []);
        });
        return this.row(ctx, id);
    }

    /** Undo a stop: its days run and sell again. */
    async resume(ctx: OrganizationContext, id: string): Promise<BatchRow> {
        requireBookingPower(ctx, "service:write", EDIT_REFUSAL);
        const batch = await this.own(ctx, id);
        await prisma.$transaction(async (tx) => {
            const { count } = await tx.classBatch.updateMany({
                where: { id, status: "STOPPED" },
                data: { status: "ACTIVE", stoppedAt: null, stoppedDays: [] },
            });
            if (count > 0) await this.linkDays(tx, batch, daysOf(batch));
        });
        return this.row(ctx, id);
    }

    /**
     * Undo making a batch: only while nobody has joined. The times it added
     * go with it; the class's own times stay as single classes.
     */
    async remove(ctx: OrganizationContext, id: string): Promise<void> {
        requireBookingPower(ctx, "service:write", EDIT_REFUSAL);
        await this.own(ctx, id);
        const anyone = await prisma.batchEnrollment.count({
            where: { batchId: id },
        });
        if (anyone > 0) {
            throw new ConflictException(
                "People have joined this batch. Stop it instead.",
            );
        }
        await prisma.$transaction(async (tx) => {
            await tx.availabilityRule.deleteMany({
                where: { batchId: id, madeByBatch: true },
            });
            await tx.classBatch.delete({ where: { id } });
        });
    }

    /** A join that waits for the business's yes (approval on). */
    async decide(
        ctx: OrganizationContext,
        id: string,
        enrollmentId: string,
        approve: boolean,
    ): Promise<void> {
        requireBookingPower(ctx, "service:write", EDIT_REFUSAL);
        const batch = await this.own(ctx, id);
        if (approve && batch.status !== "ACTIVE") {
            throw new ConflictException(
                "This batch is stopped. Start it again to approve them, or decline.",
            );
        }
        const e = await prisma.batchEnrollment.findFirst({
            where: { id: enrollmentId, batchId: id, status: "PENDING" },
        });
        if (!e) throw new NotFoundException("That join was not found");
        await prisma.$transaction(async (tx) => {
            // Still waiting: two people answering at once tell them once.
            const { count } = await tx.batchEnrollment.updateMany({
                where: { id: e.id, status: "PENDING" },
                data: approve
                    ? { status: "ACTIVE" }
                    : { status: "ENDED", endedAt: new Date() },
            });
            if (count === 0) {
                throw new NotFoundException("That join was not found");
            }
            await enqueueCustomerNotice(tx, ctx.organizationId, {
                kind: approve ? "BATCH_JOIN_APPROVED" : "BATCH_JOIN_DECLINED",
                eventKey: `batch-join:${e.id}`,
                batchEnrollmentId: e.id,
            });
        });
        if (approve) await bookEnrollment(e.id);
        else await placeFreed(id);
    }

    /**
     * Take someone who joined out of the batch, as leaving it does: this
     * week's classes stay booked, later ones go and give their credit back,
     * they are told once, and the place goes to the next in line.
     */
    async takeOut(
        ctx: OrganizationContext,
        id: string,
        enrollmentId: string,
        now: Date = new Date(),
    ): Promise<void> {
        requireBookingPower(ctx, "service:write", EDIT_REFUSAL);
        const e = await prisma.batchEnrollment.findFirst({
            where: {
                id: enrollmentId,
                batchId: id,
                organizationId: ctx.organizationId,
                status: "ACTIVE",
            },
            select: { id: true },
        });
        const ended =
            e && (await endPlace(ctx.organizationId, e.id, ctx.userId, now));
        if (!ended) {
            throw new NotFoundException("They're no longer in this batch.");
        }
    }

    /** A membership plan's classes (the plan editor's "Classes it includes"). */
    async setPlanAccess(
        ctx: OrganizationContext,
        planId: string,
        input: {
            access: ClassAccess;
            serviceIds?: string[];
            batchIds?: string[];
        },
    ): Promise<PlanAccessView> {
        requireBookingPower(
            ctx,
            "service:write",
            "Only the owner or an admin can change what a membership includes.",
        );
        const plan = await prisma.subscriptionPlan.findFirst({
            where: { id: planId, organizationId: ctx.organizationId },
            select: { id: true },
        });
        if (!plan) throw new NotFoundException("Membership not found");
        const org = ctx.organizationId;
        const serviceIds = [...new Set(input.serviceIds ?? [])];
        const batchIds = [...new Set(input.batchIds ?? [])];
        if (input.access === "CHOSEN") {
            const [s, b] = await Promise.all([
                prisma.service.count({
                    where: { id: { in: serviceIds }, organizationId: org },
                }),
                prisma.classBatch.count({
                    where: { id: { in: batchIds }, organizationId: org },
                }),
            ]);
            if (s !== serviceIds.length || b !== batchIds.length) {
                throw new NotFoundException("Class not found");
            }
        }
        await prisma.$transaction(async (tx) => {
            await tx.subscriptionPlan.update({
                where: { id: planId },
                data: { classAccess: input.access },
            });
            await tx.planClassAccess.deleteMany({ where: { planId } });
            if (input.access === "CHOSEN") {
                await tx.planClassAccess.createMany({
                    data: [
                        ...serviceIds.map((serviceId) => ({
                            organizationId: org,
                            planId,
                            serviceId,
                        })),
                        ...batchIds.map((batchId) => ({
                            organizationId: org,
                            planId,
                            batchId,
                        })),
                    ],
                });
            }
        });
        return this.planAccess(ctx, planId);
    }

    async planAccess(
        ctx: OrganizationContext,
        planId: string,
    ): Promise<PlanAccessView> {
        requireBookingPower(ctx, "booking:read");
        const org = ctx.organizationId;
        const plan = await prisma.subscriptionPlan.findFirst({
            where: { id: planId, organizationId: org },
            select: { classesPerMonth: true, ...CLASS_ACCESS_SELECT },
        });
        if (!plan) throw new NotFoundException("Membership not found");
        const [classes, batches] = await Promise.all([
            prisma.service.findMany({
                where: {
                    organizationId: org,
                    deletedAt: null,
                    status: "ACTIVE",
                    capacity: { gt: 1 },
                },
                orderBy: { name: "asc" },
                select: { id: true, name: true },
            }),
            prisma.classBatch.findMany({
                where: { organizationId: org, status: "ACTIVE" },
                orderBy: { startMinute: "asc" },
                select: { id: true, name: true },
            }),
        ]);
        return {
            access: (plan.classAccess as ClassAccess | null) ?? null,
            classesPerMonth: plan.classesPerMonth,
            serviceIds: plan.classAccessItems.flatMap((i) =>
                i.serviceId ? [i.serviceId] : [],
            ),
            batchIds: plan.classAccessItems.flatMap((i) =>
                i.batchId ? [i.batchId] : [],
            ),
            classes,
            batches,
            canEdit: allows(ctx, "service:write"),
        };
    }

    // ── Settings ───────────────────────────────────────────────────────

    async settings(ctx: OrganizationContext): Promise<BatchSettingsView> {
        requireBookingPower(ctx, "booking:read");
        return this.settingsView(
            ctx,
            await loadBatchRules(prisma, ctx.organizationId),
        );
    }

    async updateSettings(
        ctx: OrganizationContext,
        change: Partial<BatchRules>,
    ): Promise<BatchSettingsView> {
        requireBookingPower(ctx, "service:write", SETTINGS_REFUSAL);
        const data = checkedChange(change);
        const row = await prisma.batchSettings.upsert({
            where: { organizationId: ctx.organizationId },
            create: { organizationId: ctx.organizationId, ...data },
            update: data,
        });
        return this.settingsView(ctx, rulesOf(row));
    }

    private async settingsView(
        ctx: OrganizationContext,
        rules: BatchRules,
    ): Promise<BatchSettingsView> {
        const batches = await prisma.classBatch.findMany({
            where: { organizationId: ctx.organizationId, status: "ACTIVE" },
            orderBy: { startMinute: "asc" },
            include: {
                rules: { select: { dayOfWeek: true } },
                staff: { select: { name: true } },
                service: { select: { durationMinutes: true } },
            },
        });
        return {
            ...rules,
            canEdit: allows(ctx, "service:write"),
            batches: batches.map((b) => ({
                id: b.id,
                name: b.name,
                own: {
                    placesLeft: b.placesLeft,
                    pickDays: b.pickDays,
                    approval: b.approval,
                    freedPlace: b.freedPlace,
                },
                days: sortedDays(b.rules.map((r) => r.dayOfWeek)),
                startMinute: b.startMinute,
                durationMinutes: b.service.durationMinutes,
                staffName: b.staff?.name ?? null,
            })),
        };
    }

    // ── Pieces ─────────────────────────────────────────────────────────

    private async own(
        ctx: OrganizationContext,
        id: string,
    ): Promise<BatchWith> {
        const batch = await prisma.classBatch.findFirst({
            where: { id, organizationId: ctx.organizationId },
            include: BATCH_INCLUDE,
        });
        if (!batch) throw new NotFoundException("Batch not found");
        return batch;
    }

    private async row(ctx: OrganizationContext, id: string): Promise<BatchRow> {
        const batch = await this.own(ctx, id);
        const [row] = await this.rows(
            [batch],
            await this.planTicks(ctx.organizationId),
            new Date(),
        );
        return row;
    }

    private async classOf(ctx: OrganizationContext, serviceId: string) {
        const service = await prisma.service.findFirst({
            where: {
                id: serviceId,
                organizationId: ctx.organizationId,
                deletedAt: null,
            },
            select: {
                id: true,
                durationMinutes: true,
                capacity: true,
                timezone: true,
            },
        });
        if (!service) throw new NotFoundException("Class not found");
        if (service.capacity <= 1) {
            throw new BadRequestException({
                message:
                    "A batch is made from a class with more than one place.",
                field: "serviceId",
            });
        }
        return service;
    }

    private async checkedStaff(
        ctx: OrganizationContext,
        staffId: string | null | undefined,
    ): Promise<string | null> {
        if (!staffId) return null;
        const found = await prisma.staffMember.findFirst({
            where: {
                id: staffId,
                organizationId: ctx.organizationId,
                status: "ACTIVE",
            },
            select: { id: true },
        });
        if (!found) throw new NotFoundException("Coach not found");
        return found.id;
    }

    /**
     * The batch's days are its weekly times: a class's own time on a day is
     * taken into the batch and a day it never ran gets one the batch made. A
     * day left out: the batch's own time goes, the class's goes back to being
     * a single-class time.
     */
    private async linkDays(
        tx: Tx,
        batch: {
            id: string;
            organizationId: string;
            serviceId: string;
            startMinute: number;
            endMinute: number;
        },
        days: number[],
    ): Promise<void> {
        const leftOut = { batchId: batch.id, dayOfWeek: { notIn: days } };
        await tx.availabilityRule.deleteMany({
            where: { ...leftOut, madeByBatch: true },
        });
        await tx.availabilityRule.updateMany({
            where: leftOut,
            data: { batchId: null },
        });
        for (const dayOfWeek of days) {
            const linked = await tx.availabilityRule.findFirst({
                where: { batchId: batch.id, dayOfWeek },
                select: { id: true },
            });
            if (linked) continue;
            const own = await tx.availabilityRule.findFirst({
                where: {
                    serviceId: batch.serviceId,
                    dayOfWeek,
                    startMinute: batch.startMinute,
                    // Or left on a batch stopped before stopping let go.
                    OR: [{ batchId: null }, { batch: { status: "STOPPED" } }],
                },
                select: { id: true },
            });
            if (own) {
                await tx.availabilityRule.update({
                    where: { id: own.id },
                    data: { batchId: batch.id },
                });
            } else {
                await tx.availabilityRule.create({
                    data: {
                        organizationId: batch.organizationId,
                        serviceId: batch.serviceId,
                        dayOfWeek,
                        startMinute: batch.startMinute,
                        endMinute: batch.endMinute,
                        batchId: batch.id,
                        madeByBatch: true,
                    },
                });
            }
        }
    }

    /**
     * The memberships ticked on the sheet include the batch; one unticked
     * stops including it. A plan that includes every class stays as it is.
     */
    private async setPlans(
        tx: Tx,
        ctx: OrganizationContext,
        batchId: string,
        serviceId: string,
        planIds: string[],
    ): Promise<void> {
        const plans = await tx.subscriptionPlan.findMany({
            where: {
                organizationId: ctx.organizationId,
                status: { not: "ARCHIVED" },
            },
            select: { id: true, classesPerMonth: true, ...CLASS_ACCESS_SELECT },
        });
        const want = new Set(planIds);
        for (const id of want) {
            if (!plans.some((p) => p.id === id)) {
                throw new NotFoundException("Membership not found");
            }
        }
        for (const p of plans) {
            if (everyClass(p)) continue;
            const has = includesClass(p, serviceId, batchId) === true;
            if (want.has(p.id) && !has) {
                await tx.subscriptionPlan.update({
                    where: { id: p.id },
                    data: { classAccess: "CHOSEN" },
                });
                await tx.planClassAccess.create({
                    data: {
                        organizationId: ctx.organizationId,
                        planId: p.id,
                        batchId,
                    },
                });
            } else if (!want.has(p.id) && has) {
                await tx.planClassAccess.deleteMany({
                    where: { planId: p.id, batchId },
                });
            }
        }
    }

    private async planTicks(organizationId: string): Promise<PlanTickFull[]> {
        const plans = await prisma.subscriptionPlan.findMany({
            where: { organizationId, status: { not: "ARCHIVED" } },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: {
                id: true,
                name: true,
                classesPerMonth: true,
                ...CLASS_ACCESS_SELECT,
            },
        });
        return plans.map((p) => ({
            id: p.id,
            name: p.name,
            classesPerMonth: p.classesPerMonth,
            everyClass: everyClass(p),
            serviceIds: p.classAccessItems.flatMap((i) =>
                p.classAccess === "CHOSEN" && i.serviceId ? [i.serviceId] : [],
            ),
            items: p.classAccessItems,
            classAccess: p.classAccess,
        }));
    }

    private async rows(
        batches: BatchWith[],
        plans: PlanTickFull[],
        now: Date,
    ): Promise<BatchRow[]> {
        const out: BatchRow[] = [];
        for (const b of batches) {
            const singles = await this.singleBookings(b, now, 7);
            const count = (s: string) =>
                b.enrollments.filter((e) => e.status === s).length;
            out.push({
                id: b.id,
                name: b.name,
                description: b.description,
                serviceId: b.serviceId,
                serviceName: b.service.name,
                durationMinutes: b.service.durationMinutes,
                capacity: b.service.capacity,
                days: sortedDays(daysOf(b)),
                startMinute: b.startMinute,
                staffId: b.staffId,
                staffName: b.staff?.name ?? null,
                places: b.places,
                joined: count("ACTIVE"),
                pending: count("PENDING"),
                waiting: count("WAITING"),
                singlesThisWeek: singles.length,
                openForSingles: b.openForSingles,
                status: b.status === "STOPPED" ? "STOPPED" : "ACTIVE",
                own: {
                    placesLeft: b.placesLeft,
                    pickDays: b.pickDays,
                    approval: b.approval,
                    freedPlace: b.freedPlace,
                },
                plans: plans
                    .filter(
                        (p) =>
                            p.everyClass ||
                            includesClass(
                                {
                                    classAccess: p.classAccess,
                                    classesPerMonth: p.classesPerMonth,
                                    classAccessItems: p.items,
                                },
                                b.serviceId,
                                b.id,
                            ) === true,
                    )
                    .map((p) => ({ id: p.id, name: p.name })),
            });
        }
        return out.sort((a, b) => a.startMinute - b.startMinute);
    }

    /** Single classes at the batch's times over the next `days` days. */
    private async singleBookings(
        b: {
            serviceId: string;
            startMinute: number;
            service: { timezone: string };
            rules: { dayOfWeek: number }[];
        },
        now: Date,
        days: number,
        own: OwnDiary | null = null,
    ) {
        const zone = b.service.timezone;
        const on = new Set(b.rules.map((r) => r.dayOfWeek));
        const rows = await prisma.booking.findMany({
            where: {
                serviceId: b.serviceId,
                status: { not: "CANCELLED" },
                batchEnrollmentId: null,
                startAt: {
                    gte: now,
                    lt: new Date(now.getTime() + days * 86_400_000),
                },
                ...ownBookingsWhere(own),
            },
            orderBy: { startAt: "asc" },
            select: {
                id: true,
                startAt: true,
                paidWith: true,
                contactId: true,
                bookerName: true,
                bookerEmail: true,
                contact: {
                    select: { firstName: true, lastName: true, email: true },
                },
            },
        });
        return rows.filter((r) => {
            const l = DateTime.fromJSDate(r.startAt, { zone });
            return on.has(dayOf(l)) && l.hour * 60 + l.minute === b.startMinute;
        });
    }

    /** Places taken by single classes at its time, the last 8 weeks. */
    private async weeks(
        b: BatchWith,
        now: Date,
    ): Promise<{ week: string; average: number }[]> {
        const zone = b.service.timezone;
        const first = DateTime.fromJSDate(now, { zone })
            .startOf("week")
            .minus({ weeks: 8 });
        const on = new Set(b.rules.map((r) => r.dayOfWeek));
        const rows = await prisma.booking.findMany({
            where: {
                serviceId: b.serviceId,
                status: { not: "CANCELLED" },
                startAt: { gte: first.toJSDate(), lt: now },
            },
            select: { startAt: true },
        });
        return Array.from({ length: 8 }, (_, i) => {
            const from = first.plus({ weeks: i });
            const to = from.plus({ weeks: 1 });
            const n = rows.filter((r) => {
                const l = DateTime.fromJSDate(r.startAt, { zone });
                return (
                    l >= from &&
                    l < to &&
                    on.has(dayOf(l)) &&
                    l.hour * 60 + l.minute === b.startMinute
                );
            }).length;
            return {
                week: from.toISODate() ?? "",
                average: on.size > 0 ? Math.round((n / on.size) * 10) / 10 : 0,
            };
        });
    }
}

export interface PlanAccessView {
    access: ClassAccess | null;
    classesPerMonth: number | null;
    serviceIds: string[];
    batchIds: string[];
    classes: { id: string; name: string }[];
    batches: { id: string; name: string }[];
    canEdit: boolean;
}

type PlanTickFull = BatchPlanTick & {
    classAccess: string | null;
    items: { serviceId: string | null; batchId: string | null }[];
};

/** The days a batch runs, or ran when it was stopped. */
function daysOf(b: {
    status: string;
    stoppedDays: number[];
    rules: { dayOfWeek: number }[];
}): number[] {
    return b.status === "STOPPED" && b.stoppedDays.length > 0
        ? b.stoppedDays
        : b.rules.map((r) => r.dayOfWeek);
}

/**
 * A day the batch no longer runs leaves its members' days, for good: put
 * back later, it is a new day, and theirs only if they say so.
 */
async function dropDaysInTx(
    tx: Tx,
    batchId: string,
    days: number[],
): Promise<void> {
    const places = await tx.batchEnrollment.findMany({
        where: { batchId, status: { not: "ENDED" } },
        select: { id: true, days: true },
    });
    for (const e of places) {
        const left = e.days.filter((d) => days.includes(d));
        if (left.length === e.days.length) continue;
        await tx.batchEnrollment.update({
            where: { id: e.id },
            data: { days: left },
        });
    }
}

/** A plan that includes every class, whatever the batch. */
function everyClass(p: {
    classAccess: string | null;
    classesPerMonth: number | null;
}): boolean {
    return (
        p.classAccess === "ALL" ||
        (p.classAccess === null && (p.classesPerMonth ?? 0) > 0)
    );
}

function sortedDays(days: number[]): number[] {
    // Monday first, as the boards draw the week.
    return [...new Set(days)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
}

function checkedName(name: string | undefined): string {
    const n = (name ?? "").trim();
    if (!n || n.length > 80) {
        throw new BadRequestException({
            message: "Give the batch a name, up to 80 characters.",
            field: "name",
        });
    }
    return n;
}

function checkedDescription(value: string | null | undefined): string | null {
    const said = batchDescription(value);
    if (said === undefined) {
        throw new BadRequestException({
            message: `Keep the description to ${BATCH_DESCRIPTION_MAX} characters.`,
            field: "description",
        });
    }
    return said;
}

function checkedDays(days: number[]): number[] {
    const set = [...new Set(days)];
    if (
        set.length === 0 ||
        set.some((d) => !Number.isInteger(d) || d < 0 || d > 6)
    ) {
        throw new BadRequestException({
            message: "Pick at least one day.",
            field: "days",
        });
    }
    return sortedDays(set);
}

function checkedMinute(m: number | undefined, length: number): number {
    if (m === undefined || !Number.isInteger(m) || m < 0 || m + length > 1440) {
        throw new BadRequestException({
            message: "Choose a time that ends before midnight.",
            field: "startMinute",
        });
    }
    return m;
}

function checkedPlaces(p: number | undefined, capacity: number): number {
    if (p === undefined || !Number.isInteger(p) || p < 1 || p > capacity) {
        throw new BadRequestException({
            message: `Places are 1 to ${capacity}, the class's size.`,
            field: "places",
        });
    }
    return p;
}

function ownOf(input: BatchInput): Partial<{
    placesLeft: string | null;
    pickDays: boolean | null;
    approval: boolean | null;
    freedPlace: string | null;
}> {
    const out: ReturnType<typeof ownOf> = {};
    if (input.placesLeft !== undefined) {
        if (
            input.placesLeft !== null &&
            !(PLACES_LEFT as readonly string[]).includes(input.placesLeft)
        ) {
            throw new BadRequestException({
                message: "That isn't one of the choices.",
                field: "placesLeft",
            });
        }
        out.placesLeft = input.placesLeft;
    }
    if (input.pickDays !== undefined) out.pickDays = input.pickDays;
    if (input.approval !== undefined) out.approval = input.approval;
    if (input.freedPlace !== undefined) {
        if (
            input.freedPlace !== null &&
            !(FREED_PLACE as readonly string[]).includes(input.freedPlace)
        ) {
            throw new BadRequestException({
                message: "That isn't one of the choices.",
                field: "freedPlace",
            });
        }
        out.freedPlace = input.freedPlace;
    }
    return out;
}

/**
 * A class that runs at one time on three days or more, not yet a batch:
 * the list's one message offering to make it one.
 */
export function suggestionOf(
    rules: { serviceId: string; dayOfWeek: number; startMinute: number }[],
    batches: { serviceId: string; startMinute: number }[],
    classes: { id: string; name: string }[],
): BatchesView["suggestion"] {
    const groups = new Map<string, Set<number>>();
    for (const r of rules) {
        const key = `${r.serviceId}|${r.startMinute}`;
        groups.set(key, (groups.get(key) ?? new Set()).add(r.dayOfWeek));
    }
    let best: BatchesView["suggestion"] = null;
    for (const [key, days] of groups) {
        const [serviceId, minute] = key.split("|");
        const startMinute = Number(minute);
        const cls = classes.find((c) => c.id === serviceId);
        if (!cls || days.size < 3) continue;
        if (
            batches.some(
                (b) =>
                    b.serviceId === serviceId && b.startMinute === startMinute,
            )
        ) {
            continue;
        }
        if (!best || days.size > best.days.length) {
            best = {
                serviceId,
                serviceName: cls.name,
                startMinute,
                days: sortedDays([...days]),
            };
        }
    }
    return best;
}

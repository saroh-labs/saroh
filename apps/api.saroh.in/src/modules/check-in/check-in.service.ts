import {
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";
import { DateTime } from "luxon";

import type { OrganizationContext } from "../../common/types/organization-context";
import { timeWords } from "../../common/words-format";
import {
    CANT_USE_PACKS,
    requireBookingPower,
} from "../bookings/booking-access";
import type { CreditService, PublicCredit } from "../bookings/booking-credit";
import { offeredCredit } from "../bookings/booking-credit";
import { BookingEventType } from "../bookings/booking-event-type";
import {
    lockVisitOrderInTx,
    notConfirmedRefusal,
    syncVisitInTx,
    writeOutcomeInTx,
} from "../bookings/booking-outcome";
import { BookingsService, outcomeTooEarly } from "../bookings/bookings.service";
import { assertOwnBooking, ownDiaryOf } from "../bookings/own-diary";
import { isFreeService } from "../bookings/service-fields";
import { businessTimezone } from "../bookings/staff-availability";
import { allows } from "../organizations/organization-policy";
import { businessWebOrigin } from "../organizations/web-address.service";
import type { CheckInLook } from "./check-in-look";
import { parseLook } from "./check-in-look";
import type { CheckInRules, CheckInSettingsValue } from "./check-in-settings";
import {
    applyChange,
    ensureSettings,
    loadRules,
    newPosterKey,
    RECOMMENDED,
    settingsOf,
    tabletKeyOf,
} from "./check-in-settings";
import type { CheckInToday, VisitsOfContact } from "./check-in-views";
import { contactVisits, todayOf } from "./check-in-views";
import { CLASS_PAY_SELECT, classIsPaid } from "./class-paid";
import { handMarkRefusal } from "./hand-mark";
import type { Standing } from "./standing";
import { notCovered, standingsOf } from "./standing";

export interface CheckInSettingsView extends CheckInRules {
    look: CheckInLook;
    posterKey: string;
    tabletKey: string;
    /** Owner or Admin: may change these. */
    canEdit: boolean;
    /** Where the poster's code points, for everyone who may print it. */
    site: { origin: string; live: boolean };
}

export interface HandCheckInInput {
    contactId: string;
    bookingId?: string;
    /** `uses`: what the sheet said pays, its id or "none". */
    join?: { serviceId: string; startAt: string; uses?: string };
}

/** What the desk can do for one person now ("Check someone in"). */
export interface PersonOptions {
    contactId: string;
    name: string;
    standing: Standing;
    /** Their bookings today not yet marked Came. */
    booked: { bookingId: string; name: string; startAt: string }[];
    /** Classes later today with a place, to join at the door. */
    classes: {
        serviceId: string;
        name: string;
        startAt: string;
        placesLeft: number;
        free: boolean;
        /** What joining this class would really use; null: nothing. */
        credit: PublicCredit | null;
        /** Why this role can't join them on it, said before the press. */
        refusal: string | null;
    }[];
    /** Whether joining uses a class credit (the business's rule). */
    joinUsesCredit: boolean;
    alreadyInAt: string | null;
}

type Tx = Prisma.TransactionClient;

/** Said to a Calendar only person: a gym visit is on nobody's diary. */
const GYM_VISIT_REFUSAL =
    "Your role marks only your own bookings, not gym visits.";

const SETTINGS_REFUSAL =
    "Only the owner or an admin can change check-in settings.";

/**
 * The desk's side of check-in (DEC-313): the settings, Today, marking people
 * present by hand and a person's visits. Who may mark follows the
 * business's "Who can mark people present", checked here on every write.
 */
@Injectable()
export class CheckInService {
    constructor(private readonly bookings: BookingsService) {}

    async settings(ctx: OrganizationContext): Promise<CheckInSettingsView> {
        requireBookingPower(ctx, "booking:read");
        return this.view(ctx, await ensureSettings(prisma, ctx.organizationId));
    }

    async updateSettings(
        ctx: OrganizationContext,
        change: Partial<CheckInRules> & { look?: unknown },
    ): Promise<CheckInSettingsView> {
        requireBookingPower(ctx, "service:write", SETTINGS_REFUSAL);
        const current = await ensureSettings(prisma, ctx.organizationId);
        const { look, ...rules } = change;
        const next = applyChange(current, rules);
        const nextLook = look === undefined ? undefined : parseLook(look);
        const row = await prisma.checkInSettings.update({
            where: { organizationId: ctx.organizationId },
            data: {
                ...next,
                ...(nextLook
                    ? { look: nextLook as unknown as Prisma.InputJsonValue }
                    : {}),
            },
        });
        return this.view(ctx, {
            ...next,
            posterKey: row.posterKey,
            look: nextLook ?? current.look,
        });
    }

    /**
     * "Print a new poster": a new key, so every poster printed before it
     * shows the old-poster page, and the tablet's link changes with it.
     * There is no undo: the old key is gone.
     */
    async newPoster(ctx: OrganizationContext): Promise<CheckInSettingsView> {
        requireBookingPower(ctx, "service:write", SETTINGS_REFUSAL);
        await ensureSettings(prisma, ctx.organizationId);
        const row = await prisma.checkInSettings.update({
            where: { organizationId: ctx.organizationId },
            data: { posterKey: newPosterKey() },
        });
        return this.view(ctx, settingsOf(row));
    }

    private async view(
        ctx: OrganizationContext,
        s: CheckInSettingsValue,
    ): Promise<CheckInSettingsView> {
        const { origin, live } = await businessWebOrigin(ctx.organizationId);
        return {
            ...s,
            tabletKey: tabletKeyOf(ctx.organizationId, s.posterKey),
            canEdit: allows(ctx, "service:write"),
            site: { origin, live },
        };
    }

    async today(
        ctx: OrganizationContext,
        now: Date = new Date(),
    ): Promise<CheckInToday> {
        requireBookingPower(ctx, "booking:read");
        const rules =
            (await loadRules(prisma, ctx.organizationId)) ?? RECOMMENDED;
        const zone = await businessTimezone(prisma, ctx.organizationId);
        const today = await todayOf(
            prisma,
            ctx.organizationId,
            zone,
            now,
            // Calendar only sees its own bookings (DEC-111).
            await ownDiaryOf(prisma, ctx),
            allows(ctx, "contact:read"),
        );
        return {
            ...today,
            can: {
                mark: this.mayMark(ctx, rules, "ATTENDED", true) === null,
                byHand:
                    rules.byHand &&
                    this.mayMark(ctx, rules, "ATTENDED", true) === null,
                takePayment:
                    allows(ctx, "booking:write") &&
                    allows(ctx, "invoice:write"),
            },
        };
    }

    /** The refusal for this mark, or null when it may be made. */
    private mayMark(
        ctx: OrganizationContext,
        rules: Pick<CheckInRules, "whoMarks">,
        outcome: "ATTENDED" | "NO_SHOW" | null,
        isToday: boolean,
    ): string | null {
        if (!allows(ctx, "booking:write")) {
            return "Your role can't mark people present.";
        }
        const admin = allows(ctx, "service:write");
        const refusal = handMarkRefusal(ctx, rules, outcome);
        if (refusal) return refusal;
        if (!isToday && !admin) {
            return "Only the owner or an admin can change other days.";
        }
        return null;
    }

    private async assertMayMark(
        ctx: OrganizationContext,
        outcome: "ATTENDED" | "NO_SHOW" | null,
        at: Date,
        now: Date,
    ): Promise<void> {
        const rules =
            (await loadRules(prisma, ctx.organizationId)) ?? RECOMMENDED;
        const zone = await businessTimezone(prisma, ctx.organizationId);
        const isToday =
            DateTime.fromJSDate(at, { zone }).toISODate() ===
            DateTime.fromJSDate(now, { zone }).toISODate();
        const refusal = this.mayMark(ctx, rules, outcome, isToday);
        if (refusal) throw new ForbiddenException(refusal);
    }

    /** Came, Didn't come, or back to not marked, on Today (the board's rows). */
    async mark(
        ctx: OrganizationContext,
        bookingId: string,
        outcome: "ATTENDED" | "NO_SHOW" | null,
        now: Date = new Date(),
    ): Promise<{ bookingId: string; outcome: string | null }> {
        const booking = await prisma.booking.findFirst({
            where: { id: bookingId, organizationId: ctx.organizationId },
            select: {
                id: true,
                startAt: true,
                orderId: true,
                contactId: true,
                status: true,
                outcome: true,
                staffId: true,
                serviceId: true,
            },
        });
        if (!booking) throw new NotFoundException("Booking not found");
        await assertOwnBooking(prisma, ctx, booking, "write");
        await this.assertMayMark(ctx, outcome, booking.startAt, now);
        if (booking.status === "CANCELLED") {
            throw new ConflictException(
                "This booking was cancelled, which is already how it went.",
            );
        }
        const waiting = outcome ? notConfirmedRefusal(booking.status) : null;
        if (waiting) throw new ConflictException(waiting);
        if (outcome === "NO_SHOW") {
            const early = outcomeTooEarly(outcome, booking.startAt, now);
            if (early) throw new ConflictException(early);
        }
        if (booking.outcome === outcome) {
            return { bookingId, outcome };
        }
        await prisma.$transaction(async (tx) => {
            await lockVisitOrderInTx(tx, booking.orderId);
            if (outcome) {
                await writeOutcomeInTx(tx, ctx, booking, outcome);
            } else {
                await tx.booking.update({
                    where: { id: booking.id },
                    data: { outcome: null },
                    select: { id: true },
                });
                await syncVisitInTx(tx, ctx, booking, null, { how: "STAFF" });
            }
        });
        return { bookingId, outcome };
    }

    /**
     * "Check someone in" by hand: their booked class, a class they join at
     * the door (a booking, so it uses a credit as any booking does, unless
     * the business says never), or a gym visit.
     */
    async checkInByHand(
        ctx: OrganizationContext,
        input: HandCheckInInput,
        now: Date = new Date(),
    ): Promise<{ visitId: string | null; bookingId: string | null }> {
        const rules =
            (await loadRules(prisma, ctx.organizationId)) ?? RECOMMENDED;
        if (!rules.byHand) {
            throw new ForbiddenException(
                "Staff check-in by hand is off in Check-in settings.",
            );
        }
        // The class's own day, as Today's mark asks (a gym visit is now).
        // A join is asked before anything is booked.
        await this.assertMayMark(
            ctx,
            "ATTENDED",
            input.join ? new Date(input.join.startAt) : now,
            now,
        );
        if (!input.bookingId && !input.join) await this.assertGymVisits(ctx);
        const contact = await prisma.contact.findFirst({
            where: { id: input.contactId, organizationId: ctx.organizationId },
            select: { id: true },
        });
        if (!contact) throw new NotFoundException("Customer not found");

        let bookingId = input.bookingId ?? null;
        if (input.join) {
            bookingId = await this.joinClass(
                ctx,
                rules,
                contact.id,
                input.join,
            );
        }
        if (bookingId) {
            const booking = await prisma.booking.findFirst({
                where: {
                    id: bookingId,
                    organizationId: ctx.organizationId,
                    contactId: contact.id,
                },
                select: {
                    ...CLASS_PAY_SELECT,
                    id: true,
                    contactId: true,
                    staffId: true,
                    serviceId: true,
                },
            });
            if (!booking || booking.status === "CANCELLED") {
                throw new NotFoundException("Booking not found");
            }
            await assertOwnBooking(prisma, ctx, booking, "write");
            await this.assertMayMark(ctx, "ATTENDED", booking.startAt, now);
            const waiting = notConfirmedRefusal(booking.status);
            if (waiting) throw new ConflictException(waiting);
            const flag = classIsPaid(booking, now)
                ? null
                : await this.flagFor(ctx.organizationId, contact.id, now);
            const visit = await prisma.$transaction(async (tx) => {
                await lockVisitOrderInTx(tx, booking.orderId);
                await writeOutcomeInTx(tx, ctx, booking, "ATTENDED", {
                    how: "STAFF",
                    flag,
                    // What Undo reads: this check-in made the booking.
                    ...(input.join ? { data: { joined: true } } : {}),
                });
                return tx.visit.findUnique({
                    where: { bookingId: booking.id },
                    select: { id: true },
                });
            });
            return { visitId: visit?.id ?? null, bookingId: booking.id };
        }
        const [flag, zone] = await Promise.all([
            this.flagFor(ctx.organizationId, contact.id, now),
            businessTimezone(prisma, ctx.organizationId),
        ]);
        const visit = await prisma.$transaction(async (tx) => {
            // One gym visit a day, under the scan's own lock: two staff
            // pressing at once, or a scan meanwhile, save one.
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`visit:${contact.id}`}))`;
            const day = DateTime.fromJSDate(now, { zone });
            const already = await tx.visit.findFirst({
                where: {
                    organizationId: ctx.organizationId,
                    contactId: contact.id,
                    bookingId: null,
                    at: {
                        gte: day.startOf("day").toJSDate(),
                        lte: day.endOf("day").toJSDate(),
                    },
                },
                select: { at: true },
            });
            if (already) {
                throw new ConflictException(
                    `Already checked in today at ${timeWords(already.at, zone)}.`,
                );
            }
            return tx.visit.create({
                data: {
                    organizationId: ctx.organizationId,
                    contactId: contact.id,
                    at: now,
                    how: "STAFF",
                    markedByUserId: ctx.userId,
                    flag,
                },
                select: { id: true },
            });
        });
        return { visitId: visit.id, bookingId: null };
    }

    /**
     * Book the class they join at the door, paid the way the sheet said.
     * Everything that could refuse the mark after it is asked first, so a
     * booking is never made for a check-in that then fails.
     */
    private async joinClass(
        ctx: OrganizationContext,
        rules: CheckInRules,
        contactId: string,
        join: NonNullable<HandCheckInInput["join"]>,
    ): Promise<string> {
        const service = await prisma.service.findFirst({
            where: { id: join.serviceId, organizationId: ctx.organizationId },
            select: JOIN_SERVICE_SELECT,
        });
        if (!service) throw new NotFoundException("Service not found");
        await assertOwnBooking(
            prisma,
            ctx,
            { staffId: null, serviceId: service.id },
            "write",
        );
        const credit = await joinCredit(
            ctx.organizationId,
            rules,
            contactId,
            service,
            new Date(join.startAt),
        );
        if (join.uses && join.uses !== (credit?.id ?? "none")) {
            throw new ConflictException(
                "What pays for this class has changed. Look again, then check them in.",
            );
        }
        const made = await this.bookings.bookByHand(
            ctx,
            service.id,
            {
                startAt: join.startAt,
                contactId,
                ...(credit?.kind === "MEMBERSHIP"
                    ? { paidWith: "MEMBERSHIP", subscriptionId: credit.id }
                    : credit
                      ? { packPurchaseId: credit.id }
                      : {}),
            },
            { atCheckIn: true },
        );
        return made.id;
    }

    /**
     * Undo a class joined at the desk: the booking that check-in made is
     * cancelled and its class credit goes back. A booking made any other
     * way is refused, so an Undo never cancels someone's own place.
     */
    async undoJoin(
        ctx: OrganizationContext,
        bookingId: string,
        now: Date = new Date(),
    ): Promise<{ bookingId: string }> {
        const joined = await prisma.bookingEvent.findFirst({
            where: {
                bookingId,
                organizationId: ctx.organizationId,
                type: BookingEventType.Attended,
                data: { path: ["joined"], equals: true },
            },
            select: { id: true },
        });
        if (!joined) {
            throw new ConflictException(
                "This booking wasn't made at check-in. Cancel it from Bookings instead.",
            );
        }
        const booking = await prisma.booking.findFirst({
            where: { id: bookingId, organizationId: ctx.organizationId },
            select: { status: true },
        });
        // Pressed twice: already undone.
        if (booking?.status === "CANCELLED") return { bookingId };
        await this.mark(ctx, bookingId, null, now);
        await this.bookings.cancelBooking(ctx, bookingId, now, {
            returnCredit: true,
        });
        return { bookingId };
    }

    /** A gym visit has no diary, so Calendar only neither adds nor removes one. */
    private async assertGymVisits(ctx: OrganizationContext): Promise<void> {
        if (await ownDiaryOf(prisma, ctx)) {
            throw new ForbiddenException(GYM_VISIT_REFUSAL);
        }
    }

    private async flagFor(
        organizationId: string,
        contactId: string,
        now: Date,
    ): Promise<string | null> {
        const s = await standingsOf(prisma, organizationId, [contactId], now);
        return notCovered(s.get(contactId)) ? "ENDED_MEMBERSHIP" : null;
    }

    /** Undo a gym visit (a class's visit is undone by marking it back). */
    async removeVisit(
        ctx: OrganizationContext,
        visitId: string,
        now: Date = new Date(),
    ): Promise<void> {
        const visit = await prisma.visit.findFirst({
            where: { id: visitId, organizationId: ctx.organizationId },
            select: { id: true, at: true, bookingId: true },
        });
        if (!visit) throw new NotFoundException("Visit not found");
        if (visit.bookingId) {
            await this.mark(ctx, visit.bookingId, null, now);
            return;
        }
        await this.assertGymVisits(ctx);
        await this.assertMayMark(ctx, null, visit.at, now);
        await prisma.visit.delete({ where: { id: visit.id } });
    }

    async personOptions(
        ctx: OrganizationContext,
        contactId: string,
        now: Date = new Date(),
    ): Promise<PersonOptions> {
        requireBookingPower(ctx, "booking:read");
        requireBookingPower(ctx, "contact:read");
        const contact = await prisma.contact.findFirst({
            where: { id: contactId, organizationId: ctx.organizationId },
            select: { id: true, firstName: true, lastName: true, email: true },
        });
        if (!contact) throw new NotFoundException("Customer not found");
        const rules =
            (await loadRules(prisma, ctx.organizationId)) ?? RECOMMENDED;
        const zone = await businessTimezone(prisma, ctx.organizationId);
        const end = DateTime.fromJSDate(now, { zone }).endOf("day").toJSDate();
        const start = DateTime.fromJSDate(now, { zone })
            .startOf("day")
            .toJSDate();
        const [standings, booked, visit, later] = await Promise.all([
            standingsOf(prisma, ctx.organizationId, [contactId], now),
            prisma.booking.findMany({
                where: {
                    organizationId: ctx.organizationId,
                    contactId,
                    // An unpaid or unanswered one can't be marked yet.
                    status: "CONFIRMED",
                    // Null is not "not ATTENDED" to SQL: named, or an
                    // unmarked booking is never listed.
                    OR: [{ outcome: null }, { outcome: "NO_SHOW" }],
                    startAt: { gte: start, lte: end },
                },
                orderBy: { startAt: "asc" },
                select: {
                    id: true,
                    startAt: true,
                    service: { select: { name: true } },
                },
            }),
            prisma.visit.findFirst({
                where: {
                    organizationId: ctx.organizationId,
                    contactId,
                    at: { gte: start },
                },
                select: { at: true },
            }),
            classesLater(prisma, ctx.organizationId, now, end),
        ]);
        const classes = await Promise.all(
            later
                .filter(
                    (c) =>
                        !booked.some(
                            (b) => b.startAt.toISOString() === c.startAt,
                        ),
                )
                .map(async ({ service, ...c }) => {
                    const credit = await joinCredit(
                        ctx.organizationId,
                        rules,
                        contactId,
                        service,
                        new Date(c.startAt),
                    );
                    return {
                        ...c,
                        free: isFreeService(service),
                        credit,
                        refusal:
                            credit?.kind === "PACK" && !allows(ctx, "pack:sell")
                                ? CANT_USE_PACKS
                                : null,
                    };
                }),
        );
        const name =
            [contact.firstName, contact.lastName].filter(Boolean).join(" ") ||
            contact.email;
        return {
            contactId,
            name,
            standing: standings.get(contactId) ?? { kind: "NONE" },
            booked: booked.map((b) => ({
                bookingId: b.id,
                name: b.service.name,
                startAt: b.startAt.toISOString(),
            })),
            classes,
            joinUsesCredit: rules.credits === "JOIN",
            alreadyInAt: visit?.at.toISOString() ?? null,
        };
    }

    async visitsOf(
        ctx: OrganizationContext,
        contactId: string,
        all: boolean,
        now: Date = new Date(),
    ): Promise<VisitsOfContact> {
        requireBookingPower(ctx, "booking:read");
        requireBookingPower(ctx, "contact:read");
        const contact = await prisma.contact.findFirst({
            where: { id: contactId, organizationId: ctx.organizationId },
            select: { id: true },
        });
        if (!contact) throw new NotFoundException("Customer not found");
        const zone = await businessTimezone(prisma, ctx.organizationId);
        return contactVisits(
            prisma,
            ctx.organizationId,
            contactId,
            zone,
            now,
            all,
        );
    }
}

const JOIN_SERVICE_SELECT = {
    id: true,
    capacity: true,
    timezone: true,
    visits: true,
    priceCents: true,
} satisfies Prisma.ServiceSelect;

/**
 * What joining a class at the desk uses: the credit the member's own booking
 * would be offered, unless the business says a check-in never uses one.
 */
async function joinCredit(
    organizationId: string,
    rules: Pick<CheckInRules, "credits">,
    contactId: string,
    service: CreditService & { priceCents: number | null },
    startAt: Date,
): Promise<PublicCredit | null> {
    if (rules.credits !== "JOIN" || isFreeService(service)) return null;
    return offeredCredit(prisma, {
        organizationId,
        contactId,
        service,
        startAt,
    });
}

interface ClassLater {
    serviceId: string;
    name: string;
    startAt: string;
    placesLeft: number;
    service: CreditService & { priceCents: number | null };
}

/**
 * shortcut: only starts that already have a booking are found (a class's
 * empty slots come from its rules); read the timetable when the desk needs
 * empty classes too.
 * Classes still to start today that have a place: one row per start, its
 * places counted from the live bookings on it.
 */
async function classesLater(
    db: Tx | typeof prisma,
    organizationId: string,
    now: Date,
    end: Date,
): Promise<ClassLater[]> {
    const rows = await db.booking.findMany({
        where: {
            organizationId,
            status: { not: "CANCELLED" },
            startAt: { gte: now, lte: end },
            service: { capacity: { gt: 1 } },
        },
        select: {
            serviceId: true,
            startAt: true,
            service: { select: { ...JOIN_SERVICE_SELECT, name: true } },
        },
    });
    const byStart = new Map<string, ClassLater>();
    for (const r of rows) {
        const key = `${r.serviceId}|${r.startAt.toISOString()}`;
        const c = byStart.get(key) ?? {
            serviceId: r.serviceId,
            name: r.service.name,
            startAt: r.startAt.toISOString(),
            placesLeft: r.service.capacity,
            service: r.service,
        };
        c.placesLeft -= 1;
        byStart.set(key, c);
    }
    return [...byStart.values()]
        .filter((c) => c.placesLeft > 0)
        .sort((a, b) => a.startAt.localeCompare(b.startAt));
}

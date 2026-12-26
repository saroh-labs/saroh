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
import { requireBookingPower } from "../bookings/booking-access";
import {
    lockVisitOrderInTx,
    notConfirmedRefusal,
    syncVisitInTx,
    writeOutcomeInTx,
} from "../bookings/booking-outcome";
import { BookingsService, outcomeTooEarly } from "../bookings/bookings.service";
import { assertOwnBooking, ownDiaryOf } from "../bookings/own-diary";
import { businessTimezone } from "../bookings/staff-availability";
import { allows } from "../organizations/organization-policy";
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
import { handMarkRefusal } from "./hand-mark";
import type { Standing } from "./standing";
import { standingsOf } from "./standing";

export interface CheckInSettingsView extends CheckInRules {
    look: CheckInLook;
    posterKey: string;
    tabletKey: string;
    /** Owner or Admin: may change these. */
    canEdit: boolean;
}

export interface HandCheckInInput {
    contactId: string;
    bookingId?: string;
    join?: { serviceId: string; startAt: string };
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

    private view(
        ctx: OrganizationContext,
        s: CheckInSettingsValue,
    ): CheckInSettingsView {
        return {
            ...s,
            tabletKey: tabletKeyOf(ctx.organizationId, s.posterKey),
            canEdit: allows(ctx, "service:write"),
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
            return "Only the owner or an admin can change past days.";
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
        await this.assertMayMark(ctx, "ATTENDED", now, now);
        if (!input.bookingId && !input.join) await this.assertGymVisits(ctx);
        const contact = await prisma.contact.findFirst({
            where: { id: input.contactId, organizationId: ctx.organizationId },
            select: { id: true },
        });
        if (!contact) throw new NotFoundException("Customer not found");

        let bookingId = input.bookingId ?? null;
        if (input.join) {
            const made = await this.bookings.bookByHand(
                ctx,
                input.join.serviceId,
                {
                    startAt: input.join.startAt,
                    contactId: contact.id,
                    useClassPack: rules.credits === "JOIN" ? true : undefined,
                },
            );
            bookingId = made.id;
        }
        if (bookingId) {
            const booking = await prisma.booking.findFirst({
                where: {
                    id: bookingId,
                    organizationId: ctx.organizationId,
                    contactId: contact.id,
                },
                select: {
                    id: true,
                    startAt: true,
                    orderId: true,
                    contactId: true,
                    status: true,
                    staffId: true,
                    serviceId: true,
                },
            });
            if (!booking || booking.status === "CANCELLED") {
                throw new NotFoundException("Booking not found");
            }
            await assertOwnBooking(prisma, ctx, booking, "write");
            const waiting = notConfirmedRefusal(booking.status);
            if (waiting) throw new ConflictException(waiting);
            const flag = await this.flagFor(
                ctx.organizationId,
                contact.id,
                now,
            );
            const visit = await prisma.$transaction(async (tx) => {
                await lockVisitOrderInTx(tx, booking.orderId);
                await writeOutcomeInTx(tx, ctx, booking, "ATTENDED", {
                    how: "STAFF",
                    flag,
                });
                return tx.visit.findUnique({
                    where: { bookingId: booking.id },
                    select: { id: true },
                });
            });
            return { visitId: visit?.id ?? null, bookingId: booking.id };
        }
        const visit = await prisma.visit.create({
            data: {
                organizationId: ctx.organizationId,
                contactId: contact.id,
                at: now,
                how: "STAFF",
                markedByUserId: ctx.userId,
                flag: await this.flagFor(ctx.organizationId, contact.id, now),
            },
            select: { id: true },
        });
        return { visitId: visit.id, bookingId: null };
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
        return s.get(contactId)?.kind === "ENDED" ? "ENDED_MEMBERSHIP" : null;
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
                    outcome: { not: "ATTENDED" },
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
            classes: later.filter(
                (c) =>
                    !booked.some((b) => b.startAt.toISOString() === c.startAt),
            ),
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
): Promise<PersonOptions["classes"]> {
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
            service: { select: { name: true, capacity: true } },
        },
    });
    const byStart = new Map<string, PersonOptions["classes"][number]>();
    for (const r of rows) {
        const key = `${r.serviceId}|${r.startAt.toISOString()}`;
        const c = byStart.get(key) ?? {
            serviceId: r.serviceId,
            name: r.service.name,
            startAt: r.startAt.toISOString(),
            placesLeft: r.service.capacity,
        };
        c.placesLeft -= 1;
        byStart.set(key, c);
    }
    return [...byStart.values()]
        .filter((c) => c.placesLeft > 0)
        .sort((a, b) => a.startAt.localeCompare(b.startAt));
}

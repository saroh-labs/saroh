import type { Prisma } from "@saroh/database";
import { DateTime } from "luxon";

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
import type { OwnDiary } from "../bookings/own-diary";
import { ownBookingsWhere } from "../bookings/own-diary";
import type { Standing } from "./standing";
import { standingsOf } from "./standing";

/*
 * The two reads check-in draws (DEC-313): Today at the desk
 * (FD-VG2-3-Today-Flow) and a person's visits (FD-VG2-4-Visits, B).
 */

type Db = Pick<
    Prisma.TransactionClient,
    "booking" | "visit" | "customerSubscription" | "packPurchase"
>;

export type VisitHowView = "QR" | "MEMBER_CODE" | "STAFF" | "KIOSK";

export interface TodayRow {
    bookingId: string | null;
    visitId: string | null;
    contactId: string | null;
    name: string;
    standing: Standing | null;
    state: "in" | "no" | "none";
    /** When they came in, or were marked. */
    at: string | null;
    how: VisitHowView | null;
    markedBy: string | null;
    flagged: boolean;
    /** Not paid for or answered yet: it can't be marked until it is. */
    waiting: boolean;
    /** The one payment word (DEC-272), as Calendar says it; no amount. */
    pay: PayWord | null;
}

export interface TodayClass {
    key: string;
    serviceId: string;
    name: string;
    startAt: string;
    endAt: string;
    staffName: string | null;
    rows: TodayRow[];
}

export interface CheckInToday {
    date: string;
    now: string;
    timezone: string;
    classes: TodayClass[];
    /** Gym visits and walk-ins: check-ins with no booking. */
    visits: TodayRow[];
    /** Who checked in today with an ended membership. */
    notices: {
        contactId: string;
        name: string;
        at: string;
        endedOn: string | null;
        plan: string | null;
    }[];
    can?: { mark: boolean; byHand: boolean; takePayment: boolean };
}

function nameOf(
    c: {
        firstName: string | null;
        lastName: string | null;
        email: string;
    } | null,
    booker: string | null,
    emails: boolean,
): string {
    if (c) {
        const n = [c.firstName, c.lastName].filter(Boolean).join(" ").trim();
        if (n) return n;
    }
    const typed = booker?.trim();
    if (typed) return typed;
    return (emails ? c?.email : null) ?? "Someone";
}

/** The first item, or undefined: a list's head that may be missing. */
function firstOf<T>(list: readonly T[]): T | undefined {
    return list.length > 0 ? list[0] : undefined;
}

const CONTACT = { select: { firstName: true, lastName: true, email: true } };

export async function todayOf(
    db: Db,
    organizationId: string,
    zone: string,
    now: Date,
    /** A Calendar only caller's diary: their own bookings and nothing else. */
    own: OwnDiary | null = null,
    /** Whether the caller reads customers' emails (`contact:read`). */
    emails = true,
): Promise<Omit<CheckInToday, "can">> {
    const local = DateTime.fromJSDate(now, { zone });
    const start = local.startOf("day").toJSDate();
    const end = local.endOf("day").toJSDate();
    const [bookings, walkIns] = await Promise.all([
        db.booking.findMany({
            where: {
                organizationId,
                status: { not: "CANCELLED" },
                startAt: { gte: start, lte: end },
                ...ownBookingsWhere(own),
            },
            orderBy: [{ startAt: "asc" }, { createdAt: "asc" }],
            select: {
                id: true,
                status: true,
                serviceId: true,
                startAt: true,
                endAt: true,
                outcome: true,
                bookerName: true,
                contactId: true,
                contact: CONTACT,
                service: { select: { name: true, priceCents: true } },
                staff: { select: { name: true } },
                paidWith: true,
                snapshot: true,
                orderId: true,
                courseEnrollmentId: true,
                subscriptionId: true,
                packRedemption: { select: { reversedAt: true } },
                invoices: {
                    where: BOOKING_PAPER,
                    select: {
                        ...BOOKING_PAPER_SELECT,
                        paymentIntents: BOOKING_PAPER_PAYMENTS,
                    },
                },
                visit: {
                    select: {
                        id: true,
                        at: true,
                        how: true,
                        flag: true,
                        markedBy: { select: { name: true } },
                    },
                },
                events: {
                    where: { type: { in: ["ATTENDED", "NO_SHOW"] } },
                    orderBy: { createdAt: "desc" },
                    take: 1,
                    select: {
                        createdAt: true,
                        actor: { select: { name: true } },
                    },
                },
            },
        }),
        db.visit.findMany({
            where: {
                organizationId,
                bookingId: null,
                at: { gte: start, lte: end },
                ...(own ? { id: { in: [] } } : {}),
            },
            orderBy: { at: "desc" },
            select: {
                id: true,
                at: true,
                how: true,
                flag: true,
                contactId: true,
                contact: CONTACT,
                markedBy: { select: { name: true } },
            },
        }),
    ]);
    const standings = await standingsOf(
        db,
        organizationId,
        [
            ...bookings.flatMap((b) => (b.contactId ? [b.contactId] : [])),
            ...walkIns.map((v) => v.contactId),
        ],
        now,
    );

    const classes = new Map<string, TodayClass>();
    for (const b of bookings) {
        const key = `${b.serviceId}|${b.startAt.toISOString()}`;
        const c = classes.get(key) ?? {
            key,
            serviceId: b.serviceId,
            name: b.service.name,
            startAt: b.startAt.toISOString(),
            endAt: b.endAt.toISOString(),
            staffName: b.staff?.name ?? null,
            rows: [],
        };
        const event = firstOf(b.events);
        const free = isFreeBooking(b.snapshot, b.service.priceCents);
        c.rows.push({
            bookingId: b.id,
            visitId: b.visit?.id ?? null,
            contactId: b.contactId,
            name: nameOf(b.contact, b.bookerName, emails),
            standing: b.contactId ? (standings.get(b.contactId) ?? null) : null,
            state:
                b.outcome === "ATTENDED"
                    ? "in"
                    : b.outcome === "NO_SHOW"
                      ? "no"
                      : "none",
            at: (b.visit?.at ?? event?.createdAt)?.toISOString() ?? null,
            how:
                (b.visit?.how as VisitHowView | undefined) ??
                (b.outcome ? "STAFF" : null),
            markedBy: b.visit
                ? (b.visit.markedBy?.name ?? null)
                : (event?.actor?.name ?? null),
            flagged: b.visit?.flag === "ENDED_MEMBERSHIP",
            waiting: b.status !== "CONFIRMED",
            // A hold is unpaid however it means to pay (`notConfirmedRefusal`).
            pay:
                b.status === "PENDING"
                    ? "AWAITING_PAYMENT"
                    : bookingPay(
                          {
                              ...b,
                              paidWith: shownPaidWith(howPaid(b), free),
                              free,
                              priceCents:
                                  bookingPrice(b.snapshot).priceCents ??
                                  b.service.priceCents,
                              paper: b.invoices,
                          },
                          now,
                      ).word,
        });
        classes.set(key, c);
    }

    const visits: TodayRow[] = walkIns.map((v) => ({
        bookingId: null,
        visitId: v.id,
        contactId: v.contactId,
        name: nameOf(v.contact, null, emails),
        standing: standings.get(v.contactId) ?? null,
        state: "in",
        at: v.at.toISOString(),
        how: v.how as VisitHowView,
        markedBy: v.markedBy?.name ?? null,
        flagged: v.flag === "ENDED_MEMBERSHIP",
        waiting: false,
        pay: null,
    }));

    const flagged = new Map<string, TodayRow>();
    for (const r of [
        ...[...classes.values()].flatMap((c) => c.rows),
        ...visits,
    ]) {
        if (r.flagged && r.contactId && !flagged.has(r.contactId)) {
            flagged.set(r.contactId, r);
        }
    }
    const notices = [...flagged.entries()].map(([contactId, r]) => ({
        contactId,
        name: r.name,
        at: r.at ?? now.toISOString(),
        endedOn: r.standing?.kind === "ENDED" ? r.standing.endedOn : null,
        plan: r.standing?.kind === "ENDED" ? r.standing.name : null,
    }));

    return {
        date: local.toISODate() ?? "",
        now: now.toISOString(),
        timezone: zone,
        classes: [...classes.values()],
        visits,
        notices,
    };
}

export interface VisitLine {
    key: string;
    at: string;
    kind: "class" | "visit";
    name: string | null;
    how: VisitHowView | null;
    by: string | null;
    state: "came" | "no" | "notmarked";
}

export interface VisitsOfContact {
    lastCameAt: string | null;
    last30: number;
    total: number;
    firstAt: string | null;
    classes: { came: number; no: number; notMarked: number };
    /** Visits a week, oldest first; the last is this week. */
    weeks: number[];
    lines: VisitLine[];
    more: boolean;
}

export const OVERVIEW_LINES = 6;
// shortcut: See all lists up to 500 lines; page it when a member passes that.
export const ALL_LINES = 500;

export async function contactVisits(
    db: Db,
    organizationId: string,
    contactId: string,
    zone: string,
    now: Date,
    all: boolean,
): Promise<VisitsOfContact> {
    const todayStart = DateTime.fromJSDate(now, { zone }).startOf("day");
    const weekStart = todayStart.startOf("week").minus({ weeks: 11 });
    const take = all ? ALL_LINES : OVERVIEW_LINES;
    const where = { organizationId, contactId };
    const [visits, missed, total, last30, first, came, no, notMarked, recent] =
        await Promise.all([
            db.visit.findMany({
                where,
                orderBy: { at: "desc" },
                take: take + 1,
                select: {
                    id: true,
                    at: true,
                    how: true,
                    markedBy: { select: { name: true } },
                    booking: {
                        select: {
                            startAt: true,
                            service: { select: { name: true } },
                        },
                    },
                },
            }),
            db.booking.findMany({
                where: {
                    ...where,
                    status: { not: "CANCELLED" },
                    startAt: { lt: todayStart.toJSDate() },
                    OR: [{ outcome: "NO_SHOW" }, { outcome: null }],
                },
                orderBy: { startAt: "desc" },
                take: take + 1,
                select: {
                    id: true,
                    startAt: true,
                    outcome: true,
                    service: { select: { name: true } },
                    events: {
                        where: { type: "NO_SHOW" },
                        orderBy: { createdAt: "desc" },
                        take: 1,
                        select: { actor: { select: { name: true } } },
                    },
                },
            }),
            db.visit.count({ where }),
            db.visit.count({
                where: {
                    ...where,
                    at: { gte: new Date(now.getTime() - 30 * 86_400_000) },
                },
            }),
            db.visit.findFirst({
                where,
                orderBy: { at: "asc" },
                select: { at: true },
            }),
            db.booking.count({
                where: {
                    ...where,
                    status: { not: "CANCELLED" },
                    outcome: "ATTENDED",
                },
            }),
            db.booking.count({
                where: {
                    ...where,
                    status: { not: "CANCELLED" },
                    outcome: "NO_SHOW",
                },
            }),
            db.booking.count({
                where: {
                    ...where,
                    status: { not: "CANCELLED" },
                    outcome: null,
                    startAt: { lt: todayStart.toJSDate() },
                },
            }),
            db.visit.findMany({
                where: { ...where, at: { gte: weekStart.toJSDate() } },
                select: { at: true },
            }),
        ]);

    const weeks = Array.from({ length: 12 }, () => 0);
    for (const v of recent) {
        const i = Math.floor(
            DateTime.fromJSDate(v.at, { zone })
                .startOf("week")
                .diff(weekStart, "weeks").weeks + 0.5,
        );
        if (i >= 0 && i < 12) weeks[i] += 1;
    }

    const lines: VisitLine[] = [
        ...visits.map((v) => ({
            key: `v:${v.id}`,
            at: v.at.toISOString(),
            kind: v.booking ? ("class" as const) : ("visit" as const),
            name: v.booking?.service.name ?? null,
            how: v.how as VisitHowView,
            by: v.markedBy?.name ?? null,
            state: "came" as const,
        })),
        ...missed.map((b) => ({
            key: `b:${b.id}`,
            at: b.startAt.toISOString(),
            kind: "class" as const,
            name: b.service.name,
            how: null,
            by: firstOf(b.events)?.actor?.name ?? null,
            state:
                b.outcome === "NO_SHOW"
                    ? ("no" as const)
                    : ("notmarked" as const),
        })),
    ].sort((a, b) => b.at.localeCompare(a.at));

    return {
        lastCameAt: visits[0]?.at.toISOString() ?? null,
        last30,
        total,
        firstAt: first?.at.toISOString() ?? null,
        classes: { came, no, notMarked },
        weeks,
        lines: lines.slice(0, take),
        more: lines.length > take,
    };
}

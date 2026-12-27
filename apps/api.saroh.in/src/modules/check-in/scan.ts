import type { Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";
import { DateTime } from "luxon";

import { writeOutcomeInTx } from "../bookings/booking-outcome";
import { businessTimezone } from "../bookings/staff-availability";
import type { CheckInLook } from "./check-in-look";
import { lookOf } from "./check-in-look";
import { queueCheckInNotices } from "./check-in-notices";
import type { CheckInSettingsValue } from "./check-in-settings";
import {
    ENDED,
    MARKS,
    MEMBER_EMAIL,
    OWNER_NOTICE,
    pick,
    RECOMMENDED,
    sameSecret,
    tabletCodeGood,
} from "./check-in-settings";
import { CLASS_PAY_SELECT, classIsPaid } from "./class-paid";
import type { Standing } from "./standing";
import { notCovered, standingsOf } from "./standing";

/*
 * A member's own scan of the desk poster (DEC-313, FD-VG2-2-Scan-Flow). The
 * page asks first (`preview`) and the member taps Check in (`checkIn`);
 * both decide the same way:
 *
 * 1. The poster's key (or the tablet's code) must be the business's own,
 *    with that way on; else "old" or "off".
 * 2. A class the member booked in the window (starts within `windowBefore`
 *    minutes, or started up to `windowAfter` ago) is marked Came: the
 *    earlier one when two fall in it, or the member's pick under "Ask".
 * 3. Otherwise a gym visit, once a day: a second scan says "Already in".
 * 4. Nobody who never had a membership or pack gets a visit: the page
 *    offers a free class. An ended or paused one is let in and flagged, or
 *    stopped when the business says so, unless the class is already paid
 *    for (`class-paid.ts`).
 */

export type ScanState =
    | "class"
    | "visit"
    | "ended"
    | "refused"
    | "notmember"
    | "already"
    | "ask"
    | "off"
    | "old";

export interface ScanClass {
    bookingId: string;
    name: string;
    startAt: string;
    staffName: string | null;
}

export interface ScanAnswer {
    state: ScanState;
    business: string;
    firstName: string | null;
    timezone: string;
    /** When the visit was saved (or the earlier one, for "already"). */
    at: string | null;
    /** The class marked, the one about to be, or the earlier visit's. */
    class: ScanClass | null;
    /** Under "Ask": what they could be here for. */
    choices: ScanClass[];
    standing: Standing | null;
    visitsThisMonth: number | null;
    /** What the business shows on the page after a scan. */
    page: CheckInLook["scanPage"];
}

export interface ScanInput {
    /** The poster's key, from `/in?k=`. */
    k?: string;
    /** The tablet's code, from `/in?t=`. */
    t?: string;
    /** Under "Ask": a booking id, or "visit" for a gym visit. */
    choice?: string;
}

type Tx = Prisma.TransactionClient;

/** Whether the poster or the tablet that sent them is good. */
export function wayOf(
    settings: Pick<CheckInSettingsValue, "poster" | "kiosk" | "posterKey"> & {
        organizationId: string;
    },
    input: ScanInput,
    now: number,
): "QR" | "KIOSK" | "off" | "old" {
    if (!settings.poster && !settings.kiosk) return "off";
    if (input.t) {
        if (!settings.kiosk) return "off";
        return tabletCodeGood(
            settings.organizationId,
            settings.posterKey,
            input.t,
            now,
        )
            ? "KIOSK"
            : "old";
    }
    if (!settings.poster) return "off";
    return input.k && sameSecret(input.k, settings.posterKey) ? "QR" : "old";
}

/** The bookings a scan could mark, earliest first (pure: `scan.spec.ts`). */
export function inWindow<T extends { startAt: Date }>(
    bookings: readonly T[],
    now: Date,
    rules: { windowBefore: number; windowAfter: number },
): T[] {
    const from = now.getTime() - rules.windowAfter * 60_000;
    const to = now.getTime() + rules.windowBefore * 60_000;
    return bookings
        .filter((b) => {
            const at = b.startAt.getTime();
            return at >= from && at <= to;
        })
        .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
}

interface Who {
    organizationId: string;
    contactId: string;
}

async function read(tx: Tx, who: Who, now: Date) {
    const [org, contact, settingsRow, zone] = await Promise.all([
        tx.organization.findUniqueOrThrow({
            where: { id: who.organizationId },
            select: { name: true },
        }),
        tx.contact.findFirst({
            where: { id: who.contactId, organizationId: who.organizationId },
            select: { firstName: true },
        }),
        tx.checkInSettings.findUnique({
            where: { organizationId: who.organizationId },
        }),
        businessTimezone(tx, who.organizationId),
    ]);
    const dayStart = DateTime.fromJSDate(now, { zone }).startOf("day");
    const monthStart = dayStart.startOf("month").toJSDate();
    const [bookings, today, standings, monthCount] = await Promise.all([
        tx.booking.findMany({
            where: {
                organizationId: who.organizationId,
                contactId: who.contactId,
                // Not an unpaid hold, nor a request nobody has answered.
                status: "CONFIRMED",
                startAt: {
                    gte: new Date(now.getTime() - 3 * 3_600_000),
                    lte: new Date(now.getTime() + 3 * 3_600_000),
                },
            },
            select: {
                ...CLASS_PAY_SELECT,
                id: true,
                contactId: true,
                staff: { select: { name: true } },
            },
        }),
        tx.visit.findFirst({
            where: {
                organizationId: who.organizationId,
                contactId: who.contactId,
                at: { gte: dayStart.toJSDate() },
            },
            orderBy: { at: "asc" },
            select: {
                at: true,
                booking: {
                    select: {
                        id: true,
                        startAt: true,
                        service: { select: { name: true } },
                        staff: { select: { name: true } },
                    },
                },
            },
        }),
        standingsOf(tx, who.organizationId, [who.contactId], now),
        tx.visit.count({
            where: {
                organizationId: who.organizationId,
                contactId: who.contactId,
                at: { gte: monthStart },
            },
        }),
    ]);
    return {
        business: org.name,
        firstName: contact?.firstName?.trim() ? contact.firstName.trim() : null,
        settings: settingsRow,
        zone,
        bookings,
        today,
        standing: standings.get(who.contactId) ?? { kind: "NONE" as const },
        monthCount,
    };
}

function classOf(b: {
    id: string;
    startAt: Date;
    service: { name: string };
    staff: { name: string } | null;
}): ScanClass {
    return {
        bookingId: b.id,
        name: b.service.name,
        startAt: b.startAt.toISOString(),
        staffName: b.staff?.name ?? null,
    };
}

/**
 * Decide, and with `write` save. One transaction under the member's own
 * advisory lock, so a double tap or two phones make one visit.
 */
export async function scan(
    who: Who,
    input: ScanInput,
    now: Date,
    write: boolean,
): Promise<ScanAnswer> {
    return prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`visit:${who.contactId}`}))`;
        const r = await read(tx, who, now);
        const rules = r.settings
            ? {
                  ...RECOMMENDED,
                  ...pickRules(r.settings),
                  posterKey: r.settings.posterKey,
                  organizationId: who.organizationId,
              }
            : null;
        const page = lookOf(r.settings?.look).scanPage;
        const answer = (
            state: ScanState,
            extra: Partial<ScanAnswer> = {},
        ): ScanAnswer => ({
            state,
            business: r.business,
            firstName: r.firstName,
            timezone: r.zone,
            at: null,
            class: null,
            choices: [],
            standing: r.standing,
            visitsThisMonth: r.monthCount,
            page,
            ...extra,
        });

        // No settings row means no poster was ever printed: nothing to scan.
        if (!rules) return answer("old");
        const way = wayOf(rules, input, now.getTime());
        if (way === "off" || way === "old") return answer(way);

        const open =
            rules.marks === "VISITS"
                ? []
                : inWindow(
                      r.bookings.filter((b) => b.outcome !== "ATTENDED"),
                      now,
                      rules,
                  );
        let target: (typeof open)[number] | null = open[0] ?? null;
        if (rules.marks === "ASK" && open.length > 0) {
            if (!input.choice) {
                return answer("ask", { choices: open.map(classOf) });
            }
            target =
                input.choice === "visit"
                    ? null
                    : (open.find((b) => b.id === input.choice) ?? null);
        }

        if (!target && r.today) {
            return answer("already", {
                at: r.today.at.toISOString(),
                class: r.today.booking ? classOf(r.today.booking) : null,
            });
        }
        if (!target && r.standing.kind === "NONE") return answer("notmember");
        const ended =
            notCovered(r.standing) && !(target && classIsPaid(target, now));
        if (ended && rules.ended === "REFUSE") return answer("refused");

        const state: ScanState = ended ? "ended" : target ? "class" : "visit";
        if (!write) {
            return answer(state, { class: target ? classOf(target) : null });
        }
        const flag = ended ? "ENDED_MEMBERSHIP" : null;
        const actor = { organizationId: who.organizationId, userId: null };
        let visitId: string | null;
        if (target) {
            await writeOutcomeInTx(tx, actor, target, "ATTENDED", {
                how: way,
                flag,
            });
            visitId =
                (
                    await tx.visit.findUnique({
                        where: { bookingId: target.id },
                        select: { id: true },
                    })
                )?.id ?? null;
        } else {
            visitId = (
                await tx.visit.create({
                    data: {
                        organizationId: who.organizationId,
                        contactId: who.contactId,
                        at: now,
                        how: way,
                        flag,
                    },
                    select: { id: true },
                })
            ).id;
        }
        // The emails this check-in sends, as the business chose (DEC-313).
        if (visitId) {
            await queueCheckInNotices(
                tx,
                rules,
                {
                    id: visitId,
                    organizationId: who.organizationId,
                    flagged: flag !== null,
                },
                now,
                r.zone,
            );
        }
        return answer(state, {
            at: now.toISOString(),
            class: target ? classOf(target) : null,
            visitsThisMonth: r.monthCount + 1,
        });
    });
}

function pickRules(row: {
    poster: boolean;
    kiosk: boolean;
    marks: string;
    windowBefore: number;
    windowAfter: number;
    ended: string;
    memberEmail: string;
    ownerNotice: string;
}) {
    return {
        poster: row.poster,
        kiosk: row.kiosk,
        marks: pick(MARKS, row.marks),
        windowBefore: row.windowBefore,
        windowAfter: row.windowAfter,
        ended: pick(ENDED, row.ended),
        memberEmail: pick(MEMBER_EMAIL, row.memberEmail),
        ownerNotice: pick(OWNER_NOTICE, row.ownerNotice),
    };
}

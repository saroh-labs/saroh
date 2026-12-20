import {
    BadRequestException,
    ForbiddenException,
    HttpException,
    HttpStatus,
} from "@nestjs/common";
import { prisma } from "@saroh/database";
import { DateTime } from "luxon";

import type { OrganizationContext } from "../../common/types/organization-context";
import { businessTimezone, fallbackZone } from "../bookings/staff-availability";
import type { HomeRankedNeed } from "./home-cards-model";

/*
 * Snooze, "till tomorrow" (DEC-307): one person hides a Needs-you row until
 * the next morning in the business's zone. Nobody else's Home changes.
 * Late money (overdue bills, money owed back, refunds that failed) is
 * never snoozed: the API refuses it, and its rows say `snoozable: false`.
 */

type Db = typeof prisma;

/** The hour, in the business's zone, a snoozed row comes back. */
export const SNOOZE_MORNING_HOUR = 6;

/** The sources whose rows are late money (`home-ranked.ts`'s first tier). */
export const LATE_MONEY_CODES: ReadonlySet<string> = new Set([
    "PAYMENTS_OVERDUE_INVOICES",
    "PAYMENTS_REFUNDS_OWED",
    "COMMERCE_REFUNDS_FAILED",
]);

export const LATE_MONEY_STAYS = "Money that's late can't be snoozed.";

export function isLateMoney(needId: string): boolean {
    return LATE_MONEY_CODES.has(needId.split(":")[0] ?? "");
}

/**
 * The most Home rows one person adds a day, snoozes or done today alike
 * (security review L1): far past a real day's work, short of a script's.
 */
export const HOME_DAILY_CAP = 500;

export function tooManyToday(): HttpException {
    return new HttpException(
        "That's a lot for one day. Try again tomorrow.",
        HttpStatus.TOO_MANY_REQUESTS,
    );
}

/** The start of the business's day of `now`. */
export function startOfDay(now: Date, zone: string): Date {
    return DateTime.fromJSDate(now, { zone }).startOf("day").toJSDate();
}

/** Tomorrow at the morning hour, in the business's zone. */
export function snoozeUntil(now: Date, zone: string): Date {
    return DateTime.fromJSDate(now, { zone })
        .plus({ days: 1 })
        .set({
            hour: SNOOZE_MORNING_HOUR,
            minute: 0,
            second: 0,
            millisecond: 0,
        })
        .toJSDate();
}

/** Now, in the business's zone (its edition's default if unreadable). */
export async function homeClock(
    ctx: OrganizationContext,
): Promise<{ now: Date; zone: string }> {
    const zone = await businessTimezone(prisma, ctx.organizationId).catch(() =>
        fallbackZone(ctx.edition),
    );
    return { now: new Date(), zone };
}

/** Who may snooze: anyone whose Home has rows, so not a Reviewer (F9). */
export function homeWorker(ctx: OrganizationContext): string {
    if (ctx.role === "REVIEWER" || !ctx.userId) {
        throw new ForbiddenException(
            "Your role has nothing on Home to change.",
        );
    }
    return ctx.userId;
}

/** Snooze a row; pressed twice, the same snooze. */
export async function snoozeNeed(
    ctx: OrganizationContext,
    needId: string,
    clock: { now: Date; zone: string },
): Promise<{ needId: string; until: string }> {
    const userId = homeWorker(ctx);
    if (isLateMoney(needId)) {
        throw new BadRequestException({
            message: LATE_MONEY_STAYS,
            details: { reason: "late-money" },
        });
    }
    const until = snoozeUntil(clock.now, clock.zone);
    const key = { organizationId: ctx.organizationId, userId, needId };
    const today = await prisma.homeSnooze.count({
        where: {
            organizationId: ctx.organizationId,
            userId,
            createdAt: { gte: startOfDay(clock.now, clock.zone) },
        },
    });
    if (
        today >= HOME_DAILY_CAP &&
        !(await prisma.homeSnooze.findUnique({
            where: { organizationId_userId_needId: key },
            select: { id: true },
        }))
    ) {
        throw tooManyToday();
    }
    await prisma.homeSnooze.upsert({
        where: { organizationId_userId_needId: key },
        create: { ...key, until },
        update: { until },
        select: { id: true },
    });
    return { needId, until: until.toISOString() };
}

/** Bring a snoozed row back; nothing snoozed is not an error. */
export async function unsnoozeNeed(
    ctx: OrganizationContext,
    needId: string,
): Promise<void> {
    const userId = homeWorker(ctx);
    await prisma.homeSnooze.deleteMany({
        where: { organizationId: ctx.organizationId, userId, needId },
    });
}

/** The rows this person has snoozed that are still asleep. */
export async function snoozedNeeds(
    db: Db,
    organizationId: string,
    userId: string,
    now: Date,
): Promise<Set<string>> {
    const rows = await db.homeSnooze.findMany({
        where: { organizationId, userId, until: { gt: now } },
        select: { needId: true },
        take: HOME_DAILY_CAP,
    });
    return new Set(rows.map((r) => r.needId));
}

/** The ranked rows without the snoozed ones, each saying if it can be. */
export function withoutSnoozed(
    rows: readonly HomeRankedNeed[],
    snoozed: ReadonlySet<string>,
): HomeRankedNeed[] {
    return rows
        .filter((r) => !snoozed.has(r.id))
        .map((r) => ({ ...r, snoozable: !isLateMoney(r.id) }));
}

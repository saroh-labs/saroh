import type { Prisma } from "@saroh/database";
import { DateTime } from "luxon";

/**
 * The days a pause with an end date took, as calendar days in the
 * subscription's zone: from the day it was paused to the day it resumes.
 * A 4-week pause from 1 Oct is 28 days, whatever hour it was paused at or
 * the job ran at.
 */
export function pausedDays(
    pausedAt: Date,
    pausedUntil: Date,
    timezone: string,
): number {
    const from = DateTime.fromJSDate(pausedAt, { zone: timezone }).startOf(
        "day",
    );
    const to = DateTime.fromJSDate(pausedUntil, { zone: timezone }).startOf(
        "day",
    );
    return Math.max(0, Math.round(to.diff(from, "days").days));
}

/** `at` later by whole calendar days in `timezone`. */
export function addDays(at: Date, days: number, timezone: string): Date {
    return DateTime.fromJSDate(at, { zone: timezone })
        .plus({ days })
        .toJSDate();
}

/**
 * The day each membership is paid up to, which is the day it ends when it
 * is set to end: the one rule every screen and email reads. The end of a
 * next period already paid (one paid on a booked plan change stays ahead of
 * `currentPeriodEnd` until that plan starts), and later by the days a pause
 * with an end date gives back.
 */
export async function paidUpTo(
    db: Pick<Prisma.TransactionClient, "invoice">,
    organizationId: string,
    subs: readonly {
        id: string;
        status: string;
        currentPeriodEnd: Date;
        pausedAt: Date | null;
        pausedUntil: Date | null;
        timezone: string;
    }[],
): Promise<Map<string, Date>> {
    const ends = new Map(subs.map((s) => [s.id, s.currentPeriodEnd]));
    if (subs.length === 0) return ends;
    const paid = await db.invoice.findMany({
        where: {
            organizationId,
            subscriptionId: { in: subs.map((s) => s.id) },
            kind: "INVOICE",
            source: "SUBSCRIPTION",
            status: "PAID",
            periodStart: { in: subs.map((s) => s.currentPeriodEnd) },
            periodEnd: { not: null },
        },
        select: { subscriptionId: true, periodStart: true, periodEnd: true },
    });
    for (const s of subs) {
        const ahead = paid.find(
            (i) =>
                i.subscriptionId === s.id &&
                i.periodStart?.getTime() === s.currentPeriodEnd.getTime(),
        );
        const end = ahead?.periodEnd ?? s.currentPeriodEnd;
        ends.set(
            s.id,
            s.status === "PAUSED" && s.pausedAt && s.pausedUntil
                ? addDays(
                      end,
                      pausedDays(s.pausedAt, s.pausedUntil, s.timezone),
                      s.timezone,
                  )
                : end,
        );
    }
    return ends;
}

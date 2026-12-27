import type { PrismaClient } from "@saroh/database";
import { runInOrgContext } from "@saroh/database";

/**
 * The one-off backfill for visits (DEC-313): a booking marked Came before
 * visits were kept has none, so a member's visits, "Last came" and Home's
 * counts start from nothing. Each gets its visit, dated at the booking's
 * start: attended, not cancelled, with a contact, and no visit yet.
 *
 * It only adds `Visit` rows: no email, webhook, job or history line, and no
 * flag, since nobody knows how the person stood then.
 *
 * One business at a time in its own tenant context, in small batches, each
 * its own transaction. Safe to run twice: `Visit.bookingId` is unique, and
 * a booking with a visit is no longer a candidate.
 */
export interface VisitsReport {
    businesses: number;
    /** Visits added; on a dry run, the ones that would be. */
    visits: number;
}

const BATCH = { timeout: 60_000, maxWait: 10_000 } as const;

const MISSING = {
    outcome: "ATTENDED",
    status: { not: "CANCELLED" },
    contactId: { not: null },
    visit: { is: null },
} as const;

export async function backfillVisits(
    db: PrismaClient,
    opts: {
        dryRun?: boolean;
        batchSize?: number;
        /** One business only (a first run, or a test). */
        organizationId?: string;
    } = {},
): Promise<VisitsReport> {
    const report: VisitsReport = { businesses: 0, visits: 0 };
    const orgs = await db.booking.findMany({
        where: {
            ...MISSING,
            ...(opts.organizationId
                ? { organizationId: opts.organizationId }
                : {}),
        },
        distinct: ["organizationId"],
        select: { organizationId: true },
        orderBy: { organizationId: "asc" },
    });
    for (const { organizationId } of orgs) {
        const added = await runInOrgContext(organizationId, () =>
            opts.dryRun
                ? db.booking.count({ where: { organizationId, ...MISSING } })
                : fillOne(db, organizationId, opts.batchSize ?? 200),
        );
        if (added > 0) report.businesses += 1;
        report.visits += added;
    }
    return report;
}

async function fillOne(
    db: PrismaClient,
    organizationId: string,
    size: number,
): Promise<number> {
    let added = 0;
    let after = "";
    for (;;) {
        const batch = await db.booking.findMany({
            where: { organizationId, ...MISSING, id: { gt: after } },
            select: { id: true },
            orderBy: { id: "asc" },
            take: size,
        });
        const ids = batch.map((b) => b.id);
        const last = ids[ids.length - 1];
        if (!last) return added;
        after = last;
        added += await db.$transaction(async (tx) => {
            // Read again under the rows' locks: a mark undone, or a booking
            // cancelled, since the batch was read gets no visit.
            await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ANY(${ids}) ORDER BY id FOR UPDATE`;
            const rows = await tx.booking.findMany({
                where: { organizationId, ...MISSING, id: { in: ids } },
                select: {
                    id: true,
                    contactId: true,
                    startAt: true,
                    events: {
                        where: { type: "ATTENDED" },
                        orderBy: { createdAt: "desc" },
                        take: 1,
                        select: { actorUserId: true },
                    },
                },
            });
            const { count } = await tx.visit.createMany({
                data: rows.flatMap((b) =>
                    b.contactId
                        ? [
                              {
                                  organizationId,
                                  contactId: b.contactId,
                                  bookingId: b.id,
                                  at: b.startAt,
                                  how: "STAFF",
                                  markedByUserId:
                                      b.events[0]?.actorUserId ?? null,
                              },
                          ]
                        : [],
                ),
                skipDuplicates: true,
            });
            return count;
        }, BATCH);
    }
}

/** Counts only: never a name or a business. */
export function reportLines(r: VisitsReport, dryRun: boolean): string[] {
    return dryRun
        ? [
              `visits to add: ${r.visits}, in ${r.businesses} businesses`,
              "dry run, nothing written; run with --apply",
          ]
        : [`visits added: ${r.visits}, in ${r.businesses} businesses`];
}

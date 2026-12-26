import { prisma } from "@saroh/database";
import { DateTime } from "luxon";

import { businessTimezone } from "../bookings/staff-availability";
import type { CustomerContext } from "./customer-context.decorator";

/**
 * A member's own visits (DEC-313, DEC-316): each check-in from the last 3
 * months, newest first, and how many in the last 30 days. Only when they
 * came: never how they checked in, who marked it, or a flag the team set.
 */
export interface AccountVisits {
    /** Check-ins in the last 30 days. */
    last30: number;
    /** Every check-in from the last 3 months, newest first (ISO). */
    visits: string[];
    /** The business's zone, which the times are read in. */
    timezone: string;
}

/** The most a member's account lists; 3 months of daily visits fits. */
export const VISIT_ROWS = 120;

export function visitsView(
    at: Date[],
    now: Date,
    timezone: string,
): AccountVisits {
    const cut = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    return {
        last30: at.filter((d) => d.getTime() > cut).length,
        visits: at.map((d) => d.toISOString()),
        timezone,
    };
}

export async function readMemberVisits(
    ctx: Pick<CustomerContext, "organizationId" | "contactId">,
    now: Date,
): Promise<AccountVisits> {
    const zone = await businessTimezone(prisma, ctx.organizationId);
    const from = DateTime.fromJSDate(now, { zone }).minus({ months: 3 });
    const rows = await prisma.visit.findMany({
        where: {
            organizationId: ctx.organizationId,
            contactId: ctx.contactId,
            at: { gt: from.toJSDate(), lte: now },
        },
        orderBy: { at: "desc" },
        take: VISIT_ROWS,
        // Only when: never `how`, `markedByUserId` or `flag`.
        select: { at: true },
    });
    return visitsView(
        rows.map((r) => r.at),
        now,
        zone,
    );
}

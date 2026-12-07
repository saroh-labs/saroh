import { BadRequestException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import { holdsPlace } from "./booking-hold";

/** The longest range "already booked" reads at once (KTD-9): two weeks. */
export const OWN_BOOKINGS_MAX_DAYS = 14;

const DAY_MS = 86_400_000;

/** One of the customer's own times of a service, as the booking page marks it. */
export interface OwnStart {
    startAt: string;
    endAt: string;
    /** CONFIRMED, or HELD while a pay-now hold is still running. */
    state: "CONFIRMED" | "HELD";
}

/** Who is asking: the signed-in customer, in the business the site is. */
export interface OwnBooker {
    organizationId: string;
    accountId: string;
    contactId: string;
}

/**
 * "Already booked" (plan 2026-12-07-001 U4, KTD-9): the customer's own
 * confirmed bookings and live pay-now holds of one service starting in
 * `[from, to)`, so the booking page can mark them before the press. `to` is
 * cut to {@link OWN_BOOKINGS_MAX_DAYS} after `from`. Only this business and
 * this account (or the contact it signs in as) are read: another business's
 * service id finds nothing. The create-time 409 stays the backstop.
 */
export async function ownStarts(
    who: OwnBooker,
    serviceId: string,
    fromISO: string,
    toISO: string,
    now: Date = new Date(),
): Promise<OwnStart[]> {
    const from = new Date(fromISO);
    const asked = new Date(toISO);
    if (
        Number.isNaN(from.getTime()) ||
        Number.isNaN(asked.getTime()) ||
        asked <= from
    ) {
        throw new BadRequestException({
            message: "Give a range that ends after it starts.",
            field: "to",
        });
    }
    const to = new Date(
        Math.min(
            asked.getTime(),
            from.getTime() + OWN_BOOKINGS_MAX_DAYS * DAY_MS,
        ),
    );
    const rows = await prisma.booking.findMany({
        where: {
            organizationId: who.organizationId,
            serviceId,
            startAt: { gte: from, lt: to },
            AND: [
                holdsPlace(now),
                {
                    OR: [
                        { customerAccountId: who.accountId },
                        { contactId: who.contactId },
                    ],
                },
            ],
        },
        orderBy: { startAt: "asc" },
        // Two weeks of one person's own times: a handful, capped anyway.
        take: 200,
        select: { startAt: true, endAt: true, status: true },
    });
    return rows.map((row) => ({
        startAt: row.startAt.toISOString(),
        endAt: row.endAt.toISOString(),
        state: row.status === "CONFIRMED" ? "CONFIRMED" : "HELD",
    }));
}

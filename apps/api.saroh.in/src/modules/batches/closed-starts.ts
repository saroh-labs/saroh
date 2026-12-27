import type { Prisma } from "@saroh/database";

import type { AvailabilityRuleWindow } from "../bookings/availability";
import { withoutStarts } from "../bookings/availability";

type Db = Pick<Prisma.TransactionClient, "classBatch" | "batchSettings">;

/**
 * A class's weekly times as a customer may book one class at a time: without
 * those of a running batch with single classes off, on the batch or for the
 * whole business (DEC-315). A time an open batch shares stays. The desk books
 * from the class's own times, so it can still add someone.
 */
export async function openToSingles<T extends AvailabilityRuleWindow>(
    db: Db,
    service: {
        id: string;
        organizationId: string;
        durationMinutes: number;
        bufferBeforeMinutes: number;
        bufferAfterMinutes: number;
        capacity: number;
        timezone: string;
    },
    rules: T[],
): Promise<T[]> {
    if (service.capacity <= 1 || rules.length === 0) return rules;
    const batches = await db.classBatch.findMany({
        where: { serviceId: service.id, status: "ACTIVE" },
        select: {
            startMinute: true,
            openForSingles: true,
            rules: { select: { dayOfWeek: true } },
        },
    });
    if (batches.length === 0) return rules;
    const settings = await db.batchSettings.findUnique({
        where: { organizationId: service.organizationId },
        select: { singlesFill: true },
    });
    const all = settings?.singlesFill ?? true;
    const starts = (open: boolean) =>
        batches
            .filter((b) => (b.openForSingles && all) === open)
            .flatMap((b) =>
                b.rules.map(({ dayOfWeek }) => ({
                    dayOfWeek,
                    startMinute: b.startMinute,
                })),
            );
    const open = starts(true);
    return withoutStarts(
        service,
        rules,
        starts(false).filter(
            (c) =>
                !open.some(
                    (o) =>
                        o.dayOfWeek === c.dayOfWeek &&
                        o.startMinute === c.startMinute,
                ),
        ),
    );
}

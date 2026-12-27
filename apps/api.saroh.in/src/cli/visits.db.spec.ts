/**
 * The one-off visits backfill against a real Postgres (local saroh-test
 * only): each attended booking from before visits were kept gets one, dated
 * at its start; nothing else does, a second run adds nothing, and nothing
 * is sent. Runs in the integration project (TEST_DATABASE_URL).
 */
import { prisma } from "@saroh/database";

import { backfillVisits } from "./visits";

const tag = `${process.pid}-${Date.now()}`;

describe("visits backfill (DB, DEC-313)", () => {
    it("adds one visit per attended booking, once, and sends nothing", async () => {
        const { id: organizationId } = await prisma.organization.create({
            data: { name: "Ironworks Gym", slug: `visits-${tag}` },
        });
        const { id: contactId } = await prisma.contact.create({
            data: { organizationId, email: `asha-${tag}@example.com` },
        });
        const { id: serviceId } = await prisma.service.create({
            data: {
                organizationId,
                name: "Barbell basics",
                durationMinutes: 45,
                capacity: 8,
                timezone: "UTC",
            },
        });
        const user = await prisma.user.create({
            data: { email: `coach-${tag}@example.com` },
        });
        const start = (day: number) =>
            new Date(`2026-06-${String(day).padStart(2, "0")}T06:00:00.000Z`);
        const book = async (day: number, over: object = {}) =>
            (
                await prisma.booking.create({
                    data: {
                        organizationId,
                        serviceId,
                        contactId,
                        startAt: start(day),
                        endAt: new Date(start(day).getTime() + 45 * 60_000),
                        timezone: "UTC",
                        snapshot: {},
                        outcome: "ATTENDED",
                        ...over,
                    },
                })
            ).id;
        const came = [await book(1), await book(2), await book(3)];
        await prisma.bookingEvent.create({
            data: {
                organizationId,
                bookingId: came[0]!,
                type: "ATTENDED",
                actorUserId: user.id,
            },
        });
        await book(4, { status: "CANCELLED" });
        await book(5, { contactId: null });
        await book(6, { outcome: "NO_SHOW" });
        await book(7, { outcome: null });
        const kept = await book(8);
        const already = await prisma.visit.create({
            data: { organizationId, contactId, bookingId: kept, how: "QR" },
        });
        const visits = () =>
            prisma.visit.findMany({
                where: { organizationId, id: { not: already.id } },
                orderBy: { at: "asc" },
                select: {
                    bookingId: true,
                    at: true,
                    how: true,
                    flag: true,
                    markedByUserId: true,
                },
            });

        expect(
            await backfillVisits(prisma, { dryRun: true, organizationId }),
        ).toEqual({ businesses: 1, visits: 3 });
        expect(await visits()).toEqual([]);

        // Smaller than the rows, so it walks more than one batch.
        expect(
            await backfillVisits(prisma, { organizationId, batchSize: 2 }),
        ).toEqual({ businesses: 1, visits: 3 });
        expect(await visits()).toEqual(
            came.map((bookingId, i) => ({
                bookingId,
                at: start(i + 1),
                how: "STAFF",
                flag: null,
                markedByUserId: i === 0 ? user.id : null,
            })),
        );

        expect(await backfillVisits(prisma, { organizationId })).toEqual({
            businesses: 0,
            visits: 0,
        });
        expect(await visits()).toHaveLength(3);
        // No email, webhook or other job, and no history line.
        expect(await prisma.job.count({ where: { organizationId } })).toBe(0);
        expect(
            await prisma.bookingEvent.count({ where: { organizationId } }),
        ).toBe(1);
    });
});

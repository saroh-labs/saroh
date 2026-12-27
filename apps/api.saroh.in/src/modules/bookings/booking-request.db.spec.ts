/**
 * Booking requests and Undo until midnight (DEC-307) against a real
 * Postgres: a customer's booking of a service set to approve each one
 * waits as REQUESTED, holds its place, and queues one notice: the
 * customer's "request received" and the team's request alert; pay now is
 * refused on it; a service without the setting books CONFIRMED and is told
 * as before. Confirm (twice is once) and Turn down tell the customer; a
 * role without `booking:write` is refused and another business's booking
 * is a 404. Undo puts back Came / No-show and Move on the business's day,
 * and is refused after its midnight, or when the old time was taken
 * since; a written Confirm can't be undone (the app holds it 10 seconds). Runs in the integration project (TEST_DATABASE_URL).
 */
jest.mock("../../env", () => ({
    env: {
        PAYMENTS_ENC_KEY:
            "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        NODE_ENV: "test",
    },
}));

import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    HttpException,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { requestEndToldToday } from "./booking-notify.handler";
import { BookingsService } from "./bookings.service";
import { PublicBookingsService } from "./public-bookings.service";
import { FixedWindowRateLimiter } from "./rate-limiter";
import { ReleaseHoldsHandler } from "./release-holds.handler";
import { startTreatmentInTx } from "./visits";

const tag = `${process.pid}-${Date.now()}`;
const publicBookings = new PublicBookingsService(
    new FixedWindowRateLimiter(1_000),
);
const bookings = new BookingsService();

let owner: OrganizationContext;
let other: OrganizationContext;
let reader: OrganizationContext;
let facial = "";
let massage = "";
let seq = 0;

const HOUR = 3_600_000;

/** The Monday `weeksOut` weeks ahead, at `hour`:00 UTC. */
function monday(hour: number, weeksOut = 1): Date {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    const ahead = (1 - d.getUTCDay() + 7) % 7 || 7;
    d.setUTCDate(d.getUTCDate() + ahead + (weeksOut - 1) * 7);
    d.setUTCHours(hour);
    return d;
}

function asking(at: Date, pay?: "NOW" | "DESK") {
    seq += 1;
    return {
        startAt: at.toISOString(),
        bookerName: "Asha Rao",
        bookerEmail: `asha-${seq}-${tag}@example.com`,
        idempotencyKey: `req-${seq}-${tag}`,
        ...(pay ? { pay } : {}),
    };
}

async function service(
    organizationId: string,
    name: string,
    approveEachBooking: boolean,
) {
    return (
        await prisma.service.create({
            data: {
                organizationId,
                name,
                durationMinutes: 60,
                capacity: 1,
                priceCents: 120_000,
                currency: "INR",
                timezone: "UTC",
                approveEachBooking,
                availabilityRules: {
                    create: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
                        organizationId,
                        dayOfWeek,
                        startMinute: 6 * 60,
                        endMinute: 20 * 60,
                    })),
                },
            },
        })
    ).id;
}

function notices(bookingId: string) {
    return prisma.job.findMany({
        where: {
            type: "booking.notify",
            payload: { path: ["bookingId"], equals: bookingId },
        },
        orderBy: { createdAt: "asc" },
    });
}

async function events(bookingId: string) {
    return (
        await prisma.bookingEvent.findMany({
            where: { bookingId },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        })
    ).map((e) => e.type);
}

beforeAll(async () => {
    const org = await prisma.organization.create({
        data: { name: "Glow Studio", slug: `requests-${tag}` },
    });
    const elsewhere = await prisma.organization.create({
        data: { name: "Elsewhere", slug: `requests-other-${tag}` },
    });
    await prisma.businessProfile.create({
        data: { organizationId: org.id, timezone: "UTC" },
    });
    const user = await prisma.user.create({
        data: { email: `owner-${tag}@example.com` },
    });
    owner = { organizationId: org.id, userId: user.id, role: "OWNER" };
    other = { organizationId: elsewhere.id, userId: user.id, role: "OWNER" };
    reader = {
        organizationId: org.id,
        userId: user.id,
        role: "MEMBER",
        roleKey: "diary-307",
        actions: new Set(["booking:read", "service:read"]),
    };
    facial = await service(org.id, "Facial", true);
    massage = await service(org.id, "Massage", false);
});

describe("booking requests (DEC-307)", () => {
    it("a service without the setting books as today: confirmed and told", async () => {
        const { booking } = await publicBookings.bookOnline(
            massage,
            asking(monday(10)),
            "ip-a",
        );
        expect(booking.status).toBe("CONFIRMED");
        const told = await notices(booking.id);
        expect(
            told.map((j) => (j.payload as { reason: string }).reason),
        ).toEqual(["booked"]);
    });

    it("a customer's booking waits as a request, holds its place and queues its request notice", async () => {
        const at = monday(11);
        const { booking } = await publicBookings.bookOnline(
            facial,
            asking(at),
            "ip-a",
        );
        expect(booking.status).toBe("REQUESTED");
        const told = await notices(booking.id);
        expect(
            told.map((j) => (j.payload as { reason: string }).reason),
        ).toEqual(["requested"]);
        // Its place is taken: the next customer is told it's full.
        await expect(
            publicBookings.bookOnline(facial, asking(at), "ip-b"),
        ).rejects.toBeInstanceOf(ConflictException);
    });

    it("refuses pay now on a service booked on request", async () => {
        await expect(
            publicBookings.bookOnline(
                facial,
                asking(monday(12), "NOW"),
                "ip-a",
            ),
        ).rejects.toThrow(/booked on request/);
    });

    it("refuses approval together with a deposit", async () => {
        await expect(
            bookings.updateService(owner, facial, {
                depositMode: "PERCENT_25",
            }),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it("Confirm tells the customer, once; a role without booking:write is refused; another business's is a 404", async () => {
        const { booking } = await publicBookings.bookOnline(
            facial,
            asking(monday(13)),
            "ip-a",
        );
        await expect(
            bookings.confirmBooking(reader, booking.id),
        ).rejects.toBeInstanceOf(ForbiddenException);
        await expect(
            bookings.confirmBooking(other, booking.id),
        ).rejects.toBeInstanceOf(NotFoundException);

        const confirmed = await bookings.confirmBooking(owner, booking.id);
        expect(confirmed.status).toBe("CONFIRMED");
        // A second press changes nothing.
        await bookings.confirmBooking(owner, booking.id);
        expect(await events(booking.id)).toEqual(["BOOKED", "CONFIRMED"]);
        const told = await notices(booking.id);
        expect(
            told.map((j) => (j.payload as { reason: string }).reason),
        ).toEqual(["requested", "confirmed"]);
    });

    it("Turn down (Home's cancel) takes a request and tells the customer", async () => {
        const { booking } = await publicBookings.bookOnline(
            facial,
            asking(monday(14)),
            "ip-a",
        );
        const out = await bookings.cancelBooking(owner, booking.id, undefined, {
            ifUnpaid: true,
        });
        expect(out.status).toBe("CANCELLED");
        expect(out.cancelledLate).toBe(false);
        const told = await notices(booking.id);
        expect(
            told.map((j) => (j.payload as { reason: string }).reason),
        ).toEqual(["requested", "cancelled"]);
        // Told as turned down, never as a cancel (DEC-308).
        expect(told[1]!.payload).toMatchObject({ request: "declined" });
    });

    it("turns down a request nobody confirmed once its time comes, and tells the customer (DEC-308)", async () => {
        const at = monday(17);
        const { booking } = await publicBookings.bookOnline(
            facial,
            asking(at),
            "ip-a",
        );
        const kept = (
            await publicBookings.bookOnline(facial, asking(monday(18)), "ip-a")
        ).booking;
        await bookings.confirmBooking(owner, kept.id);
        const sweep = new ReleaseHoldsHandler();
        // Not yet its time: left as it is.
        await sweep.expireRequests(new Date(at.getTime() - 60_000));
        expect(
            (
                await prisma.booking.findUniqueOrThrow({
                    where: { id: booking.id },
                })
            ).status,
        ).toBe("REQUESTED");

        const after = new Date(monday(18).getTime() + 60_000);
        await sweep.expireRequests(after);
        // Twice is once.
        await sweep.expireRequests(after);
        const ended = await prisma.booking.findUniqueOrThrow({
            where: { id: booking.id },
        });
        expect(ended.status).toBe("CANCELLED");
        expect(ended.cancelledLate).toBe(false);
        const lines = await prisma.bookingEvent.findMany({
            where: { bookingId: booking.id, type: "CANCELLED" },
        });
        expect(lines).toHaveLength(1);
        expect(lines[0]).toMatchObject({
            actorUserId: null,
            data: { request: "expired" },
        });
        const told = await notices(booking.id);
        expect(told.map((j) => j.payload)).toEqual([
            expect.objectContaining({ reason: "requested" }),
            expect.objectContaining({
                reason: "cancelled",
                request: "expired",
            }),
        ]);
        // A confirmed booking is never touched.
        expect(
            (await prisma.booking.findUniqueOrThrow({ where: { id: kept.id } }))
                .status,
        ).toBe("CONFIRMED");
    });

    it("one mailbox gets only so many bookings a day, however its address is written (D2)", async () => {
        const capped = new PublicBookingsService(
            new FixedWindowRateLimiter(1_000),
            undefined,
            undefined,
            new FixedWindowRateLimiter(2, 24 * HOUR),
        );
        const as = (email: string, hour: number) => ({
            ...asking(monday(hour, 3)),
            bookerEmail: email,
        });
        await capped.bookOnline(
            facial,
            as(`meera.k-${tag}@gmail.com`, 9),
            "ip-b",
        );
        await capped.bookOnline(
            facial,
            as(`meerak-${tag}+x@gmail.com`, 10),
            "ip-c",
        );
        const third = capped
            .bookOnline(facial, as(`MeeraK-${tag}@gmail.com`, 11), "ip-d")
            .catch((e: HttpException) => [e.getStatus(), e.message]);
        // Said as the page's other limits say it.
        await expect(third).resolves.toEqual([
            429,
            "Too many booking attempts. Please slow down and try again shortly",
        ]);
        // Someone else's mailbox is untouched.
        await expect(
            capped.bookOnline(
                facial,
                as(`ravi-${tag}@example.com`, 12),
                "ip-d",
            ),
        ).resolves.toBeDefined();
    });

    it("only bookings made count toward a mailbox's day, not attempts that fail (D2)", async () => {
        const capped = new PublicBookingsService(
            new FixedWindowRateLimiter(1_000),
            undefined,
            undefined,
            new FixedWindowRateLimiter(1, 24 * HOUR),
        );
        const email = `victim-${tag}@example.com`;
        // A slot that isn't offered fails, many times over: nothing is taken.
        for (let i = 0; i < 3; i++) {
            await capped
                .bookOnline(
                    facial,
                    { ...asking(monday(3, 5)), bookerEmail: email },
                    `ip-x${i}`,
                )
                .catch(() => undefined);
        }
        await expect(
            capped.bookOnline(
                facial,
                { ...asking(monday(9, 5)), bookerEmail: email },
                "ip-y",
            ),
        ).resolves.toBeDefined();
    });

    it("a booker already told today of an ended request isn't told again (D2)", async () => {
        const email = `told-${tag}@example.com`;
        const first = (
            await publicBookings.bookOnline(
                facial,
                { ...asking(monday(9, 4)), bookerEmail: email },
                "ip-e",
            )
        ).booking;
        const second = (
            await publicBookings.bookOnline(
                facial,
                {
                    ...asking(monday(10, 4)),
                    // Another way of writing the same mailbox.
                    bookerEmail: `TOLD-${tag}+again@example.com`,
                },
                "ip-e",
            )
        ).booking;
        const stranger = (
            await publicBookings.bookOnline(
                facial,
                asking(monday(11, 4)),
                "ip-e",
            )
        ).booking;
        for (const b of [first, second, stranger]) {
            await bookings.cancelBooking(owner, b.id, undefined, {
                ifUnpaid: true,
            });
        }
        const now = new Date();
        const asked = (b: { id: string; bookerEmail: string | null }) =>
            requestEndToldToday(
                prisma,
                owner.organizationId,
                "BOOKING_REQUEST_DECLINED",
                b,
                now,
            );
        // Nobody told yet.
        expect(await asked(second)).toBe(false);
        await prisma.customerNotice.create({
            data: {
                organizationId: owner.organizationId,
                eventKey: `spec:${first.id}`,
                kind: "BOOKING_REQUEST_DECLINED",
                bookingId: first.id,
            },
        });
        expect(await asked(second)).toBe(true);
        expect(await asked(stranger)).toBe(false);
        // Not a request's end: always told.
        expect(
            await requestEndToldToday(
                prisma,
                owner.organizationId,
                "BOOKING_CANCELLED",
                second,
                now,
            ),
        ).toBe(false);
    });

    it("turning down a treatment's first visit cancels the order it made (DEC-308)", async () => {
        const store = await prisma.store.create({
            data: {
                organizationId: owner.organizationId,
                name: "Glow shop",
                slug: `requests-store-${tag}`,
            },
        });
        const course = await prisma.service.create({
            data: {
                organizationId: owner.organizationId,
                name: "Peel course",
                durationMinutes: 60,
                priceCents: 300_000,
                currency: "INR",
                timezone: "UTC",
                visits: 3,
                approveEachBooking: true,
            },
        });
        const at = monday(10, 4);
        const asked = await prisma.booking.create({
            data: {
                organizationId: owner.organizationId,
                serviceId: course.id,
                startAt: at,
                endAt: new Date(at.getTime() + HOUR),
                timezone: "UTC",
                status: "REQUESTED",
                bookerName: "Asha Rao",
                bookerEmail: `peel-${tag}@example.com`,
                snapshot: {},
            },
        });
        const { orderId } = await prisma.$transaction((tx) =>
            startTreatmentInTx(tx, {
                service: course,
                booking: asked,
                storeId: store.id,
            }),
        );
        await bookings.cancelBooking(owner, asked.id, undefined, {
            ifUnpaid: true,
        });
        const order = await prisma.order.findUniqueOrThrow({
            where: { id: orderId },
        });
        expect(order.status).toBe("CANCELLED");
    });

    it("refuses confirm on a booking that isn't a request", async () => {
        const { booking } = await publicBookings.bookOnline(
            massage,
            asking(monday(15)),
            "ip-a",
        );
        await bookings.cancelBooking(owner, booking.id);
        await expect(
            bookings.confirmBooking(owner, booking.id),
        ).rejects.toBeInstanceOf(ConflictException);
    });
});

describe("Undo until midnight (DEC-307)", () => {
    const tomorrow = () => new Date(Date.now() + 24 * HOUR);

    it("refuses to undo a confirm once it is written: it stays confirmed", async () => {
        const { booking } = await publicBookings.bookOnline(
            facial,
            asking(monday(16)),
            "ip-a",
        );
        await bookings.confirmBooking(owner, booking.id);
        await expect(
            bookings.undoBooking(owner, booking.id, "CONFIRM" as never),
        ).rejects.toThrow(/can't be undone/);
        const after = await prisma.booking.findUniqueOrThrow({
            where: { id: booking.id },
        });
        expect(after.status).toBe("CONFIRMED");
        expect(await events(booking.id)).toEqual(["BOOKED", "CONFIRMED"]);
    });

    it("takes Came / No-show off today, never after midnight", async () => {
        const contact = await prisma.contact.create({
            data: {
                organizationId: owner.organizationId,
                email: `came-${Date.now()}@example.com`,
            },
        });
        const start = new Date(Date.now() - HOUR);
        start.setUTCMinutes(0, 0, 0);
        const booking = await prisma.booking.create({
            data: {
                organizationId: owner.organizationId,
                serviceId: massage,
                startAt: start,
                endAt: new Date(start.getTime() + HOUR),
                timezone: "UTC",
                snapshot: {},
            },
        });
        await prisma.booking.update({
            where: { id: booking.id },
            data: { contactId: contact.id },
        });
        await bookings.recordOutcome(owner, booking.id, "ATTENDED");
        const visits = () =>
            prisma.visit.count({ where: { contactId: contact.id } });
        expect(await visits()).toBe(1);
        await expect(
            bookings.undoBooking(owner, booking.id, "OUTCOME", tomorrow()),
        ).rejects.toThrow(/only on the day/);
        const cleared = await bookings.undoBooking(
            owner,
            booking.id,
            "OUTCOME",
        );
        expect(cleared.outcome).toBeNull();
        expect(await visits()).toBe(0);
        expect(await events(booking.id)).toEqual([
            "ATTENDED",
            "OUTCOME_CLEARED",
        ]);
    });

    it("moves a booking back while its old time is free, else says it's taken", async () => {
        const from = monday(9, 2);
        const to = monday(10, 2);
        const { booking } = await publicBookings.bookOnline(
            facial,
            asking(from),
            "ip-a",
        );
        await bookings.rescheduleBooking(owner, booking.id, {
            startAt: to.toISOString(),
        });
        const back = await bookings.undoBooking(owner, booking.id, "MOVE");
        expect(back.startAt.toISOString()).toBe(from.toISOString());

        await bookings.rescheduleBooking(owner, booking.id, {
            startAt: to.toISOString(),
        });
        // Someone asks for the time it left.
        await publicBookings.bookOnline(facial, asking(from), "ip-c");
        await expect(
            bookings.undoBooking(owner, booking.id, "MOVE"),
        ).rejects.toThrow(/taken since/);
    });

    it("an undo of a move can't itself be undone: one notice per real move (L2)", async () => {
        const from = monday(9, 3);
        const to = monday(10, 3);
        const { booking } = await publicBookings.bookOnline(
            massage,
            asking(from),
            "ip-a",
        );
        await bookings.rescheduleBooking(owner, booking.id, {
            startAt: to.toISOString(),
        });
        await bookings.undoBooking(owner, booking.id, "MOVE");
        await expect(
            bookings.undoBooking(owner, booking.id, "MOVE"),
        ).rejects.toThrow(/nothing here to undo/);
        const told = await notices(booking.id);
        expect(
            told.map((j) => (j.payload as { reason: string }).reason),
        ).toEqual(["booked", "rescheduled", "rescheduled"]);
    });

    it("two undo presses at once move it back once (L4)", async () => {
        const from = monday(12, 3);
        const to = monday(13, 3);
        const { booking } = await publicBookings.bookOnline(
            massage,
            asking(from),
            "ip-a",
        );
        await bookings.rescheduleBooking(owner, booking.id, {
            startAt: to.toISOString(),
        });
        const results = await Promise.allSettled([
            bookings.undoBooking(owner, booking.id, "MOVE"),
            bookings.undoBooking(owner, booking.id, "MOVE"),
        ]);
        expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
        const after = await prisma.booking.findUniqueOrThrow({
            where: { id: booking.id },
        });
        expect(after.startAt.toISOString()).toBe(from.toISOString());
        expect(await events(booking.id)).toEqual([
            "BOOKED",
            "RESCHEDULED",
            "RESCHEDULED",
        ]);
    });
});

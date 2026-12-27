/**
 * What happens to a batch's members and its times when something changes
 * (DEC-315), against a real Postgres: the business closes, the coach is
 * away, a membership ends, a day is added or removed, the batch stops or is
 * made again, single classes are off, a join waits for a yes, and two
 * customers in one batch are merged.
 *
 * Runs in the integration project (TEST_DATABASE_URL).
 */
import {
    ConflictException,
    ForbiddenException,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { BookingsService } from "../bookings/bookings.service";
import type { SignedInCustomer } from "../bookings/public-bookings.service";
import { PublicBookingsService } from "../bookings/public-bookings.service";
import type { PublicTimetableService } from "../bookings/public-timetable";
import { FixedWindowRateLimiter } from "../bookings/rate-limiter";
import { ContactsService } from "../contacts/contacts.service";
import { MergeService } from "../customer-workspace/merge.service";
import { PrivacyRemovalService } from "../customer-workspace/privacy-removal.service";
import type { CustomerContext } from "../site-accounts/customer-context.decorator";
import { bookEnrollment } from "./batch-book";
import { BATCH_OFFER_TYPE, BatchOfferHandler } from "./batch-offer";
import { BatchesService } from "./batches.service";
import { MemberBatchesService } from "./member-batches";

const batches = new BatchesService();
const member = new MemberBatchesService(new FixedWindowRateLimiter(1_000));
const bookings = new BookingsService();
const online = new PublicBookingsService(new FixedWindowRateLimiter(1_000));

const tag = `batch-changes-${process.pid}`;
const WEEKDAYS = [1, 2, 3, 4, 5];
const DAY = 86_400_000;

let owner: OrganizationContext;
let n = 0;

type Who = CustomerContext & SignedInCustomer;

beforeAll(async () => {
    const org = await prisma.organization.create({
        data: { name: "Ironworks", slug: tag },
    });
    const user = await prisma.user.create({
        data: { email: `${tag}@example.com` },
    });
    owner = { organizationId: org.id, userId: user.id, role: "OWNER" };
    await prisma.businessProfile.create({
        data: { organizationId: org.id, timezone: "UTC" },
    });
});

afterEach(async () => {
    const where = { organizationId: owner.organizationId };
    await prisma.businessClosure.deleteMany({ where });
    await prisma.batchSettings.deleteMany({ where });
});

/** A class of its own, with the business's times at 6:30 on `days`. */
async function classWith(days: number[]): Promise<string> {
    n += 1;
    const service = await prisma.service.create({
        data: {
            organizationId: owner.organizationId,
            name: `Class ${n}`,
            durationMinutes: 60,
            capacity: 12,
            timezone: "UTC",
            availabilityRules: {
                create: days.map((dayOfWeek) => ({
                    organizationId: owner.organizationId,
                    dayOfWeek,
                    startMinute: 390,
                    endMinute: 450,
                })),
            },
        },
    });
    return service.id;
}

function make(serviceId: string, over: object = {}) {
    return batches.create(owner, {
        serviceId,
        name: "Morning",
        days: WEEKDAYS,
        startMinute: 390,
        places: 12,
        ...over,
    });
}

/** Signed in by email, or by phone alone (DEC-196). */
async function customer(phoneOnly = false): Promise<Who> {
    n += 1;
    const email = `${tag}-${n}@example.com`;
    const organizationId = owner.organizationId;
    const contact = await prisma.contact.create({
        data: { organizationId, email, firstName: "Kabir" },
    });
    const account = await prisma.customerAccount.create({
        data: {
            organizationId,
            contactId: contact.id,
            ...(phoneOnly
                ? {
                      phoneE164: `+9198${String(process.pid).padStart(5, "0").slice(-5)}${String(n).padStart(3, "0")}`,
                      phoneVerifiedAt: new Date(),
                  }
                : { email, emailVerifiedAt: new Date() }),
        },
    });
    return {
        organizationId,
        siteId: "",
        sessionId: "",
        accountId: account.id,
        contactId: contact.id,
    };
}

/** An unlimited membership that includes every class. */
async function membership(who: { contactId: string }): Promise<string> {
    n += 1;
    const organizationId = owner.organizationId;
    const plan = await prisma.subscriptionPlan.create({
        data: {
            organizationId,
            name: `Plan ${n}`,
            price: "2500",
            currency: "INR",
            interval: "MONTH",
            classAccess: "ALL",
        },
    });
    const now = new Date();
    const sub = await prisma.customerSubscription.create({
        data: {
            organizationId,
            planId: plan.id,
            contactId: who.contactId,
            price: "2500",
            currency: "INR",
            interval: "MONTH",
            timezone: "UTC",
            anchorAt: now,
            currentPeriodStart: now,
            currentPeriodEnd: new Date(now.getTime() + 30 * DAY),
        },
    });
    return sub.id;
}

/** A ten-class pack for one class. */
async function pack(who: { contactId: string }, serviceId: string) {
    n += 1;
    const organizationId = owner.organizationId;
    const kind = await prisma.classPack.create({
        data: {
            organizationId,
            name: `Pack ${n}`,
            credits: 10,
            validityDays: 90,
            price: "3000",
            currency: "INR",
            services: { create: { serviceId, organizationId } },
        },
    });
    const bought = await prisma.packPurchase.create({
        data: {
            organizationId,
            packId: kind.id,
            contactId: who.contactId,
            credits: 10,
            price: "3000",
            currency: "INR",
            expiresAt: new Date(Date.now() + 90 * DAY),
        },
    });
    return bought.id;
}

/** Classes of a pack still spent. */
const spent = (purchaseId: string) =>
    prisma.packRedemption.count({ where: { purchaseId, reversedAt: null } });

/** Someone in a batch, paying with a pack. */
async function joinWithPack(batch: { id: string; serviceId: string }) {
    const who = await customer();
    const creditId = await pack(who, batch.serviceId);
    await member.join(
        who,
        batch.id,
        { days: [1], startsOn: ymd(at(1)), pay: "PACK", creditId },
        false,
    );
    const e = await prisma.batchEnrollment.findFirstOrThrow({
        where: { batchId: batch.id, contactId: who.contactId },
    });
    return { who, purchase: creditId, id: e.id };
}

const endMembership = (id: string) =>
    prisma.customerSubscription.update({
        where: { id },
        data: { status: "CANCELLED", cancelledAt: new Date() },
    });

/** Run what a freed place queued. */
async function runOffers(batchId: string) {
    for (const job of await jobs(BATCH_OFFER_TYPE, "batchId", batchId)) {
        await new BatchOfferHandler().handle(job);
    }
}

/** 6:30 UTC on next week's `day` (1 Monday … 5 Friday), `weeks` on. */
function at(day: number, weeks = 1): Date {
    const d = new Date();
    d.setUTCHours(6, 30, 0, 0);
    d.setUTCDate(d.getUTCDate() + ((1 - d.getUTCDay() + 7) % 7 || 7) + day - 1);
    d.setUTCDate(d.getUTCDate() + (weeks - 1) * 7);
    return d;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

async function join(batchId: string, days: number[], waitlist = false) {
    const who = await customer();
    const sub = await membership(who);
    const result = await member.join(
        who,
        batchId,
        { days, startsOn: ymd(at(1)), pay: "MEMBERSHIP", creditId: sub },
        waitlist,
    );
    const place = await prisma.batchEnrollment.findFirstOrThrow({
        where: { batchId, contactId: who.contactId },
    });
    return { who, sub, result, id: place.id };
}

const place = (id: string) =>
    prisma.batchEnrollment.findUniqueOrThrow({ where: { id } });

/** The days a member's classes are booked on, in date order. */
async function bookedDays(id: string): Promise<number[]> {
    const rows = await prisma.booking.findMany({
        where: { batchEnrollmentId: id, status: "CONFIRMED" },
        orderBy: { startAt: "asc" },
    });
    return rows.map((b) => b.startAt.getUTCDay());
}

/** Next week's 6:30 starts the booking page offers, as days. */
async function offeredDays(serviceId: string): Promise<number[]> {
    const from = at(1);
    from.setUTCHours(0);
    const slots = await online.publicAvailability(
        serviceId,
        from.toISOString(),
        new Date(from.getTime() + 6 * DAY).toISOString(),
    );
    return slots.map((s) => s.startAt.getUTCDay());
}

function jobs(type: string, key: string, equals: string) {
    return prisma.job.findMany({
        where: {
            organizationId: owner.organizationId,
            type,
            payload: { path: [key], equals },
        },
    });
}

const kinds = async (enrollmentId: string) =>
    (await jobs("customer.notify", "batchEnrollmentId", enrollmentId)).map(
        (j) => (j.payload as { kind: string }).kind,
    );

describe("telling people a batch's class is off", () => {
    it("tells them when the business cancels it, and once when they leave", async () => {
        const batch = await make(await classWith(WEEKDAYS));
        const { who, id } = await join(batch.id, [1, 3]);
        const [first] = await prisma.booking.findMany({
            where: { batchEnrollmentId: id },
            orderBy: { startAt: "asc" },
        });
        await bookings.cancelBooking(owner, first.id, new Date(), {
            returnCredit: true,
            closesClass: true,
        });
        expect(
            await jobs("booking.notify", "bookingId", first.id),
        ).toHaveLength(1);

        await member.leave(who, batch.id);
        const later = await prisma.booking.findMany({
            where: {
                batchEnrollmentId: id,
                status: "CANCELLED",
                id: { not: first.id },
            },
        });
        expect(later.length).toBeGreaterThan(0);
        for (const b of later) {
            expect(await jobs("booking.notify", "bookingId", b.id)).toEqual([]);
        }
        expect(await kinds(id)).toEqual(["BATCH_LEFT"]);
    });
});

describe("one booking per key, for whoever made it", () => {
    const body = (key: string) => ({
        startAt: at(2).toISOString(),
        idempotencyKey: key,
    });

    it("never hands it to somebody else, phone-only accounts included", async () => {
        const serviceId = await classWith(WEEKDAYS);
        const [a, b] = [await customer(true), await customer(true)];
        const book = (who: Who) =>
            online.bookOnline(
                serviceId,
                body("shared"),
                undefined,
                new Date(),
                who,
            );
        const made = await book(a);
        await expect(book(b)).rejects.toBeInstanceOf(ConflictException);
        // Their own retry still gets it back.
        expect((await book(a)).booking.id).toBe(made.booking.id);
    });

    it("never reads a cancelled booking back as booked", async () => {
        const serviceId = await classWith(WEEKDAYS);
        const who = await customer();
        const book = () =>
            online.bookOnline(
                serviceId,
                body("again"),
                undefined,
                new Date(),
                who,
            );
        const { booking } = await book();
        await prisma.booking.update({
            where: { id: booking.id },
            data: { status: "CANCELLED", cancelledAt: new Date() },
        });
        await expect(book()).rejects.toBeInstanceOf(ConflictException);
    });
});

describe("days nobody can come", () => {
    it("books no class while the business is closed or the coach is off", async () => {
        const coach = await prisma.staffMember.create({
            data: { organizationId: owner.organizationId, name: "Priya" },
        });
        const off = (d: Date) => ({
            organizationId: owner.organizationId,
            startAt: new Date(d.getTime() - 3_600_000),
            endAt: new Date(d.getTime() + 7_200_000),
        });
        await prisma.businessClosure.create({ data: off(at(1)) });
        await prisma.staffTimeOff.create({
            data: { ...off(at(2)), staffId: coach.id },
        });
        const batch = await make(await classWith(WEEKDAYS), {
            staffId: coach.id,
        });
        const { id, result } = await join(batch.id, [1, 2, 3]);
        const starts = (
            await prisma.booking.findMany({ where: { batchEnrollmentId: id } })
        ).map((b) => b.startAt.toISOString());
        expect(starts).toContain(at(3).toISOString());
        expect(starts).not.toContain(at(1).toISOString());
        expect(starts).not.toContain(at(2).toISOString());
        // And the member is told which days have no class.
        expect(result.closed).toEqual([
            at(1).toISOString(),
            at(2).toISOString(),
        ]);
    });
});

describe("what a place is paid with", () => {
    it("moves to the member's new membership when the old one ended", async () => {
        const batch = await make(await classWith(WEEKDAYS));
        const { who, sub, id } = await join(batch.id, [1]);
        await prisma.customerSubscription.update({
            where: { id: sub },
            data: { status: "CANCELLED", cancelledAt: new Date() },
        });
        const later = new Date(Date.now() + 14 * DAY);

        // None to use yet: nothing is booked, and both sides can see why.
        expect((await bookEnrollment(id, later)).booked).toBe(0);
        const [mine] = (await member.standing(who)).batches.filter(
            (b) => b.batchId === batch.id,
        );
        expect(mine.joined).toMatchObject({ needsCredit: true });
        expect((await batches.detail(owner, batch.id)).joined).toMatchObject([
            { id, needsCredit: true },
        ]);

        const renewed = await membership(who);
        expect((await bookEnrollment(id, later)).booked).toBeGreaterThan(0);
        expect((await place(id)).subscriptionId).toBe(renewed);
        expect((await batches.detail(owner, batch.id)).joined).toMatchObject([
            { id, needsCredit: false },
        ]);
    });

    it("leaves a paused membership's place as it is", async () => {
        const batch = await make(await classWith(WEEKDAYS));
        const { who, sub, id } = await join(batch.id, [1]);
        await prisma.customerSubscription.update({
            where: { id: sub },
            data: { status: "PAUSED" },
        });
        await membership(who);
        await bookEnrollment(id, new Date(Date.now() + 14 * DAY));
        expect((await place(id)).subscriptionId).toBe(sub);
    });
});

describe("a batch's times", () => {
    it("stop with it when it made them; the business's own stay", async () => {
        // The class ran on Monday and Tuesday; the batch added the rest.
        const serviceId = await classWith([1, 2]);
        const batch = await make(serviceId);
        const { id } = await join(batch.id, [1, 5]);
        const before = await bookedDays(id);
        expect(await offeredDays(serviceId)).toEqual(WEEKDAYS);

        const stopped = await batches.stop(owner, batch.id);
        expect(stopped.days).toEqual(WEEKDAYS);
        expect(await offeredDays(serviceId)).toEqual([1, 2]);
        // Nobody's booked class went.
        expect(await bookedDays(id)).toEqual(before);

        const back = await batches.resume(owner, batch.id);
        expect(back.days).toEqual(WEEKDAYS);
        expect(await offeredDays(serviceId)).toEqual(WEEKDAYS);
    });

    it("stops a removed day the batch made, and keeps one it didn't", async () => {
        const serviceId = await classWith([1, 2]);
        const batch = await make(serviceId);
        await batches.update(owner, batch.id, { days: [3, 4] });
        expect(await offeredDays(serviceId)).toEqual([1, 2, 3, 4]);
    });

    it("lists each time once when a batch is made again", async () => {
        const serviceId = await classWith([1]);
        const first = await make(serviceId);
        await batches.stop(owner, first.id);
        const second = await make(serviceId);
        expect(await offeredDays(serviceId)).toEqual(WEEKDAYS);
        // Both running at one time still offers it once.
        await batches.resume(owner, first.id);
        expect(await offeredDays(serviceId)).toEqual(WEEKDAYS);
        await batches.stop(owner, second.id);
        expect(await offeredDays(serviceId)).toEqual(WEEKDAYS);
    });

    it("keep their batch when the class's hours are saved again", async () => {
        const serviceId = await classWith([1]);
        const batch = await make(serviceId);
        const rules = await bookings.listRules(owner, serviceId);
        await bookings.replaceRules(
            owner,
            serviceId,
            rules.map(({ dayOfWeek, startMinute, endMinute }) => ({
                dayOfWeek,
                startMinute,
                endMinute,
            })),
        );
        const [row] = (await batches.list(owner)).batches.filter(
            (b) => b.id === batch.id,
        );
        expect(row.days).toEqual(WEEKDAYS);
        await batches.stop(owner, batch.id);
        expect(await offeredDays(serviceId)).toEqual([1]);
    });
});

describe("a day added or removed", () => {
    it("drops from new bookings, and is never added without their say", async () => {
        const batch = await make(await classWith(WEEKDAYS), { days: [1, 2] });
        const { id } = await join(batch.id, [1, 2]);
        const before = await prisma.booking.count({
            where: { batchEnrollmentId: id },
        });
        await batches.update(owner, batch.id, { days: [1, 3] });
        // What was booked stays.
        expect(
            await prisma.booking.count({
                where: { batchEnrollmentId: id, status: "CONFIRMED" },
            }),
        ).toBe(before);
        await prisma.booking.deleteMany({ where: { batchEnrollmentId: id } });
        await bookEnrollment(id);
        expect([...new Set(await bookedDays(id))]).toEqual([1]);
    });
});

describe("single classes off", () => {
    const one = (serviceId: string, who: Who) =>
        online.bookOnline(
            serviceId,
            { startAt: at(2).toISOString() },
            undefined,
            new Date(),
            who,
        );

    it("keeps a batch's times off the site, while the desk still books them", async () => {
        const serviceId = await classWith([2]);
        const batch = await make(serviceId, {
            days: [2],
            openForSingles: false,
        });
        expect(await offeredDays(serviceId)).toEqual([]);
        const who = await customer();
        await expect(one(serviceId, who)).rejects.toMatchObject({
            status: 400,
        });
        await expect(
            bookings.bookByHand(owner, serviceId, {
                startAt: at(2).toISOString(),
                contactId: who.contactId,
            }),
        ).resolves.toBeDefined();

        await batches.update(owner, batch.id, { openForSingles: true });
        expect(await offeredDays(serviceId)).toEqual([2]);
        // The business's own switch closes every batch's times.
        await batches.updateSettings(owner, { singlesFill: false });
        expect(await offeredDays(serviceId)).toEqual([]);
    });
});

describe("a join that waits for a yes", () => {
    it("tells the team, then the member either way", async () => {
        const batch = await make(await classWith(WEEKDAYS), { approval: true });
        const [yes, no] = [
            await join(batch.id, [1]),
            await join(batch.id, [1]),
        ];
        expect(yes.result.status).toBe("PENDING");
        expect(await jobs("team.alert", "enrollmentId", yes.id)).toHaveLength(
            1,
        );
        expect(await kinds(yes.id)).toEqual([]);

        await batches.decide(owner, batch.id, yes.id, true);
        await batches.decide(owner, batch.id, no.id, false);
        expect(await kinds(yes.id)).toEqual(["BATCH_JOIN_APPROVED"]);
        expect(await kinds(no.id)).toEqual(["BATCH_JOIN_DECLINED"]);
        // A second press finds nothing left to answer.
        await expect(
            batches.decide(owner, batch.id, no.id, false),
        ).rejects.toBeInstanceOf(NotFoundException);
    });

    it.each(["AUTO", "OFFER"])(
        "asks for it from the waitlist too (%s)",
        async (freedPlace) => {
            const batch = await make(await classWith(WEEKDAYS), {
                places: 1,
                freedPlace,
            });
            const first = await join(batch.id, [1]);
            const next = await join(batch.id, [1], true);
            await batches.update(owner, batch.id, { approval: true });
            await member.leave(first.who, batch.id);
            if (freedPlace === "OFFER") {
                await member.take(next.who, batch.id);
            }
            expect((await place(next.id)).status).toBe("PENDING");
            expect(await bookedDays(next.id)).toEqual([]);
            expect(
                await jobs("team.alert", "enrollmentId", next.id),
            ).toHaveLength(1);
        },
    );
});

describe("a join waiting when the batch stops", () => {
    it("can be turned down, never approved", async () => {
        const batch = await make(await classWith(WEEKDAYS), { approval: true });
        const { id } = await join(batch.id, [1]);
        await batches.stop(owner, batch.id);
        await expect(
            batches.decide(owner, batch.id, id, true),
        ).rejects.toBeInstanceOf(ConflictException);
        expect((await place(id)).status).toBe("PENDING");
        expect(await kinds(id)).toEqual([]);
        await batches.decide(owner, batch.id, id, false);
        expect((await place(id)).status).toBe("ENDED");
    });
});

describe("taking someone out of a batch", () => {
    it("ends their place as leaving does, and fills it from the line", async () => {
        const batch = await make(await classWith(WEEKDAYS), {
            places: 1,
            freedPlace: "AUTO",
        });
        const { sub, id } = await join(batch.id, [1]);
        const next = await join(batch.id, [1], true);
        await endMembership(sub);

        await expect(
            batches.takeOut({ ...owner, role: "MEMBER" }, batch.id, id),
        ).rejects.toBeInstanceOf(ForbiddenException);
        // Someone waiting is not in it.
        await expect(
            batches.takeOut(owner, batch.id, next.id),
        ).rejects.toBeInstanceOf(NotFoundException);

        await batches.takeOut(owner, batch.id, id);
        expect(await place(id)).toMatchObject({ status: "ENDED" });
        expect(await bookedDays(id)).toEqual([]);
        expect(await kinds(id)).toEqual(["BATCH_LEFT"]);
        expect((await place(next.id)).status).toBe("ACTIVE");
        // Pressed twice, it happened once.
        await expect(
            batches.takeOut(owner, batch.id, id),
        ).rejects.toBeInstanceOf(NotFoundException);
        expect(await kinds(id)).toHaveLength(1);
    });

    it("gives every later class back to their pack, however late", async () => {
        await batches.updateSettings(owner, { aheadWeeks: 4, skipHours: 24 });
        const batch = await make(await classWith(WEEKDAYS));
        const { purchase, id } = await joinWithPack(batch);
        const before = await spent(purchase);
        // The Sunday night before the second Monday: past "free to skip".
        const now = new Date(at(1, 2).getTime() - 8 * 3_600_000);
        await batches.takeOut(owner, batch.id, id, now);
        const kept = await prisma.booking.count({
            where: { batchEnrollmentId: id, status: "CONFIRMED" },
        });
        expect(kept).toBe(1);
        expect(before).toBeGreaterThan(1);
        expect(await spent(purchase)).toBe(kept);
    });

    it("works for a place with none of its days left", async () => {
        const batch = await make(await classWith(WEEKDAYS), { days: [1, 2] });
        const { id } = await join(batch.id, [1]);
        await batches.update(owner, batch.id, { days: [2] });
        expect((await batches.detail(owner, batch.id)).joined).toMatchObject([
            { id, days: [], status: "ACTIVE" },
        ]);
        await batches.takeOut(owner, batch.id, id);
        expect((await place(id)).status).toBe("ENDED");
    });
});

describe("a batch's waitlist", () => {
    it("keeps its order when people leave it, and counts who is ahead", async () => {
        const batch = await make(await classWith(WEEKDAYS), { places: 1 });
        const first = await join(batch.id, [1]);
        const a = await join(batch.id, [1], true);
        const b = await join(batch.id, [1], true);
        const c = await join(batch.id, [1], true);
        expect(c.result.position).toBe(3);
        expect(await member.leave(a.who, batch.id)).toMatchObject({
            was: "WAITING",
        });
        await member.leave(b.who, batch.id);
        const d = await join(batch.id, [1], true);
        expect(d.result.position).toBe(2);
        const line = async (who: Who) =>
            (await member.standing(who)).batches.find(
                (x) => x.batchId === batch.id,
            )?.position;
        expect(await line(c.who)).toBe(1);
        expect(await line(d.who)).toBe(2);
        await member.leave(first.who, batch.id);
        expect((await place(c.id)).status).toBe("OFFERED");
        expect((await place(d.id)).status).toBe("WAITING");
        // The one offered a place is no longer ahead of anyone.
        expect(await line(d.who)).toBe(1);
    });
});

describe("a customer the business removes", () => {
    it("for privacy gives up their place, and is never booked again", async () => {
        const batch = await make(await classWith(WEEKDAYS), {
            places: 1,
            freedPlace: "AUTO",
        });
        const { who, purchase, id } = await joinWithPack(batch);
        const next = await join(batch.id, [1], true);
        await new PrivacyRemovalService().remove(owner, who.contactId);
        expect((await place(id)).status).toBe("ENDED");
        expect(await spent(purchase)).toBe(0);
        await runOffers(batch.id);
        expect((await place(next.id)).status).toBe("ACTIVE");
        // A place left live from before is skipped too.
        await prisma.batchEnrollment.update({
            where: { id },
            data: { status: "ACTIVE" },
        });
        const later = new Date(Date.now() + 14 * DAY);
        expect((await bookEnrollment(id, later)).booked).toBe(0);
    });

    it("by deleting them frees their place and their classes", async () => {
        const batch = await make(await classWith(WEEKDAYS), {
            places: 1,
            freedPlace: "AUTO",
        });
        const { who, id } = await join(batch.id, [1]);
        const next = await join(batch.id, [1], true);
        const theirs = (
            await prisma.booking.findMany({ where: { batchEnrollmentId: id } })
        ).map((b) => b.id);
        const gone = await new ContactsService().remove(owner, who.contactId);
        expect(gone.bookingsCancelled).toBe(theirs.length);
        expect(
            await prisma.booking.count({
                where: { id: { in: theirs }, status: "CONFIRMED" },
            }),
        ).toBe(0);
        await runOffers(batch.id);
        expect((await place(next.id)).status).toBe("ACTIVE");
    });
});

describe("the site's batches", () => {
    it("are only those of the site they are signed in on", async () => {
        const serviceId = await classWith(WEEKDAYS);
        const batch = await make(serviceId);
        const { who } = await join(batch.id, [1]);
        await prisma.service.update({
            where: { id: serviceId },
            data: { showOnBookingPage: false },
        });
        const ids = async (w: Who) =>
            (await member.standing(w)).batches.map((b) => b.batchId);
        await expect(join(batch.id, [1])).rejects.toBeInstanceOf(
            NotFoundException,
        );
        expect(await ids(await customer())).not.toContain(batch.id);
        // Someone already in it still sees their place.
        expect(await ids(who)).toContain(batch.id);
    });

    it("say whether a reminder goes the day before", async () => {
        await make(await classWith(WEEKDAYS));
        const site = await prisma.site.create({
            data: {
                organizationId: owner.organizationId,
                name: "Ironworks",
                slug: tag,
                subdomain: tag,
            },
        });
        const timetable = {
            staffPhotos: () => Promise.resolve(new Map()),
            read: () => Promise.resolve({ timezone: "UTC", sessions: [] }),
        } as unknown as PublicTimetableService;
        const read = () => member.publicRead(site.id, "t", timetable);
        expect(await read()).toMatchObject({ remindsDayBefore: false });
        await prisma.customerNoticeSetting.create({
            data: {
                organizationId: owner.organizationId,
                kind: "REMINDER_DAY_BEFORE",
                enabled: true,
            },
        });
        expect(await read()).toMatchObject({ remindsDayBefore: true });
        // A single class is free to cancel by the business's own rule.
        expect(await read()).toMatchObject({ freeCancelHours: null });
        await prisma.bookingRules.create({
            data: { organizationId: owner.organizationId, freeCancelHours: 4 },
        });
        expect(await read()).toMatchObject({ freeCancelHours: 4 });
        await prisma.bookingRules.deleteMany({
            where: { organizationId: owner.organizationId },
        });
    });
});

describe("two customers in one batch, merged", () => {
    it("keeps the stronger place, and gives the other to the next in line", async () => {
        const batch = await make(await classWith(WEEKDAYS), {
            places: 2,
            freedPlace: "AUTO",
        });
        const active = await join(batch.id, [1]);
        await join(batch.id, [1]);
        const waiting = await join(batch.id, [1], true);
        // The one kept was only waiting; the other holds the place.
        await new MergeService().merge(
            owner,
            waiting.who.contactId,
            active.who.contactId,
            { survivorId: waiting.who.contactId, accountConfirmed: true },
        );
        const theirs = await prisma.batchEnrollment.findMany({
            where: {
                batchId: batch.id,
                contactId: waiting.who.contactId,
                status: { not: "ENDED" },
            },
        });
        expect(theirs.map((e) => [e.id, e.status])).toEqual([
            [active.id, "ACTIVE"],
        ]);
    });

    it("frees the second of two places", async () => {
        const batch = await make(await classWith(WEEKDAYS), {
            places: 2,
            freedPlace: "AUTO",
        });
        const [a, b] = [await join(batch.id, [1]), await join(batch.id, [2])];
        const next = await join(batch.id, [3], true);
        await new MergeService().merge(
            owner,
            a.who.contactId,
            b.who.contactId,
            { survivorId: a.who.contactId, accountConfirmed: true },
        );
        expect((await place(a.id)).status).toBe("ACTIVE");
        expect((await place(b.id)).status).toBe("ENDED");
        for (const job of await jobs(BATCH_OFFER_TYPE, "batchId", batch.id)) {
            await new BatchOfferHandler().handle(job);
        }
        expect((await place(next.id)).status).toBe("ACTIVE");
    });

    it("keeps one class a day, and gives the other's credit back", async () => {
        const batch = await make(await classWith(WEEKDAYS));
        const a = await join(batch.id, [1]);
        const b = await joinWithPack(batch);
        const days = await bookedDays(a.id);
        expect(await spent(b.purchase)).toBe(days.length);
        await new MergeService().merge(
            owner,
            a.who.contactId,
            b.who.contactId,
            { survivorId: a.who.contactId, accountConfirmed: true },
        );
        expect(await bookedDays(a.id)).toEqual(days);
        expect(await bookedDays(b.id)).toEqual([]);
        expect(await spent(b.purchase)).toBe(0);
    });
});

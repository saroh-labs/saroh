/**
 * Batches and the unlimited-membership fix, against a real Postgres
 * (DEC-315): a plan that includes classes with no monthly limit is offered
 * and used; a plan with no class access is not; a capped plan from before
 * the setting is unchanged; a pack is still second. Owner and Admin make
 * batches and change their settings, Staff only read. Joining books real
 * classes, and the batch job run again books nothing twice, nor a day the
 * member skipped.
 *
 * Runs in the integration project (TEST_DATABASE_URL).
 */
import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import { giveBusinessDetails } from "../../../test/business-details";
import type { OrganizationContext } from "../../common/types/organization-context";
import type { SignedInCustomer } from "../bookings/public-bookings.service";
import { PublicBookingsService } from "../bookings/public-bookings.service";
import { FixedWindowRateLimiter } from "../bookings/rate-limiter";
import { ClassPacksService } from "../class-packs/class-packs.service";
import { InvoicesService } from "../invoices/invoices.service";
import type { CustomerContext } from "../site-accounts/customer-context.decorator";
import { bookEnrollment } from "./batch-book";
import { BATCH_OFFER_TYPE, placeFreed } from "./batch-offer";
import { BatchesService } from "./batches.service";
import { MemberBatchesService } from "./member-batches";

const batches = new BatchesService();
const member = new MemberBatchesService(new FixedWindowRateLimiter(1_000));
const packs = new ClassPacksService(new InvoicesService());
const publicBookings = new PublicBookingsService(
    new FixedWindowRateLimiter(1_000),
);

let owner: OrganizationContext;
let admin: OrganizationContext;
let staff: OrganizationContext;
let strength: string;
let people = 0;
let keys = 0;

const WEEKDAYS = [1, 2, 3, 4, 5];

beforeAll(async () => {
    const org = await prisma.organization.create({
        data: { name: "Ironworks", slug: `u4-batches-${process.pid}` },
    });
    const user = (tag: string) =>
        prisma.user.create({
            data: { email: `u4-${tag}-${process.pid}@example.com` },
        });
    const [o, a, s] = await Promise.all([user("o"), user("a"), user("s")]);
    owner = { organizationId: org.id, userId: o.id, role: "OWNER" };
    admin = { organizationId: org.id, userId: a.id, role: "ADMIN" };
    staff = { organizationId: org.id, userId: s.id, role: "MEMBER" };
    await prisma.businessProfile.create({
        data: { organizationId: org.id, timezone: "UTC" },
    });
    await giveBusinessDetails(org.id);
    strength = (
        await prisma.service.create({
            data: {
                organizationId: org.id,
                name: "Strength class",
                durationMinutes: 60,
                capacity: 12,
                priceCents: 50_000,
                currency: "INR",
                timezone: "UTC",
                availabilityRules: {
                    create: WEEKDAYS.map((dayOfWeek) => ({
                        organizationId: org.id,
                        dayOfWeek,
                        startMinute: 390,
                        endMinute: 450,
                    })),
                },
            },
        })
    ).id;
});

async function customer(): Promise<CustomerContext & SignedInCustomer> {
    people += 1;
    const email = `u4-person-${people}-${process.pid}@example.com`;
    const contact = await prisma.contact.create({
        data: {
            organizationId: owner.organizationId,
            email,
            firstName: "Kabir",
        },
    });
    const account = await prisma.customerAccount.create({
        data: {
            organizationId: owner.organizationId,
            contactId: contact.id,
            email,
            emailVerifiedAt: new Date(),
        },
    });
    return {
        organizationId: owner.organizationId,
        siteId: "",
        sessionId: "",
        accountId: account.id,
        contactId: contact.id,
    };
}

async function membership(
    who: { contactId: string },
    classes: number | null,
    classAccess: string | null,
) {
    const plan = await prisma.subscriptionPlan.create({
        data: {
            organizationId: owner.organizationId,
            name: `Plan ${people}`,
            price: "2500",
            currency: "INR",
            interval: "MONTH",
            classesPerMonth: classes,
            classAccess,
        },
    });
    const now = new Date();
    return prisma.customerSubscription.create({
        data: {
            organizationId: owner.organizationId,
            planId: plan.id,
            contactId: who.contactId,
            price: "2500",
            currency: "INR",
            interval: "MONTH",
            timezone: "UTC",
            anchorAt: now,
            currentPeriodStart: now,
            currentPeriodEnd: new Date(now.getTime() + 30 * 86_400_000),
            classesPerPeriod: classes,
            classesPerPeriodSetAt: now,
        },
    });
}

/** Next Monday at 6:30 UTC, `weeks` weeks on. */
function monday(weeks = 1): Date {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(
        d.getUTCDate() + ((1 - d.getUTCDay() + 7) % 7 || 7) + (weeks - 1) * 7,
    );
    d.setUTCMinutes(390);
    return d;
}

const credit = (who: SignedInCustomer) =>
    publicBookings.creditFor(who, strength, monday().toISOString());

describe("memberships that include classes (DEC-315)", () => {
    it("offers and uses an unlimited plan that includes classes", async () => {
        const who = await customer();
        const sub = await membership(who, null, "ALL");
        expect((await credit(who)).credit).toMatchObject({
            kind: "MEMBERSHIP",
            id: sub.id,
            left: null,
            allowance: null,
        });
        const booked = await publicBookings.bookOnline(
            strength,
            {
                startAt: monday().toISOString(),
                bookerEmail: "",
                idempotencyKey: `u4-${++keys}`,
                pay: "CREDIT",
                subscriptionId: sub.id,
            },
            undefined,
            new Date(),
            who,
        );
        const row = await prisma.booking.findUniqueOrThrow({
            where: { id: booked.booking.id },
        });
        expect(row.paidWith).toBe("MEMBERSHIP");
        expect(row.subscriptionId).toBe(sub.id);
    });

    it("never offers a plan with no class access", async () => {
        const who = await customer();
        await membership(who, 12, "NONE");
        expect((await credit(who)).credit).toBeNull();
    });

    it("leaves a capped plan from before the setting as it was", async () => {
        const who = await customer();
        await membership(who, 8, null);
        expect((await credit(who)).credit).toMatchObject({
            kind: "MEMBERSHIP",
            left: 8,
            allowance: 8,
        });
    });

    it("still offers a pack second", async () => {
        const who = await customer();
        await membership(who, 12, "NONE");
        const pack = await packs.createPack(owner, {
            name: "10 classes",
            credits: 10,
            validityDays: 90,
            price: "2000",
            currency: "INR",
            serviceIds: [strength],
        });
        const sold = await packs.sell(owner, pack.id, {
            contactId: who.contactId,
        });
        expect((await credit(who)).credit).toMatchObject({
            kind: "PACK",
            id: sold.id,
        });
        await membership(who, null, "ALL");
        expect((await credit(who)).credit).toMatchObject({
            kind: "MEMBERSHIP",
        });
    });
});

describe("who may make and change batches", () => {
    it("lets Staff read, and refuses them every write", async () => {
        await expect(batches.list(staff)).resolves.toMatchObject({
            canEdit: false,
        });
        await expect(
            batches.create(staff, {
                serviceId: strength,
                name: "Morning strength",
                days: WEEKDAYS,
                startMinute: 390,
                places: 12,
            }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        await expect(
            batches.updateSettings(staff, { approval: true }),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("shows Calendar only their own batches, and never an email", async () => {
        const org = owner.organizationId;
        const user = await prisma.user.create({
            data: { email: `u4-coach-${process.pid}@example.com` },
        });
        const membership = await prisma.membership.create({
            data: { organizationId: org, userId: user.id, role: "MEMBER" },
        });
        const [mine, other] = await Promise.all(
            ["Priya", "Ravi"].map((name) =>
                prisma.staffMember.create({
                    data: {
                        organizationId: org,
                        name,
                        ...(name === "Priya"
                            ? { membershipId: membership.id }
                            : {}),
                    },
                }),
            ),
        );
        const coach: OrganizationContext = {
            organizationId: org,
            userId: user.id,
            role: "MEMBER",
            roleKey: "calendar-only",
            actions: new Set(["booking:read", "booking:write"]),
        };
        // A class of its own, so no other test's bookings are at its time.
        const yoga = (
            await prisma.service.create({
                data: {
                    organizationId: org,
                    name: "Yoga class",
                    durationMinutes: 60,
                    capacity: 12,
                    timezone: "UTC",
                },
            })
        ).id;
        const batch = await batches.create(owner, {
            serviceId: yoga,
            name: "Coach batch",
            days: WEEKDAYS,
            startMinute: 390,
            places: 12,
            staffId: other.id,
        });
        const at = monday();
        at.setUTCHours(6, 30, 0, 0);
        for (const staffId of [mine.id, other.id]) {
            const contact = await prisma.contact.create({
                data: {
                    organizationId: org,
                    email: `u4-${staffId}@example.com`,
                },
            });
            await prisma.booking.create({
                data: {
                    organizationId: org,
                    serviceId: yoga,
                    staffId,
                    contactId: contact.id,
                    startAt: at,
                    endAt: new Date(at.getTime() + 3_600_000),
                    timezone: "UTC",
                    snapshot: {},
                },
            });
        }
        await expect(batches.detail(coach, batch.id)).rejects.toBeInstanceOf(
            NotFoundException,
        );
        const list = await batches.list(coach);
        expect(list.batches).toEqual([]);
        expect(list.staff.map((s) => s.id)).toEqual([mine.id]);
        // How busy someone else is isn't theirs to ask.
        await expect(
            batches.check(coach, {
                serviceId: yoga,
                days: WEEKDAYS,
                startMinute: 390,
                staffId: other.id,
            }),
        ).rejects.toBeInstanceOf(ForbiddenException);

        await batches.update(owner, batch.id, { staffId: mine.id });
        expect((await batches.list(coach)).batches).toHaveLength(1);
        const seen = await batches.detail(coach, batch.id);
        expect(seen.singles).toHaveLength(1);
        expect(seen.singles).toMatchObject([{ name: "Someone", email: null }]);
        const full = await batches.detail(owner, batch.id);
        expect(full.singles.map((b) => b.email).sort()).toEqual(
            [mine.id, other.id].map((id) => `u4-${id}@example.com`).sort(),
        );

        await prisma.booking.deleteMany({ where: { serviceId: yoga } });
        await batches.remove(owner, batch.id);
    });

    it("lets the owner make a batch and an admin change the settings", async () => {
        const made = await batches.create(owner, {
            serviceId: strength,
            name: "Morning strength",
            days: WEEKDAYS,
            startMinute: 390,
            places: 12,
        });
        expect(made.days).toEqual(WEEKDAYS);
        // The class's own times became the batch's, none added.
        expect(
            await prisma.availabilityRule.count({
                where: { serviceId: strength },
            }),
        ).toBe(5);
        const s = await batches.updateSettings(admin, { skipHours: 6 });
        expect(s.skipHours).toBe(6);
        await batches.updateSettings(admin, { skipHours: 12 });
        // Its short line: none at first, trimmed when said, gone when
        // blanked, refused when too long or from Staff.
        expect(made.description).toBeNull();
        const said = await batches.update(admin, made.id, {
            description: "  Five mornings, one crew.  ",
        });
        expect(said.description).toBe("Five mornings, one crew.");
        expect(
            (await prisma.classBatch.findUnique({ where: { id: made.id } }))
                ?.description,
        ).toBe("Five mornings, one crew.");
        await expect(
            batches.update(owner, made.id, { description: "x".repeat(141) }),
        ).rejects.toBeInstanceOf(BadRequestException);
        await expect(
            batches.update(staff, made.id, { description: "Mine" }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(
            (await batches.update(owner, made.id, { description: " " }))
                .description,
        ).toBeNull();
        await batches.remove(owner, made.id);
    });
});

describe("joining a batch and the batch job", () => {
    it("books the member's days ahead, and a second run books nothing twice", async () => {
        const batch = await batches.create(owner, {
            serviceId: strength,
            name: "Morning strength",
            days: WEEKDAYS,
            startMinute: 390,
            places: 12,
        });
        await prisma.service.update({
            where: { id: strength },
            data: { approveEachBooking: true },
        });
        const who = await customer();
        const sub = await membership(who, null, "ALL");
        const startsOn = monday().toISOString().slice(0, 10);
        const joined = await member.join(
            who,
            batch.id,
            { days: [1, 4], startsOn, pay: "MEMBERSHIP", creditId: sub.id },
            false,
        );
        expect(joined.status).toBe("ACTIVE");
        expect(joined.booked).toBeGreaterThanOrEqual(3);
        const e = await prisma.batchEnrollment.findFirstOrThrow({
            where: { batchId: batch.id, contactId: who.contactId },
        });
        const count = () =>
            prisma.booking.count({ where: { batchEnrollmentId: e.id } });
        const first = await count();

        expect((await bookEnrollment(e.id)).booked).toBe(0);
        expect(await count()).toBe(first);
        // Its days stand, though a single booking waits for an answer.
        expect(
            await prisma.booking.count({
                where: { batchEnrollmentId: e.id, status: "REQUESTED" },
            }),
        ).toBe(0);

        // A day they skip is never booked again.
        const one = await prisma.booking.findFirstOrThrow({
            where: { batchEnrollmentId: e.id },
            orderBy: { startAt: "desc" },
        });
        await prisma.booking.update({
            where: { id: one.id },
            data: { status: "CANCELLED", cancelledAt: new Date() },
        });
        expect((await bookEnrollment(e.id)).booked).toBe(0);
        await prisma.service.update({
            where: { id: strength },
            data: { approveEachBooking: false },
        });
    });

    it("refuses days past a capped membership, and puts a full batch's next on its line", async () => {
        const batch = await batches.create(owner, {
            serviceId: strength,
            name: "Small strength",
            days: WEEKDAYS,
            startMinute: 390,
            places: 1,
        });
        const capped = await customer();
        const sub = await membership(capped, 12, null);
        const startsOn = monday(2).toISOString().slice(0, 10);
        await expect(
            member.join(
                capped,
                batch.id,
                {
                    days: [1, 3, 5],
                    startsOn,
                    pay: "MEMBERSHIP",
                    creditId: sub.id,
                },
                false,
            ),
        ).rejects.toMatchObject({ response: { field: "days" } });
        await member.join(
            capped,
            batch.id,
            { days: [1, 4], startsOn, pay: "MEMBERSHIP", creditId: sub.id },
            false,
        );
        const next = await customer();
        const open = await membership(next, null, "ALL");
        const body = {
            days: [2],
            startsOn,
            pay: "MEMBERSHIP" as const,
            creditId: open.id,
        };
        await expect(
            member.join(next, batch.id, body, false),
        ).rejects.toMatchObject({
            response: { details: { reason: "batch-full" } },
        });
        await expect(
            member.join(next, batch.id, body, true),
        ).resolves.toMatchObject({
            status: "WAITING",
            position: 1,
        });
        // The first leaves: the place is emailed to the line's first and
        // held 12 hours (Recommended), with the next offer queued for then.
        const left = new Date();
        await member.leave(capped, batch.id, left);
        const theirs = await prisma.batchEnrollment.findFirstOrThrow({
            where: { batchId: batch.id, contactId: next.contactId },
        });
        expect(theirs.status).toBe("OFFERED");
        expect(theirs.offeredUntil!.getTime() - left.getTime()).toBe(
            12 * 3_600_000,
        );
        expect(
            await prisma.job.count({
                where: {
                    organizationId: owner.organizationId,
                    type: "customer.notify",
                    payload: { path: ["batchEnrollmentId"], equals: theirs.id },
                },
            }),
        ).toBe(1);
        expect(
            await prisma.job.count({
                where: {
                    type: BATCH_OFFER_TYPE,
                    payload: { path: ["batchId"], equals: batch.id },
                },
            }),
        ).toBe(1);
        // Held: nobody else can join, and the job run again offers nothing more.
        const late = await customer();
        const lateSub = await membership(late, null, "ALL");
        await expect(
            member.join(
                late,
                batch.id,
                { ...body, creditId: lateSub.id },
                false,
            ),
        ).rejects.toMatchObject({
            response: { details: { reason: "batch-full" } },
        });
        await placeFreed(batch.id);
        expect(
            await prisma.batchEnrollment.count({
                where: { batchId: batch.id, status: "OFFERED" },
            }),
        ).toBe(1);
        // They take it; pressing again books nothing twice.
        const taken = await member.take(next, batch.id);
        expect(taken.booked).toBeGreaterThanOrEqual(1);
        expect(await member.take(next, batch.id)).toEqual({
            booked: 0,
            status: "ACTIVE",
        });
        expect(
            (
                await prisma.batchEnrollment.findUniqueOrThrow({
                    where: { id: theirs.id },
                })
            ).status,
        ).toBe("ACTIVE");
    });

    it("an unanswered hold goes to the next in line when it ends", async () => {
        const batch = await batches.create(owner, {
            serviceId: strength,
            name: "Noon strength",
            days: WEEKDAYS,
            startMinute: 390,
            places: 1,
        });
        const startsOn = monday(2).toISOString().slice(0, 10);
        const join = async (waitlist: boolean) => {
            const who = await customer();
            const sub = await membership(who, null, "ALL");
            await member.join(
                who,
                batch.id,
                { days: [2], startsOn, pay: "MEMBERSHIP", creditId: sub.id },
                waitlist,
            );
            return who;
        };
        const first = await join(false);
        const second = await join(true);
        const third = await join(true);
        const now = new Date();
        await member.leave(first, batch.id, now);
        const status = async (who: { contactId: string }) =>
            (
                await prisma.batchEnrollment.findFirstOrThrow({
                    where: { batchId: batch.id, contactId: who.contactId },
                    orderBy: { createdAt: "desc" },
                })
            ).status;
        expect(await status(second)).toBe("OFFERED");
        // The batches.offer job at the hold's end.
        await placeFreed(batch.id, new Date(now.getTime() + 13 * 3_600_000));
        expect(await status(second)).toBe("ENDED");
        expect(await status(third)).toBe("OFFERED");
        await expect(
            member.take(
                second,
                batch.id,
                new Date(now.getTime() + 13 * 3_600_000),
            ),
        ).rejects.toBeInstanceOf(ConflictException);
    });

    it("adds the next straight away when the batch says so, and only Owner or Admin may say", async () => {
        const batch = await batches.create(owner, {
            serviceId: strength,
            name: "Evening strength",
            days: WEEKDAYS,
            startMinute: 390,
            places: 1,
        });
        await expect(
            batches.update(staff, batch.id, { freedPlace: "AUTO" }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        await batches.update(admin, batch.id, { freedPlace: "AUTO" });
        const startsOn = monday(2).toISOString().slice(0, 10);
        const join = async (waitlist: boolean) => {
            const who = await customer();
            const sub = await membership(who, null, "ALL");
            await member.join(
                who,
                batch.id,
                { days: [3], startsOn, pay: "MEMBERSHIP", creditId: sub.id },
                waitlist,
            );
            return who;
        };
        const first = await join(false);
        const next = await join(true);
        await member.leave(first, batch.id);
        const theirs = await prisma.batchEnrollment.findFirstOrThrow({
            where: { batchId: batch.id, contactId: next.contactId },
        });
        expect(theirs.status).toBe("ACTIVE");
        const settings = await batches.settings(staff);
        expect(settings.freedPlace).toBe("OFFER");
        expect(
            settings.batches.find((b) => b.id === batch.id)?.own.freedPlace,
        ).toBe("AUTO");
    });
});

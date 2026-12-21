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
import { ForbiddenException } from "@nestjs/common";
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
        // The first leaves: the line's first takes the place.
        await member.leave(capped, batch.id);
        const theirs = await prisma.batchEnrollment.findFirstOrThrow({
            where: { batchId: batch.id, contactId: next.contactId },
        });
        expect(theirs.status).toBe("ACTIVE");
    });
});

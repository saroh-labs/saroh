/**
 * QR check-in and visits (DEC-313) against a real Postgres: settings by
 * role, a member's scan (class marked, gym visit, once a day, not a
 * member, ended and flagged, an old poster), marking by hand under the
 * business's "Who can mark", Today and a person's visits.
 *
 * Runs in the integration project (TEST_DATABASE_URL).
 */
import { ConflictException, ForbiddenException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import * as email from "../../common/email";
import type { OrganizationContext } from "../../common/types/organization-context";
import { BookingsService } from "../bookings/bookings.service";
import { loadNotice, noticeSentence } from "../site-accounts/notices";
import {
    CHECK_IN_OWNER_TYPE,
    CheckInOwnerHandler,
    CheckInSummaryHandler,
    OWNER_EMAILS_A_DAY,
    SUMMARY_LINES,
} from "./check-in-notices";
import { CheckInService } from "./check-in.service";
import { scan, wayOf } from "./scan";

const checkIn = new CheckInService(new BookingsService());
const tag = `${process.pid}-${Date.now()}`;

let owner: OrganizationContext;
let staff: OrganizationContext;
let orgId: string;
let serviceId: string;
let key: string;
const people: Record<string, string> = {};

const NOW = new Date();
const mins = (m: number) => new Date(NOW.getTime() + m * 60_000);

beforeAll(async () => {
    const [ownerUser, staffUser] = await Promise.all(
        ["owner", "staff"].map((who) =>
            prisma.user.create({
                data: {
                    email: `checkin-${who}-${tag}@example.com`,
                    name: who === "owner" ? "Vikram" : "Kabir",
                },
            }),
        ),
    );
    const org = await prisma.organization.create({
        data: { name: "Ironworks", slug: `checkin-${tag}` },
    });
    orgId = org.id;
    await prisma.membership.createMany({
        data: [
            { organizationId: org.id, userId: ownerUser.id, role: "OWNER" },
            { organizationId: org.id, userId: staffUser.id, role: "MEMBER" },
        ],
    });
    owner = { organizationId: org.id, userId: ownerUser.id, role: "OWNER" };
    staff = { organizationId: org.id, userId: staffUser.id, role: "MEMBER" };
    serviceId = (
        await prisma.service.create({
            data: {
                organizationId: org.id,
                name: "Barbell basics",
                durationMinutes: 45,
                capacity: 8,
                timezone: "UTC",
            },
        })
    ).id;
    const plan = await prisma.subscriptionPlan.create({
        data: {
            organizationId: org.id,
            name: "Monthly",
            price: 1,
            currency: "INR",
            interval: "MONTH",
        },
    });
    for (const name of ["Ananya", "Aditya", "Arjun", "Neha"]) {
        people[name] = (
            await prisma.contact.create({
                data: {
                    organizationId: org.id,
                    firstName: name,
                    email: `${name.toLowerCase()}-${tag}@example.com`,
                },
            })
        ).id;
    }
    const sub = (contactId: string, status: string) =>
        prisma.customerSubscription.create({
            data: {
                organizationId: org.id,
                planId: plan.id,
                contactId,
                status,
                price: 1,
                currency: "INR",
                interval: "MONTH",
                timezone: "UTC",
                anchorAt: mins(-60 * 24 * 40),
                currentPeriodStart: mins(-60 * 24 * 10),
                currentPeriodEnd: mins(60 * 24 * 20),
                cancelledAt: status === "CANCELLED" ? mins(-60 * 24 * 9) : null,
            },
        });
    await sub(people.Ananya, "ACTIVE");
    await sub(people.Aditya, "ACTIVE");
    await sub(people.Arjun, "CANCELLED");
    key = (await checkIn.settings(owner)).posterKey;
});

const book = async (contact: string, startAt: Date) =>
    (
        await prisma.booking.create({
            data: {
                organizationId: orgId,
                serviceId,
                contactId: contact,
                startAt,
                endAt: new Date(startAt.getTime() + 45 * 60_000),
                timezone: "UTC",
                snapshot: {},
            },
        })
    ).id;

const person = async (name: string, status: string | null) => {
    const id = (
        await prisma.contact.create({
            data: {
                organizationId: orgId,
                firstName: name,
                email: `${name.toLowerCase()}-mail-${tag}@example.com`,
            },
        })
    ).id;
    if (status) {
        const plan = await prisma.subscriptionPlan.findFirstOrThrow({
            where: { organizationId: orgId },
        });
        await prisma.customerSubscription.create({
            data: {
                organizationId: orgId,
                planId: plan.id,
                contactId: id,
                status,
                price: 1,
                currency: "INR",
                interval: "MONTH",
                timezone: "UTC",
                anchorAt: mins(-60 * 24 * 40),
                currentPeriodStart: mins(-60 * 24 * 10),
                currentPeriodEnd: mins(60 * 24 * 20),
                cancelledAt: status === "CANCELLED" ? mins(-60 * 24 * 9) : null,
            },
        });
    }
    return { organizationId: orgId, contactId: id };
};

describe("settings", () => {
    it("the owner changes them; staff read them and are refused a change", async () => {
        const after = await checkIn.updateSettings(owner, { windowBefore: 90 });
        expect(after.windowBefore).toBe(90);
        expect((await checkIn.settings(staff)).canEdit).toBe(false);
        await expect(
            checkIn.updateSettings(staff, { windowBefore: 60 }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        await checkIn.updateSettings(owner, { windowBefore: 60 });
    });

    it("Print a new poster: owner only, old posters and the tablet link stop working (review M2)", async () => {
        const before = await checkIn.settings(owner);
        await expect(checkIn.newPoster(staff)).rejects.toBeInstanceOf(
            ForbiddenException,
        );
        const after = await checkIn.newPoster(owner);
        expect(after.posterKey).not.toBe(before.posterKey);
        expect(after.tabletKey).not.toBe(before.tabletKey);
        const s = { ...after, organizationId: orgId };
        expect(wayOf(s, { k: before.posterKey }, Date.now())).toBe("old");
        expect(wayOf(s, { k: after.posterKey }, Date.now())).toBe("QR");
        key = after.posterKey;
    });

    it("refuses the last way off", async () => {
        await expect(
            checkIn.updateSettings(owner, { poster: false, byHand: false }),
        ).rejects.toThrow("Keep at least one way on");
    });
});

describe("a member's scan", () => {
    it("marks a class in the window Came, then says Already in", async () => {
        const bookingId = await book(people.Ananya, mins(8));
        const who = { organizationId: orgId, contactId: people.Ananya };
        const preview = await scan(who, { k: key }, NOW, false);
        expect(preview).toMatchObject({ state: "class", class: { bookingId } });
        expect(
            await prisma.visit.count({ where: { contactId: people.Ananya } }),
        ).toBe(0);

        const done = await scan(who, { k: key }, NOW, true);
        expect(done.state).toBe("class");
        const booking = await prisma.booking.findUniqueOrThrow({
            where: { id: bookingId },
            include: { visit: true },
        });
        expect(booking.outcome).toBe("ATTENDED");
        expect(booking.visit).toMatchObject({
            how: "QR",
            markedByUserId: null,
        });

        expect((await scan(who, { k: key }, NOW, true)).state).toBe("already");
    });

    it("saves a gym visit with nothing booked, once a day", async () => {
        const who = { organizationId: orgId, contactId: people.Aditya };
        expect((await scan(who, { k: key }, NOW, true)).state).toBe("visit");
        expect((await scan(who, { k: key }, NOW, true)).state).toBe("already");
        expect(
            await prisma.visit.count({ where: { contactId: people.Aditya } }),
        ).toBe(1);
    });

    it("saves nothing for someone who was never a member", async () => {
        const who = { organizationId: orgId, contactId: people.Neha };
        expect((await scan(who, { k: key }, NOW, true)).state).toBe(
            "notmember",
        );
        expect(
            await prisma.visit.count({ where: { contactId: people.Neha } }),
        ).toBe(0);
    });

    it("lets an ended membership in and flags it, or stops it when the business says so", async () => {
        const who = { organizationId: orgId, contactId: people.Arjun };
        await checkIn.updateSettings(owner, { ended: "REFUSE" });
        expect((await scan(who, { k: key }, NOW, true)).state).toBe("refused");
        await checkIn.updateSettings(owner, { ended: "FLAG" });
        expect((await scan(who, { k: key }, NOW, true)).state).toBe("ended");
        const visit = await prisma.visit.findFirstOrThrow({
            where: { contactId: people.Arjun },
        });
        expect(visit.flag).toBe("ENDED_MEMBERSHIP");
        const today = await checkIn.today(owner, NOW);
        expect(today.notices.map((n) => n.contactId)).toContain(people.Arjun);
    });

    it("an old poster saves nothing", async () => {
        const who = { organizationId: orgId, contactId: people.Ananya };
        expect((await scan(who, { k: "not-the-key" }, NOW, true)).state).toBe(
            "old",
        );
    });
});

describe("marking by hand", () => {
    it("staff mark Came and undo it, and say who marked", async () => {
        const bookingId = await book(people.Aditya, mins(-30));
        await checkIn.mark(staff, bookingId, "ATTENDED", NOW);
        const visit = await prisma.visit.findUniqueOrThrow({
            where: { bookingId },
        });
        expect(visit).toMatchObject({
            how: "STAFF",
            markedByUserId: staff.userId,
        });
        await checkIn.mark(staff, bookingId, null, NOW);
        expect(await prisma.visit.count({ where: { bookingId } })).toBe(0);
    });

    it("refuses staff when only the owner and admins may mark", async () => {
        const bookingId = await book(people.Aditya, mins(-20));
        await checkIn.updateSettings(owner, { whoMarks: "ADMINS" });
        await expect(
            checkIn.mark(staff, bookingId, "ATTENDED", NOW),
        ).rejects.toBeInstanceOf(ForbiddenException);
        await expect(
            checkIn.checkInByHand(staff, { contactId: people.Neha }, NOW),
        ).rejects.toBeInstanceOf(ForbiddenException);
        await checkIn.mark(owner, bookingId, "ATTENDED", NOW);
        await checkIn.updateSettings(owner, { whoMarks: "STAFF" });
    });

    it("an unpaid hold or an unanswered request can't be checked in, by scan or by hand", async () => {
        const contactId = people.Aditya;
        for (const status of ["PENDING", "REQUESTED"]) {
            const id = await book(contactId, mins(5));
            await prisma.booking.update({
                where: { id },
                data: {
                    status,
                    // A hold meant for a membership still isn't settled.
                    paidWith: status === "PENDING" ? "MEMBERSHIP" : null,
                    snapshot: {
                        service: { priceCents: 60000, currency: "INR" },
                    },
                },
            });
            const seen = await scan(
                { organizationId: orgId, contactId },
                { k: key },
                NOW,
                false,
            );
            expect(seen.class?.bookingId).not.toBe(id);
            expect(seen.choices.map((c) => c.bookingId)).not.toContain(id);
            await expect(
                checkIn.mark(owner, id, "ATTENDED", NOW),
            ).rejects.toBeInstanceOf(ConflictException);
            await expect(
                checkIn.checkInByHand(owner, { contactId, bookingId: id }, NOW),
            ).rejects.toBeInstanceOf(ConflictException);
            // The booking page, Home and Ask AI go this way.
            await expect(
                new BookingsService().recordOutcome(owner, id, "ATTENDED", NOW),
            ).rejects.toBeInstanceOf(ConflictException);
            // Still on Today, said to be waiting so "Mark all" passes it by.
            const rows = (await checkIn.today(owner, NOW)).classes.flatMap(
                (c) => c.rows,
            );
            const row = rows.find((r) => r.bookingId === id);
            expect(row?.waiting).toBe(true);
            expect(row?.pay).toBe(
                status === "PENDING" ? "AWAITING_PAYMENT" : "PAYS_AT_VISIT",
            );
            await prisma.booking.delete({ where: { id } });
        }
    });

    it("Calendar only sees and marks their own bookings, and no gym visits", async () => {
        const user = await prisma.user.create({
            data: { email: `checkin-coach-${tag}@example.com` },
        });
        const membership = await prisma.membership.create({
            data: { organizationId: orgId, userId: user.id, role: "MEMBER" },
        });
        const me = await prisma.staffMember.create({
            data: {
                organizationId: orgId,
                name: "Priya",
                membershipId: membership.id,
            },
        });
        const coach: OrganizationContext = {
            organizationId: orgId,
            userId: user.id,
            role: "MEMBER",
            roleKey: "calendar-only",
            actions: new Set(["booking:read", "booking:write"]),
        };
        const mine = await book(people.Aditya, mins(-10));
        await prisma.booking.update({
            where: { id: mine },
            data: { staffId: me.id },
        });
        const theirs = await book(people.Neha, mins(-10));
        const nameless = await prisma.contact.create({
            data: {
                organizationId: orgId,
                email: `nameless-${tag}@example.com`,
            },
        });
        const unnamed = await book(nameless.id, mins(-10));
        await prisma.booking.update({
            where: { id: unnamed },
            data: { staffId: me.id, bookerName: null },
        });
        const walkIn = await checkIn.checkInByHand(
            owner,
            { contactId: people.Neha },
            NOW,
        );

        const today = await checkIn.today(coach, NOW);
        const rows = today.classes.flatMap((c) => c.rows);
        expect(rows.map((r) => r.bookingId).sort()).toEqual(
            [mine, unnamed].sort(),
        );
        expect(rows.find((r) => r.bookingId === unnamed)?.name).toBe("Someone");
        expect(today.visits).toEqual([]);

        const refused = [
            () => checkIn.mark(coach, theirs, "ATTENDED", NOW),
            () =>
                checkIn.checkInByHand(
                    coach,
                    { contactId: people.Neha, bookingId: theirs },
                    NOW,
                ),
            () => checkIn.checkInByHand(coach, { contactId: people.Neha }, NOW),
            () => checkIn.removeVisit(coach, walkIn.visitId ?? "", NOW),
        ];
        for (const call of refused) {
            await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
        }
        await expect(
            checkIn.mark(coach, mine, "ATTENDED", NOW),
        ).resolves.toMatchObject({ outcome: "ATTENDED" });

        await checkIn.removeVisit(owner, walkIn.visitId ?? "", NOW);
        await prisma.booking.deleteMany({
            where: { id: { in: [mine, theirs, unnamed] } },
        });
    });

    it("checks a walk-in in, and the visit is on their page", async () => {
        const made = await checkIn.checkInByHand(
            staff,
            { contactId: people.Neha },
            NOW,
        );
        expect(made.visitId).toBeTruthy();
        const visits = await checkIn.visitsOf(owner, people.Neha, false, NOW);
        expect(visits.total).toBe(1);
        expect(visits.lines[0]).toMatchObject({
            kind: "visit",
            by: "Kabir",
            state: "came",
        });
        await checkIn.removeVisit(staff, made.visitId ?? "", NOW);
        expect(
            (await checkIn.visitsOf(owner, people.Neha, false, NOW)).total,
        ).toBe(0);
    });
});

describe("a class already paid for", () => {
    const paid = async (contactId: string, data: object = {}) => {
        const id = await book(contactId, mins(6));
        await prisma.booking.update({
            where: { id },
            data: {
                paidWith: "PAID",
                snapshot: { service: { priceCents: 60000, currency: "INR" } },
                ...data,
            },
        });
        return id;
    };
    const flagOf = async (bookingId: string) =>
        (await prisma.visit.findUniqueOrThrow({ where: { bookingId } })).flag;
    /** A pack of one class, spent on this booking: nothing left on it. */
    const onLastClass = async (contactId: string, bookingId: string) => {
        const pack = await prisma.classPack.create({
            data: {
                organizationId: orgId,
                name: "Drop-in",
                credits: 1,
                validityDays: 30,
                price: 1,
                currency: "INR",
            },
        });
        const purchase = await prisma.packPurchase.create({
            data: {
                organizationId: orgId,
                packId: pack.id,
                contactId,
                credits: 1,
                price: 1,
                currency: "INR",
                expiresAt: mins(60 * 24 * 20),
            },
        });
        await prisma.packRedemption.create({
            data: {
                organizationId: orgId,
                purchaseId: purchase.id,
                bookingId,
            },
        });
        await prisma.booking.update({
            where: { id: bookingId },
            data: { paidWith: "PACK" },
        });
    };

    afterEach(() => checkIn.updateSettings(owner, { ended: "FLAG" }));

    it("is let in by scan, unflagged, though the plan has ended", async () => {
        await checkIn.updateSettings(owner, { ended: "REFUSE" });
        const money = await person("Paid", "CANCELLED");
        const first = await paid(money.contactId);
        expect((await scan(money, { k: key }, NOW, true)).state).toBe("class");
        expect(await flagOf(first)).toBeNull();

        const last = await person("Lastclass", null);
        const second = await paid(last.contactId);
        await onLastClass(last.contactId, second);
        expect((await scan(last, { k: key }, NOW, true)).state).toBe("class");
        expect(await flagOf(second)).toBeNull();

        // Not paid for yet: the business's rule still decides.
        const owes = await person("Owes", "CANCELLED");
        await paid(owes.contactId, { paidWith: "DESK" });
        expect((await scan(owes, { k: key }, NOW, true)).state).toBe("refused");
    });

    it("is not flagged by hand either; one still owed is", async () => {
        const money = await person("Handpaid", "CANCELLED");
        const first = await paid(money.contactId);
        await checkIn.checkInByHand(
            staff,
            { contactId: money.contactId, bookingId: first },
            NOW,
        );
        expect(await flagOf(first)).toBeNull();
        const rows = (await checkIn.today(owner, NOW)).classes.flatMap(
            (c) => c.rows,
        );
        expect(rows.find((r) => r.bookingId === first)).toMatchObject({
            flagged: false,
            warn: null,
        });

        const owes = await person("Handowes", "CANCELLED");
        const second = await paid(owes.contactId, { paidWith: "DESK" });
        await checkIn.checkInByHand(
            staff,
            { contactId: owes.contactId, bookingId: second },
            NOW,
        );
        expect(await flagOf(second)).toBe("ENDED_MEMBERSHIP");
    });

    it("Today's notice goes once they renew", async () => {
        const who = await person("Renewer", "CANCELLED");
        await scan(who, { k: key }, NOW, true);
        const told = async () =>
            (await checkIn.today(owner, NOW)).notices.map((n) => n.contactId);
        expect(await told()).toContain(who.contactId);
        await prisma.customerSubscription.updateMany({
            where: { contactId: who.contactId },
            data: { status: "ACTIVE" },
        });
        expect(await told()).not.toContain(who.contactId);
        const row = (await checkIn.today(owner, NOW)).visits.find(
            (v) => v.contactId === who.contactId,
        );
        expect(row).toMatchObject({ flagged: false, warn: null });
    });
});

describe("a paused membership", () => {
    it("is told as paused, until when, and enters by the same rule as an ended one", async () => {
        const who = await person("Pausing", "PAUSED");
        const until = mins(60 * 24 * 5);
        await prisma.customerSubscription.updateMany({
            where: { contactId: who.contactId },
            data: { pausedAt: mins(-60 * 24), pausedUntil: until },
        });
        const standing = {
            kind: "PAUSED",
            name: "Monthly",
            until: until.toISOString(),
        };
        await checkIn.updateSettings(owner, { ended: "REFUSE" });
        expect(await scan(who, { k: key }, NOW, true)).toMatchObject({
            state: "refused",
            standing,
        });
        await checkIn.updateSettings(owner, { ended: "FLAG" });
        expect(await scan(who, { k: key }, NOW, true)).toMatchObject({
            state: "ended",
            standing,
        });
        const today = await checkIn.today(owner, NOW);
        expect(
            today.notices.find((n) => n.contactId === who.contactId),
        ).toMatchObject({
            plan: "Monthly",
            endedOn: null,
            paused: { until: until.toISOString() },
        });
    });
});

describe("Check someone in", () => {
    it("lists a booking nobody has marked yet", async () => {
        const who = await person("Unmarked", "ACTIVE");
        const bookingId = await book(who.contactId, mins(4));
        const seen = await checkIn.personOptions(owner, who.contactId, NOW);
        expect(seen.booked.map((b) => b.bookingId)).toEqual([bookingId]);
    });

    it("saves one gym visit when two staff press at once", async () => {
        const who = await person("Twice", "ACTIVE");
        const pressed = await Promise.allSettled([
            checkIn.checkInByHand(owner, { contactId: who.contactId }, NOW),
            checkIn.checkInByHand(staff, { contactId: who.contactId }, NOW),
        ]);
        expect(pressed.map((p) => p.status).sort()).toEqual([
            "fulfilled",
            "rejected",
        ]);
        expect(
            await prisma.visit.count({ where: { contactId: who.contactId } }),
        ).toBe(1);
    });

    it("keeps Today's rule for another day: only the owner or an admin", async () => {
        const who = await person("Otherday", "ACTIVE");
        for (const days of [-2, 2]) {
            const bookingId = await book(who.contactId, mins(60 * 24 * days));
            const input = { contactId: who.contactId, bookingId };
            await expect(
                checkIn.checkInByHand(staff, input, NOW),
            ).rejects.toBeInstanceOf(ForbiddenException);
            await expect(
                checkIn.checkInByHand(owner, input, NOW),
            ).resolves.toMatchObject({ bookingId });
        }
        // Refused before anything is booked.
        const before = await prisma.booking.count({
            where: { contactId: who.contactId },
        });
        await expect(
            checkIn.checkInByHand(
                staff,
                {
                    contactId: who.contactId,
                    join: {
                        serviceId,
                        startAt: mins(60 * 24 * 2).toISOString(),
                    },
                },
                NOW,
            ),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(
            await prisma.booking.count({ where: { contactId: who.contactId } }),
        ).toBe(before);
    });

    it("Undo of a join cancels that booking and gives its class back, never an earlier booking", async () => {
        const spin = await classToday("Spin");
        const { startAt } = spin;
        const who = await person("Joiner", null);
        await packFor(who.contactId, spin.id);
        const made = await checkIn.checkInByHand(
            owner,
            {
                contactId: who.contactId,
                join: { serviceId: spin.id, startAt: startAt.toISOString() },
            },
            NOW,
        );
        const bookingId = made.bookingId ?? "";
        const live = () =>
            prisma.packRedemption.count({
                where: { bookingId, reversedAt: null },
            });
        expect(await live()).toBe(1);

        await checkIn.undoJoin(owner, bookingId, NOW);
        const after = await prisma.booking.findUniqueOrThrow({
            where: { id: bookingId },
            include: { visit: true },
        });
        expect(after).toMatchObject({
            status: "CANCELLED",
            outcome: null,
            visit: null,
        });
        expect(await live()).toBe(0);

        const earlier = await book(who.contactId, mins(3));
        await checkIn.checkInByHand(
            owner,
            { contactId: who.contactId, bookingId: earlier },
            NOW,
        );
        await expect(
            checkIn.undoJoin(owner, earlier, NOW),
        ).rejects.toBeInstanceOf(ConflictException);
        expect(
            await prisma.booking.findUniqueOrThrow({ where: { id: earlier } }),
        ).toMatchObject({ status: "CONFIRMED", outcome: "ATTENDED" });
    });
});

/** A class of its own, open all day, and its next start today. */
async function classToday(name: string) {
    const minutes = 5;
    const { id } = await prisma.service.create({
        data: {
            organizationId: orgId,
            name,
            durationMinutes: minutes,
            capacity: 8,
            timezone: "UTC",
        },
    });
    await prisma.availabilityRule.createMany({
        data: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
            organizationId: orgId,
            serviceId: id,
            dayOfWeek,
            startMinute: 0,
            endMinute: 1440,
        })),
    });
    const step = minutes * 60_000;
    // On the service's own grid, which starts at midnight.
    const startAt = new Date(Math.ceil(Date.now() / step + 0.4) * step);
    return { id, startAt };
}

async function packFor(contactId: string, coveredId: string, credits = 10) {
    const pack = await prisma.classPack.create({
        data: {
            organizationId: orgId,
            name: "Ten classes",
            credits,
            validityDays: 60,
            price: 1,
            currency: "INR",
            services: {
                create: { serviceId: coveredId, organizationId: orgId },
            },
        },
    });
    return prisma.packPurchase.create({
        data: {
            organizationId: orgId,
            packId: pack.id,
            contactId,
            credits,
            price: 1,
            currency: "INR",
            expiresAt: mins(60 * 24 * 20),
        },
    });
}

/** A running membership that includes chosen classes, or has a month's limit. */
async function membershipFor(
    contactId: string,
    includes: string[],
    classesPerMonth: number | null = null,
) {
    const plan = await prisma.subscriptionPlan.create({
        data: {
            organizationId: orgId,
            name: "Classes plan",
            price: 1,
            currency: "INR",
            interval: "MONTH",
            classAccess: "CHOSEN",
            classesPerMonth,
            classAccessItems: {
                create: includes.map((id) => ({
                    serviceId: id,
                    organizationId: orgId,
                })),
            },
        },
    });
    return prisma.customerSubscription.create({
        data: {
            organizationId: orgId,
            planId: plan.id,
            contactId,
            status: "ACTIVE",
            price: 1,
            currency: "INR",
            interval: "MONTH",
            timezone: "UTC",
            anchorAt: mins(-60 * 24 * 10),
            currentPeriodStart: mins(-60 * 24 * 10),
            currentPeriodEnd: mins(60 * 24 * 20),
            classesPerPeriod: classesPerMonth,
            classesPerPeriodSetAt: mins(-60 * 24 * 10),
        },
    });
}

describe("joining a class at the desk", () => {
    /** The class as the sheet lists it: it needs someone booked on it. */
    async function sheetLine(
        ctx: OrganizationContext,
        contactId: string,
        spin: { id: string; startAt: Date },
    ) {
        const seen = await checkIn.personOptions(ctx, contactId, new Date());
        return seen.classes.find((c) => c.serviceId === spin.id);
    }
    async function listed(name: string) {
        const spin = await classToday(name);
        const other = await person(`${name}Other`, null);
        await prisma.booking.create({
            data: {
                organizationId: orgId,
                serviceId: spin.id,
                contactId: other.contactId,
                startAt: spin.startAt,
                endAt: new Date(spin.startAt.getTime() + 5 * 60_000),
                timezone: "UTC",
                snapshot: {},
            },
        });
        return spin;
    }
    const join = (
        ctx: OrganizationContext,
        contactId: string,
        spin: { id: string; startAt: Date },
        uses?: string,
    ) =>
        checkIn.checkInByHand(ctx, {
            contactId,
            join: {
                serviceId: spin.id,
                startAt: spin.startAt.toISOString(),
                uses,
            },
        });
    const bookingOf = (id: string | null) =>
        prisma.booking.findUniqueOrThrow({
            where: { id: id ?? "" },
            include: { packRedemption: true },
        });
    const count = (contactId: string) =>
        prisma.booking.count({ where: { contactId } });

    it("a membership that covers it pays, counted in its month, for staff too; Undo gives the class back", async () => {
        const spin = await listed("SpinMember");
        const later = await listed("SpinMember2");
        const who = await person("Memberonly", null);
        const sub = await membershipFor(who.contactId, [spin.id, later.id], 1);
        expect((await sheetLine(staff, who.contactId, spin))?.credit).toEqual(
            expect.objectContaining({
                kind: "MEMBERSHIP",
                id: sub.id,
                left: 1,
            }),
        );
        const made = await join(staff, who.contactId, spin, sub.id);
        expect(await bookingOf(made.bookingId)).toMatchObject({
            paidWith: "MEMBERSHIP",
            subscriptionId: sub.id,
            outcome: "ATTENDED",
            packRedemption: null,
        });
        // The month's one class is used: nothing covers the next.
        expect(
            (await sheetLine(staff, who.contactId, later))?.credit,
        ).toBeNull();
        await checkIn.undoJoin(staff, made.bookingId ?? "");
        expect(await bookingOf(made.bookingId)).toMatchObject({
            status: "CANCELLED",
            cancelledLate: false,
        });
        expect(
            (await sheetLine(staff, who.contactId, spin))?.credit,
        ).toMatchObject({ kind: "MEMBERSHIP", left: 1 });
    });

    it("a pack pays when that is all they have, and only for a role that may use packs", async () => {
        const spin = await listed("SpinPack");
        const who = await person("Packonly", null);
        const pack = await packFor(who.contactId, spin.id, 3);
        expect(await sheetLine(owner, who.contactId, spin)).toMatchObject({
            credit: { kind: "PACK", id: pack.id, left: 3 },
            refusal: null,
        });
        // Said in the sheet before the press, and nothing is booked.
        const line = await sheetLine(staff, who.contactId, spin);
        expect(line?.refusal).toBe(
            "Your role can't pay for bookings with class packs.",
        );
        await expect(join(staff, who.contactId, spin)).rejects.toThrow(
            line?.refusal ?? "",
        );
        expect(await count(who.contactId)).toBe(0);

        const made = await join(owner, who.contactId, spin, pack.id);
        const booked = await bookingOf(made.bookingId);
        expect(booked.paidWith).toBe("PACK");
        expect(booked.packRedemption).toMatchObject({
            purchaseId: pack.id,
            reversedAt: null,
        });
        await checkIn.undoJoin(owner, made.bookingId ?? "");
        expect(
            (await bookingOf(made.bookingId)).packRedemption?.reversedAt,
        ).not.toBeNull();
    });

    it("with both, the membership goes first; its month used up, the pack", async () => {
        const [spin, next] = [await listed("SpinBoth"), await listed("SpinB2")];
        const who = await person("Both", null);
        await packFor(who.contactId, spin.id);
        const second = await packFor(who.contactId, next.id);
        await membershipFor(who.contactId, [spin.id, next.id], 1);
        const made = await join(owner, who.contactId, spin);
        expect((await bookingOf(made.bookingId)).paidWith).toBe("MEMBERSHIP");
        expect(
            (await sheetLine(owner, who.contactId, next))?.credit,
        ).toMatchObject({ kind: "PACK", id: second.id });
    });

    it("nothing covers it: joins and is left to pay, never on a plan that leaves it out or is used up", async () => {
        const [spin, other] = [
            await listed("SpinNone"),
            await listed("SpinN2"),
        ];
        const who = await person("Leftout", null);
        await membershipFor(who.contactId, [other.id], 1);
        expect(await sheetLine(staff, who.contactId, spin)).toMatchObject({
            credit: null,
            refusal: null,
        });
        const made = await join(staff, who.contactId, spin, "none");
        expect(await bookingOf(made.bookingId)).toMatchObject({
            paidWith: null,
            subscriptionId: null,
            outcome: "ATTENDED",
        });
    });

    it("books nothing when what pays for it changed since the sheet was read", async () => {
        const spin = await listed("SpinChanged");
        const who = await person("Changed", null);
        const sub = await membershipFor(who.contactId, [spin.id], 1);
        await prisma.customerSubscription.update({
            where: { id: sub.id },
            data: { status: "CANCELLED" },
        });
        await expect(
            join(owner, who.contactId, spin, sub.id),
        ).rejects.toBeInstanceOf(ConflictException);
        expect(await count(who.contactId)).toBe(0);
    });

    it("credits set to Never: uses neither", async () => {
        const spin = await listed("SpinNever");
        const who = await person("Never", null);
        await packFor(who.contactId, spin.id);
        await membershipFor(who.contactId, [spin.id]);
        await checkIn.updateSettings(owner, { credits: "NEVER" });
        try {
            expect(
                (await sheetLine(staff, who.contactId, spin))?.credit,
            ).toBeNull();
            const made = await join(staff, who.contactId, spin, "none");
            expect(await bookingOf(made.bookingId)).toMatchObject({
                paidWith: null,
                packRedemption: null,
            });
        } finally {
            await checkIn.updateSettings(owner, { credits: "JOIN" });
        }
    });
});

describe("the poster's address", () => {
    it("is read by staff who can't read the web address settings", async () => {
        const slug = `checkin-${tag}`;
        expect((await checkIn.settings(staff)).site).toEqual({
            origin: `https://${slug}.saroh.app`,
            live: false,
        });
        expect((await checkIn.settings(staff)).canEdit).toBe(false);
    });
});

describe("the emails a check-in sends (Check-in settings)", () => {
    const jobs = (type: string) =>
        prisma.job.findMany({ where: { organizationId: orgId, type } });
    const visitOf = (contactId: string) =>
        prisma.visit.findFirstOrThrow({ where: { contactId } });
    const job = (type: string, payload: object) =>
        ({ id: "j", organizationId: orgId, type, payload }) as never;

    afterEach(async () => {
        jest.restoreAllMocks();
        await checkIn.updateSettings(owner, {
            memberEmail: "NONE",
            ownerNotice: "APP",
        });
    });

    it("emails the member only when something is wrong, or after every check-in", async () => {
        await checkIn.updateSettings(owner, { memberEmail: "WRONG" });
        const fine = await person("Ira", "ACTIVE");
        await scan(fine, { k: key }, NOW, true);
        const ended = await person("Kiran", "CANCELLED");
        await scan(ended, { k: key }, NOW, true);
        const told = (await jobs("customer.notify")).map(
            (j) => (j.payload as { eventKey: string }).eventKey,
        );
        expect(told).toContain(
            `check-in:${(await visitOf(ended.contactId)).id}`,
        );
        expect(told).not.toContain(
            `check-in:${(await visitOf(fine.contactId)).id}`,
        );

        await checkIn.updateSettings(owner, { memberEmail: "EVERY" });
        const every = await person("Rohan", "ACTIVE");
        await scan(every, { k: key }, NOW, true);
        const visit = await visitOf(every.contactId);
        expect(
            (await jobs("customer.notify")).map(
                (j) => (j.payload as { eventKey: string }).eventKey,
            ),
        ).toContain(`check-in:${visit.id}`);
        // The notice reads the visit again, in the business's words.
        const subject = await prisma.$transaction((tx) =>
            loadNotice(tx, orgId, {
                kind: "CHECK_IN",
                eventKey: `check-in:${visit.id}`,
                visitId: visit.id,
            }),
        );
        expect(subject?.contactId).toBe(every.contactId);
        expect(noticeSentence(subject!.vars)).toMatch(
            /^You checked in at Ironworks at /,
        );
    });

    it("a check-in staff make by hand emails nobody, even with both emails on (DEC-321)", async () => {
        await checkIn.updateSettings(owner, {
            memberEmail: "EVERY",
            ownerNotice: "EACH",
        });
        const ended = await person("Zoya", "CANCELLED");
        const before = {
            member: (await jobs("customer.notify")).length,
            owner: (await jobs(CHECK_IN_OWNER_TYPE)).length,
        };

        const made = await checkIn.checkInByHand(
            staff,
            { contactId: ended.contactId },
            NOW,
        );

        expect(made.visitId).toBeTruthy();
        expect((await jobs("customer.notify")).length).toBe(before.member);
        expect((await jobs(CHECK_IN_OWNER_TYPE)).length).toBe(before.owner);
    });

    it("emails the owner each time, once per visit", async () => {
        const sent = jest
            .spyOn(email, "sendTeamAlertEmail")
            .mockResolvedValue(undefined);
        await checkIn.updateSettings(owner, { ownerNotice: "EACH" });
        const ended = await person("Tara", "CANCELLED");
        await scan(ended, { k: key }, NOW, true);
        const visit = await visitOf(ended.contactId);
        const queued = (await jobs("check-in.owner")).filter(
            (j) => (j.payload as { visitId: string }).visitId === visit.id,
        );
        expect(queued).toHaveLength(1);
        const handler = new CheckInOwnerHandler();
        await handler.handle(job("check-in.owner", { visitId: visit.id }));
        await handler.handle(job("check-in.owner", { visitId: visit.id }));
        expect(sent).toHaveBeenCalledTimes(1);
        expect(sent.mock.calls[0]?.[0]).toBe(
            `checkin-owner-${tag}@example.com`,
        );
        expect(sent.mock.calls[0]?.[1].subject).toBe(
            "Tara checked in with an ended membership",
        );
    });

    it("says paused, never ended, for a paused membership", async () => {
        const sent = jest
            .spyOn(email, "sendTeamAlertEmail")
            .mockResolvedValue(undefined);
        await checkIn.updateSettings(owner, { ownerNotice: "EACH" });
        const who = await person("Pia", "PAUSED");
        await scan(who, { k: key }, NOW, true);
        const visit = await visitOf(who.contactId);
        await new CheckInOwnerHandler().handle(
            job("check-in.owner", { visitId: visit.id }),
        );
        expect(sent.mock.calls[0]?.[1]).toMatchObject({
            subject: "Pia checked in with a paused membership",
            body: expect.stringContaining("Their membership is paused"),
        });
        const subject = await prisma.$transaction((tx) =>
            loadNotice(tx, orgId, {
                kind: "CHECK_IN",
                eventKey: `check-in:${visit.id}`,
                visitId: visit.id,
            }),
        );
        expect(noticeSentence(subject!.vars)).toContain(
            "Your Monthly is paused. Resume it, or pay at the desk next time.",
        );
    });

    it("sends one evening email listing the day's, never listing one twice", async () => {
        const sent = jest
            .spyOn(email, "sendTeamAlertEmail")
            .mockResolvedValue(undefined);
        await checkIn.updateSettings(owner, { ownerNotice: "DAILY" });
        const a = await person("Uma", "CANCELLED");
        const b = await person("Veer", "CANCELLED");
        await scan(a, { k: key }, NOW, true);
        await scan(b, { k: key }, NOW, true);
        const waiting = (await jobs("check-in.summary")).filter(
            (j) => j.status === "PENDING",
        );
        expect(waiting).toHaveLength(1);
        expect(waiting[0]!.runAt.getTime()).toBeGreaterThanOrEqual(
            NOW.getTime(),
        );
        const handler = new CheckInSummaryHandler();
        await handler.handle(job("check-in.summary", {}));
        await handler.handle(job("check-in.summary", {}));
        expect(sent).toHaveBeenCalledTimes(1);
        expect(sent.mock.calls[0]?.[1].body).toMatch(/Uma at .*Veer at /);
        expect(sent.mock.calls[0]?.[1].body).not.toMatch(/Tara/);
    });

    it("caps the owner's each-time emails a day: the rest wait for one evening email (security review)", async () => {
        const sent = jest
            .spyOn(email, "sendTeamAlertEmail")
            .mockResolvedValue(undefined);
        await checkIn.updateSettings(owner, { ownerNotice: "EACH" });
        // No evening email has gone yet (an earlier test's has, later
        // than these visits).
        await prisma.checkInSettings.update({
            where: { organizationId: orgId },
            data: { summaryThrough: null },
        });
        // The day's each-time emails are already queued.
        await prisma.job.createMany({
            data: Array.from({ length: OWNER_EMAILS_A_DAY }, () => ({
                organizationId: orgId,
                type: CHECK_IN_OWNER_TYPE,
                payload: { visitId: "capped" },
                status: "DONE",
            })),
        });
        const late = await person("Wren", "CANCELLED");
        await scan(late, { k: key }, NOW, true);
        const visit = await visitOf(late.contactId);
        expect(
            (await jobs(CHECK_IN_OWNER_TYPE)).filter(
                (j) => (j.payload as { visitId: string }).visitId === visit.id,
            ),
        ).toEqual([]);
        // One evening email is queued, never straight away.
        const waiting = (await jobs("check-in.summary")).filter(
            (j) => j.status === "PENDING",
        );
        expect(waiting).toHaveLength(1);
        expect(waiting[0]!.runAt.getTime()).toBeGreaterThan(NOW.getTime());
        // A second one past the cap queues no second email.
        await scan(await person("Xavi", "CANCELLED"), { k: key }, NOW, true);
        expect(
            (await jobs("check-in.summary")).filter(
                (j) => j.status === "PENDING",
            ),
        ).toHaveLength(1);
        await new CheckInSummaryHandler().handle(job("check-in.summary", {}));
        expect(sent).toHaveBeenCalledTimes(1);
        expect(sent.mock.calls[0]?.[1].body).toMatch(/Wren at .*Xavi at /);
    });

    it("keeps last night's visits past the cap when today reaches it too", async () => {
        await checkIn.updateSettings(owner, { ownerNotice: "EACH" });
        // Queued last night after 8 pm, for this evening.
        const lastNight = new Date(NOW.getTime() - 26 * 60 * 60_000);
        await prisma.checkInSettings.update({
            where: { organizationId: orgId },
            data: { summaryThrough: lastNight },
        });
        await prisma.job.updateMany({
            where: { organizationId: orgId, type: "check-in.summary" },
            data: { status: "PENDING" },
        });
        await scan(await person("Yash", "CANCELLED"), { k: key }, NOW, true);
        expect(
            await prisma.checkInSettings.findUniqueOrThrow({
                where: { organizationId: orgId },
                select: { summaryThrough: true },
            }),
        ).toEqual({ summaryThrough: lastNight });
    });

    it("scans at the same moment can't go past the cap", async () => {
        await checkIn.updateSettings(owner, { ownerNotice: "EACH" });
        await prisma.job.deleteMany({ where: { organizationId: orgId } });
        await prisma.job.createMany({
            data: Array.from({ length: OWNER_EMAILS_A_DAY - 1 }, () => ({
                organizationId: orgId,
                type: CHECK_IN_OWNER_TYPE,
                payload: { visitId: "capped" },
                status: "DONE",
            })),
        });
        const four = await Promise.all(
            ["Abha", "Bela", "Chirag", "Dhruv"].map((name) =>
                person(name, "CANCELLED"),
            ),
        );
        await Promise.all(four.map((who) => scan(who, { k: key }, NOW, true)));
        expect(await jobs(CHECK_IN_OWNER_TYPE)).toHaveLength(
            OWNER_EMAILS_A_DAY,
        );
        expect(await jobs("check-in.summary")).toHaveLength(1);
    });

    it("names 50 visits in one evening email and counts the rest", async () => {
        const sent = jest
            .spyOn(email, "sendTeamAlertEmail")
            .mockResolvedValue(undefined);
        // The earlier tests' visits are told of already.
        await prisma.visit.updateMany({
            where: { organizationId: orgId },
            data: { ownerToldAt: new Date() },
        });
        const since = new Date(Date.now() - 60_000);
        await prisma.checkInSettings.update({
            where: { organizationId: orgId },
            data: { summaryThrough: since },
        });
        await prisma.visit.createMany({
            data: Array.from({ length: SUMMARY_LINES + 2 }, () => ({
                organizationId: orgId,
                contactId: people.Neha,
                at: new Date(since.getTime() + 1_000),
                how: "QR",
                flag: "ENDED_MEMBERSHIP",
            })),
        });
        await new CheckInSummaryHandler().handle(job("check-in.summary", {}));
        const body = sent.mock.calls[0]?.[1].body ?? "";
        expect(body.match(/Neha at /g)).toHaveLength(SUMMARY_LINES);
        expect(body).toContain(" and 2 more. Each visit");
    });
});

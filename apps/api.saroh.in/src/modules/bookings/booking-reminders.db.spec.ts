/**
 * Reminders before bookings (DEC-312, DEC-314) against a real Postgres:
 * Bookings › Reminders reads the Recommended defaults, an Owner changes
 * them (and the free-cancel rule) while a Member is refused; the sweep
 * queues one reminder per booking and stage and a second run adds
 * nothing; a reminder turned off queues nothing; the notice goes as an
 * email with Move and Cancel on the signed link; and the link opens only
 * its own booking on its own business's site. Runs in the integration
 * project, plain and with TEST_RLS=on.
 */
jest.mock("../../env", () => ({
    env: {
        ...jest.requireActual<typeof import("../../env")>("../../env").env,
        PAYMENTS_ENC_KEY:
            "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        NODE_ENV: "test",
        SITE_ACCOUNTS_CODE_SECRET: "test-site-code-secret",
    },
}));

import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { prisma, runInOrgContext } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { CommunicationsService } from "../communications/communications.service";
import { AccountBookingsService } from "../site-accounts/account-bookings.service";
import { signBookingLink } from "../site-accounts/booking-link";
import { BookingLinkService } from "../site-accounts/booking-link.service";
import { CUSTOMER_NOTIFY_TYPE } from "../site-accounts/customer-notify-queue";
import { CustomerNotifyService } from "../site-accounts/customer-notify.handler";
import { siteCodeSecret } from "../site-accounts/site-secrets";
import { queueDueReminders } from "./booking-remind.handler";
import { ReminderSettingsService } from "./reminder-settings.service";

const comms = new CommunicationsService();
const notify = new CustomerNotifyService(comms);
const settings = new ReminderSettingsService();
const links = new BookingLinkService(new AccountBookingsService());

const HOUR = 3_600_000;
let seq = 0;

/** A zone where it is about noon now, so the sending hours are open. */
function noonZone(now = new Date()): string {
    const offset = 12 - now.getUTCHours();
    return offset >= 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}

interface Business {
    owner: OrganizationContext;
    member: OrganizationContext;
    contactId: string;
    serviceId: string;
    zone: string;
}

async function business(): Promise<Business> {
    seq += 1;
    const org = await prisma.organization.create({
        data: { name: "Ironworks", slug: `remind-${process.pid}-${seq}` },
    });
    const owner: OrganizationContext = {
        organizationId: org.id,
        userId: "user_owner",
        role: "OWNER",
    };
    const member: OrganizationContext = {
        organizationId: org.id,
        userId: "user_member",
        role: "MEMBER",
    };
    const contact = await prisma.contact.create({
        data: {
            organizationId: org.id,
            email: "kabir@example.com",
            firstName: "Kabir",
            lastName: "Anand",
        },
    });
    await comms.connectProvider(owner, {
        channel: "EMAIL",
        provider: "RESEND",
        fromAddress: "hello@ironworks.example",
        credentials: { apiKey: "re_test_key" },
    });
    const zone = noonZone();
    const service = await prisma.service.create({
        data: {
            organizationId: org.id,
            name: "Morning strength",
            durationMinutes: 60,
            capacity: 10,
            timezone: zone,
        },
    });
    return {
        owner,
        member,
        contactId: contact.id,
        serviceId: service.id,
        zone,
    };
}

async function booking(b: Business, startsIn: number) {
    const startAt = new Date(Date.now() + startsIn);
    return prisma.booking.create({
        data: {
            organizationId: b.owner.organizationId,
            serviceId: b.serviceId,
            contactId: b.contactId,
            startAt,
            endAt: new Date(startAt.getTime() + HOUR),
            timezone: b.zone,
            status: "CONFIRMED",
            snapshot: {},
            bookerName: "Kabir Anand",
            freeCancelUntil: new Date(startAt.getTime() - 12 * HOUR),
            createdAt: new Date(Date.now() - 7 * 24 * HOUR),
        },
    });
}

async function turnOn(b: Business, kind: string) {
    await prisma.customerNoticeSetting.create({
        data: { organizationId: b.owner.organizationId, kind, enabled: true },
    });
}

const sweep = (b: Business) =>
    runInOrgContext(b.owner.organizationId, () =>
        prisma.$transaction((tx) =>
            queueDueReminders(tx, b.owner.organizationId, new Date()),
        ),
    );

describe("Bookings › Reminders settings", () => {
    it("reads the Recommended picks for a business that changed nothing", async () => {
        const b = await business();
        const view = await settings.read(b.owner);
        expect(view.settings).toMatchObject({
            links: "LINK",
            afterFreeCancel: "FREE_UP",
            dayBeforeChannel: "BOTH",
            fromHour: 7,
            untilHour: 21,
        });
        expect(view.canChange).toBe(true);
        expect(view.hasServices).toBe(true);
        expect(view.reminders).toEqual({ dayBefore: false, soon: false });
    });

    it("an Owner changes a choice and the free-cancel rule", async () => {
        const b = await business();
        const view = await settings.update(b.owner, {
            ownLine: " Bring a towel ",
            links: "CODE",
            freeCancelHours: 6,
        });
        expect(view.settings).toMatchObject({
            ownLine: "Bring a towel",
            links: "CODE",
        });
        expect(view.freeCancelHours).toBe(6);
        const audit = await prisma.auditEvent.findMany({
            where: {
                organizationId: b.owner.organizationId,
                action: "booking-rules.update",
            },
            select: { metadata: true },
        });
        const fields = audit.flatMap(
            (a) => (a.metadata as { fields?: string[] }).fields ?? [],
        );
        expect(fields).toEqual(
            expect.arrayContaining([
                "freeCancelHours",
                "reminder.links",
                "reminder.ownLine",
            ]),
        );
    });

    it("a Member reads them but is refused a change", async () => {
        const b = await business();
        expect((await settings.read(b.member)).canChange).toBe(false);
        await expect(
            settings.update(b.member, { showCoach: false }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(
            await prisma.bookingReminderSettings.count({
                where: { organizationId: b.owner.organizationId },
            }),
        ).toBe(0);
    });
});

describe("the reminder sweep", () => {
    it("queues the day-before reminder once, and nothing while it is off", async () => {
        const b = await business();
        await booking(b, 23.5 * HOUR);
        expect(await sweep(b)).toBe(0);
        await turnOn(b, "REMINDER_DAY_BEFORE");
        expect(await sweep(b)).toBe(1);
        expect(await sweep(b)).toBe(0);
        const jobs = await prisma.job.findMany({
            where: {
                organizationId: b.owner.organizationId,
                type: CUSTOMER_NOTIFY_TYPE,
            },
            select: { payload: true },
        });
        expect(jobs.map((j) => j.payload)).toEqual([
            expect.objectContaining({ kind: "BOOKING_REMINDER" }),
        ]);
    });

    it("skips a cancelled booking", async () => {
        const b = await business();
        await turnOn(b, "REMINDER_DAY_BEFORE");
        const row = await booking(b, 23.5 * HOUR);
        await prisma.booking.update({
            where: { id: row.id },
            data: { status: "CANCELLED" },
        });
        expect(await sweep(b)).toBe(0);
    });

    it("emails the reminder with Move and Cancel on the signed link", async () => {
        const b = await business();
        await turnOn(b, "REMINDER_DAY_BEFORE");
        const row = await booking(b, 23.5 * HOUR);
        const out = await runInOrgContext(b.owner.organizationId, () =>
            prisma.$transaction((tx) =>
                notify.notify(
                    tx,
                    b.owner.organizationId,
                    {
                        kind: "BOOKING_REMINDER",
                        eventKey: `reminder:24h:${row.id}`,
                        bookingId: row.id,
                    },
                    new Date(),
                ),
            ),
        );
        expect(out.messageId).not.toBeNull();
        const message = await prisma.message.findUniqueOrThrow({
            where: { id: out.messageId ?? "" },
            select: { subject: true, body: true },
        });
        expect(message.subject).toContain("Morning strength at Ironworks");
        expect(message.body).toContain("Free to move or cancel until");
    });
});

describe("the reminder's signed link", () => {
    async function site(organizationId: string) {
        const subdomain = `remind-${process.pid}-${++seq}`;
        const s = await prisma.site.create({
            data: { organizationId, name: "Site", slug: subdomain, subdomain },
        });
        const p = await prisma.publication.create({
            data: {
                siteId: s.id,
                organizationId,
                snapshot: { pages: [] },
                templateId: "blank",
                templateVersion: 1,
            },
        });
        await prisma.site.update({
            where: { id: s.id },
            data: { currentPublicationId: p.id },
        });
        return s.id;
    }

    it("opens its own booking, and nothing on another business's site", async () => {
        const b = await business();
        const other = await business();
        const row = await booking(b, 23.5 * HOUR);
        const token = signBookingLink(siteCodeSecret(), row.id);
        const mine = await site(b.owner.organizationId);
        const theirs = await site(other.owner.organizationId);
        const view = await links.read(mine, token, "visitor-1");
        expect(view).toMatchObject({
            state: "open",
            who: "Kabir A.",
            afterFreeCancel: "FREE_UP",
        });
        expect(view.booking.ref).toBe(row.id);
        await expect(
            links.read(theirs, token, "visitor-1"),
        ).rejects.toBeInstanceOf(NotFoundException);
        await expect(
            links.read(mine, `${token}x`, "visitor-1"),
        ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("cancels on a press, and says so after", async () => {
        const b = await business();
        const row = await booking(b, 23.5 * HOUR);
        const token = signBookingLink(siteCodeSecret(), row.id);
        const mine = await site(b.owner.organizationId);
        await links.cancel(mine, token);
        const after = await prisma.booking.findUniqueOrThrow({
            where: { id: row.id },
            select: { status: true },
        });
        expect(after.status).toBe("CANCELLED");
        expect(await links.read(mine, token, "visitor-2")).toMatchObject({
            state: "cancelled",
            cancelledBy: "CUSTOMER",
        });
    });

    it("says the business cancelled it when it did", async () => {
        const b = await business();
        const mine = await site(b.owner.organizationId);
        const user = await prisma.user.create({
            data: { email: `remind-${process.pid}-${Date.now()}@example.com` },
        });
        const read = async (line: object) => {
            const row = await booking(b, 23.5 * HOUR);
            await prisma.booking.update({
                where: { id: row.id },
                data: { status: "CANCELLED" },
            });
            await prisma.bookingEvent.create({
                data: {
                    organizationId: b.owner.organizationId,
                    bookingId: row.id,
                    type: "CANCELLED",
                    ...line,
                },
            });
            const token = signBookingLink(siteCodeSecret(), row.id);
            return links.read(mine, token, "visitor-4");
        };
        expect(await read({ actorUserId: user.id })).toMatchObject({
            state: "cancelled",
            cancelledBy: "BUSINESS",
        });
        // A request nobody confirmed in time: neither of them cancelled it.
        expect(await read({ data: { request: "expired" } })).toMatchObject({
            state: "cancelled",
            cancelledBy: null,
        });
    });

    it("is not found while the business asks for a sign-in code", async () => {
        const b = await business();
        const row = await booking(b, 23.5 * HOUR);
        await settings.update(b.owner, { links: "CODE" });
        const mine = await site(b.owner.organizationId);
        await expect(
            links.read(
                mine,
                signBookingLink(siteCodeSecret(), row.id),
                "visitor-3",
            ),
        ).rejects.toBeInstanceOf(NotFoundException);
    });
});

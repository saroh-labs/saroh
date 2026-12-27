/**
 * One customer page's timeline (DEC-316) against a real Postgres: each source
 * keeps its own permission check, amounts drop for a role without money,
 * a failed source is named and the rest stand, and the month pages back.
 * Runs in the integration project (local saroh-test only).
 */
jest.mock("../../env", () => ({
    env: {
        PAYMENTS_ENC_KEY:
            "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        NODE_ENV: "test",
    },
    declaredNodeEnv: "test",
}));

import { ForbiddenException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import type { ModuleAvailabilityService } from "../capabilities/module-availability.service";
import type { OrgAction } from "../organizations/organization-policy";
import { resolveCapabilities } from "../organizations/organization-policy";
import { ContactTimelineService } from "./contact-timeline.service";

const tag = `${process.pid}-${Date.now()}`;
const availability = {
    listViews: jest.fn().mockResolvedValue(
        ["CRM", "APPOINTMENTS", "PAYMENTS"].map((key) => ({
            key,
            readiness: "ACTIVE",
        })),
    ),
} as unknown as ModuleAvailabilityService;
const service = new ContactTimelineService(availability);

const ROLES: Record<string, OrgAction[]> = {
    // The desk: the diary and the person, no money.
    "desk-vg9": ["contact:read", "booking:read"],
    // Sees customers, nothing else.
    "reader-vg9": ["contact:read"],
    "site-vg9": ["site:read"],
};

let orgId = "";
let owner: OrganizationContext;
let contactId = "";
const users: Record<string, string> = {};
const DAY = 86_400_000;
const now = Date.now();

let serviceId = "";

async function person(joinedDaysAgo: number): Promise<string> {
    const row = await prisma.contact.create({
        data: {
            organizationId: orgId,
            firstName: "Sam",
            email: `vg9-${Math.random().toString(36).slice(2)}-${tag}@example.com`,
            createdAt: new Date(now - joinedDaysAgo * DAY),
        },
    });
    return row.id;
}

function note(whose: string, body: string, daysAgo: number) {
    return prisma.contactNote.create({
        data: {
            organizationId: orgId,
            contactId: whose,
            body,
            createdAt: new Date(now - daysAgo * DAY),
        },
    });
}

function booking(whose: string, startAt: Date, status: string) {
    return prisma.booking.create({
        data: {
            organizationId: orgId,
            serviceId,
            contactId: whose,
            startAt,
            endAt: new Date(startAt.getTime() + 3_600_000),
            timezone: "UTC",
            status,
            snapshot: { priceCents: 0, currency: "INR" },
        },
    });
}

function as(key: string): OrganizationContext {
    return {
        organizationId: orgId,
        userId: users[key]!,
        role: "MEMBER",
        roleKey: key,
        actions: resolveCapabilities(key, ROLES[key]),
    };
}

beforeAll(async () => {
    const ownerId = (
        await prisma.user.create({
            data: { email: `vg9-owner-${tag}@example.com`, name: "Vikram" },
        })
    ).id;
    orgId = (
        await prisma.organization.create({
            data: { name: "Ironworks", slug: `vg9-org-${tag}` },
        })
    ).id;
    await prisma.membership.create({
        data: { organizationId: orgId, userId: ownerId, role: "OWNER" },
    });
    owner = { organizationId: orgId, userId: ownerId, role: "OWNER" };
    for (const key of Object.keys(ROLES)) {
        await prisma.organizationRole.create({
            data: {
                organizationId: orgId,
                key,
                label: key,
                actions: ROLES[key]!,
            },
        });
        users[key] = (
            await prisma.user.create({
                data: { email: `vg9-${key}-${tag}@example.com`, name: key },
            })
        ).id;
    }
    contactId = (
        await prisma.contact.create({
            data: {
                organizationId: orgId,
                firstName: "Ananya",
                email: `vg9-ananya-${tag}@example.com`,
                // Joined three months ago: there is history to page back to.
                createdAt: new Date(now - 90 * DAY),
            },
        })
    ).id;
    serviceId = (
        await prisma.service.create({
            data: {
                organizationId: orgId,
                name: "Barbell basics",
                durationMinutes: 60,
                capacity: 10,
                timezone: "UTC",
                status: "ACTIVE",
            },
        })
    ).id;
    const theirs = (startAt: Date, outcome: string | null) =>
        prisma.booking.create({
            data: {
                organizationId: orgId,
                serviceId,
                contactId,
                startAt,
                endAt: new Date(startAt.getTime() + 3_600_000),
                timezone: "UTC",
                outcome,
                snapshot: { priceCents: 0, currency: "INR" },
            },
        });
    await theirs(new Date(now - 3 * DAY), "NO_SHOW");
    await theirs(new Date(now - 4 * DAY), null);
    await theirs(new Date(now + 2 * DAY), null);
    await prisma.visit.create({
        data: {
            organizationId: orgId,
            contactId,
            how: "QR",
            at: new Date(now - DAY),
        },
    });
    await prisma.contactNote.create({
        data: {
            organizationId: orgId,
            contactId,
            body: "Knee niggle after squats.",
            createdByUserId: ownerId,
        },
    });
    await prisma.invoice.create({
        data: {
            organizationId: orgId,
            contactId,
            number: `INV-VG9-${tag}`,
            status: "ISSUED",
            kind: "INVOICE",
            source: "MANUAL",
            currency: "INR",
            subtotal: "1500.00",
            total: "1500.00",
            issuedAt: new Date(now - 2 * DAY),
            dueAt: new Date(now + 3 * DAY),
        },
    });
    // An old note, two months back: the second page's.
    await prisma.contactNote.create({
        data: {
            organizationId: orgId,
            contactId,
            body: "First visit.",
            createdAt: new Date(now - 50 * DAY),
        },
    });
});

describe("the customer page's timeline (DEC-316)", () => {
    it("gives the owner every kind, newest first, with coming up", async () => {
        const page = await service.read(owner, contactId);
        const kinds = page.rows.map((r) => r.kind);
        expect(kinds).toEqual(
            expect.arrayContaining(["visits", "bookings", "notes", "invoices"]),
        );
        const ats = page.rows.map((r) => r.at);
        expect([...ats].sort().reverse()).toEqual(ats);
        expect(page.rows.find((r) => r.result === "Didn't come")).toBeTruthy();
        expect(page.rows.find((r) => r.result === "Not marked")).toBeTruthy();
        expect(page.comingUp?.map((r) => r.result)).toEqual(
            expect.arrayContaining(["Booked", "Unpaid"]),
        );
        expect(
            page.comingUp?.find((r) => r.result === "Unpaid")?.how,
        ).toContain("₹1,500");
        expect(page.kinds?.find((k) => k.kind === "visits")?.count).toBe(1);
        expect(page.failed).toEqual([]);
        expect(page.rows.find((r) => r.kind === "notes")?.mine).toBe(true);
    });

    it("leaves out what the desk can't read: no invoices, no money", async () => {
        const page = await service.read(as("desk-vg9"), contactId);
        expect(page.rows.some((r) => r.kind === "invoices")).toBe(false);
        expect(page.rows.some((r) => r.kind === "visits")).toBe(true);
        expect(page.comingUp?.some((r) => r.kind === "invoices")).toBe(false);
        expect(page.kinds?.map((k) => k.kind)).not.toContain("invoices");
    });

    it("a reader of customers sees notes only", async () => {
        const page = await service.read(as("reader-vg9"), contactId);
        expect(new Set(page.rows.map((r) => r.kind))).toEqual(
            new Set(["notes"]),
        );
    });

    it("refuses a role that can't see customers", async () => {
        await expect(
            service.read(as("site-vg9"), contactId),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("pages back a month at a time until their history starts", async () => {
        const first = await service.read(owner, contactId);
        expect(first.next).not.toBeNull();
        const second = await service.read(owner, contactId, {
            before: first.next!,
        });
        expect(second.comingUp).toBeNull();
        expect(second.rows.map((r) => r.title)).toEqual(["“First visit.”"]);
        // Nothing older: no press that opens an empty month.
        expect(second.next).toBeNull();
    });

    it("opens on their last month with something in it, however long ago", async () => {
        const quiet = await person(300);
        await note(quiet, "Asked about personal training.", 200);
        await note(quiet, "Signed up.", 290);
        const first = await service.read(owner, quiet);
        expect(first.rows.map((r) => r.title)).toEqual([
            "“Asked about personal training.”",
        ]);
        const second = await service.read(owner, quiet, {
            before: first.next!,
        });
        expect(second.rows.map((r) => r.title)).toEqual(["“Signed up.”"]);
        expect(second.next).toBeNull();
    });

    it("reaches history older than the record it was merged into", async () => {
        const kept = await person(5);
        await note(kept, "Moved from the other record.", 120);
        const page = await service.read(owner, kept);
        expect(page.rows.map((r) => r.title)).toEqual([
            "“Moved from the other record.”",
        ]);
    });

    it("shows a request waiting for an answer in Coming up", async () => {
        const asker = await person(5);
        await booking(asker, new Date(now + 4 * DAY), "REQUESTED");
        const page = await service.read(owner, asker);
        expect(page.comingUp?.map((r) => r.result)).toEqual([
            "Waiting for your answer",
        ]);
    });

    it("keeps a booking in Coming up beside a pile of overdue invoices", async () => {
        const owing = await person(5);
        await booking(owing, new Date(now + 4 * DAY), "CONFIRMED");
        for (let i = 0; i < 11; i++) {
            await prisma.invoice.create({
                data: {
                    organizationId: orgId,
                    contactId: owing,
                    number: `INV-OLD-${i}-${tag}`,
                    status: "ISSUED",
                    kind: "INVOICE",
                    source: "MANUAL",
                    currency: "INR",
                    subtotal: "10.00",
                    total: "10.00",
                    issuedAt: new Date(now - 40 * DAY),
                    dueAt: new Date(now - (30 - i) * DAY),
                },
            });
        }
        const page = await service.read(owner, owing);
        expect(page.comingUp?.some((r) => r.kind === "bookings")).toBe(true);
    });

    it("leaves an abandoned checkout out of the invoice count", async () => {
        const left = await person(5);
        await prisma.invoice.create({
            data: {
                organizationId: orgId,
                contactId: left,
                number: null,
                status: "VOID",
                kind: "INVOICE",
                source: "PACK",
                currency: "INR",
                subtotal: "10.00",
                total: "10.00",
            },
        });
        const page = await service.read(owner, left);
        expect(page.kinds?.find((k) => k.kind === "invoices")?.count).toBe(0);
    });

    it("filters by kind", async () => {
        const page = await service.read(owner, contactId, {
            kinds: ["visits"],
        });
        expect(new Set(page.rows.map((r) => r.kind))).toEqual(
            new Set(["visits"]),
        );
    });

    it("names a source that failed and keeps the rest", async () => {
        const broken = new Proxy(prisma, {
            get(target, prop, receiver) {
                if (prop === "visit") {
                    return {
                        findMany: () => Promise.reject(new Error("down")),
                        count: () => Promise.resolve(0),
                    };
                }
                return Reflect.get(target, prop, receiver);
            },
        });
        const page = await new ContactTimelineService(
            availability,
            broken,
        ).read(owner, contactId);
        expect(page.failed).toEqual(["visits"]);
        expect(page.rows.some((r) => r.kind === "notes")).toBe(true);
    });
});

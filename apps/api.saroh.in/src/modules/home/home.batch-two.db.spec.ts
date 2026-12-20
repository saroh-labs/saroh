/**
 * Home's second batch (DEC-307) against a real Postgres: booking requests
 * as rows with Confirm and Turn down for whoever may decide, and none for
 * a reader; Snooze for the person who pressed it only, refused on late
 * money and on a Reviewer; done today recorded once a day per row, only
 * by someone who may do the action, removed only by its own person; and
 * Send prices drafted from the business's priced services, in their
 * currency, for someone who may reply, never another business's customer.
 */
import {
    BadRequestException,
    ForbiddenException,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { readBookingRequests } from "./home-booking-requests";
import { readDoneToday, recordDone, removeDone } from "./home-done";
import type { HomeInput } from "./home-model";
import { draftPriceReply } from "./home-send-prices";
import { snoozedNeeds, snoozeNeed, unsnoozeNeed } from "./home-snooze";

const tag = `${process.pid}-${Date.now()}`;
const ZONE = "Asia/Kolkata";
const clock = { now: new Date(), zone: ZONE };
const HOUR = 3_600_000;

let orgId = "";
let otherOrgId = "";
let ownerId = "";
let memberId = "";
let contactId = "";
let otherContactId = "";

const ctx = (
    userId: string,
    over: Partial<OrganizationContext> = {},
): OrganizationContext => ({
    organizationId: orgId,
    userId,
    role: "OWNER",
    ...over,
});
const input = (actions?: string[]): HomeInput =>
    ({
        organizationId: orgId,
        userId: ownerId,
        organizationRole: actions ? "MEMBER" : "OWNER",
        ...(actions ? { organizationActions: new Set(actions) } : {}),
    }) as HomeInput;

beforeAll(async () => {
    orgId = (
        await prisma.organization.create({
            data: { name: "Glow", slug: `home-b2-${tag}` },
        })
    ).id;
    otherOrgId = (
        await prisma.organization.create({
            data: { name: "Else", slug: `home-b2-else-${tag}` },
        })
    ).id;
    ownerId = (
        await prisma.user.create({ data: { email: `o-${tag}@example.com` } })
    ).id;
    memberId = (
        await prisma.user.create({ data: { email: `m-${tag}@example.com` } })
    ).id;
    contactId = (
        await prisma.contact.create({
            data: {
                organizationId: orgId,
                firstName: "Farah",
                email: `farah-${tag}@example.com`,
            },
        })
    ).id;
    otherContactId = (
        await prisma.contact.create({
            data: {
                organizationId: otherOrgId,
                firstName: "Zed",
                email: `zed-${tag}@example.com`,
            },
        })
    ).id;
    const svc = async (
        organizationId: string,
        name: string,
        cents: number | null,
        currency: string | null,
    ) =>
        prisma.service.create({
            data: {
                organizationId,
                name,
                durationMinutes: 60,
                priceCents: cents,
                currency,
                timezone: ZONE,
            },
        });
    const facial = await svc(orgId, "Facial", 120_000, "INR");
    await svc(orgId, "Brow shape", 45_050, "USD");
    await svc(orgId, "Consult", null, null);
    await svc(otherOrgId, "Elsewhere cut", 99_900, "INR");
    const at = new Date(Date.now() + 48 * HOUR);
    for (const [organizationId, status] of [
        [orgId, "REQUESTED"],
        [orgId, "CONFIRMED"],
        [otherOrgId, "REQUESTED"],
    ] as const) {
        const serviceId =
            organizationId === orgId
                ? facial.id
                : (await svc(otherOrgId, "Other", 1, "INR")).id;
        await prisma.booking.create({
            data: {
                organizationId,
                serviceId,
                startAt: at,
                endAt: new Date(at.getTime() + HOUR),
                timezone: ZONE,
                status,
                bookerName: "Asha Rao",
                snapshot: {},
            },
        });
    }
});

describe("booking requests on Home", () => {
    it("lists this business's requests only, with Confirm and Turn down for who may decide", async () => {
        const action = await readBookingRequests(prisma, input(), clock);
        expect(action?.count).toBe(1);
        const row = action!.evidence![0]!;
        expect(row.inline?.kind).toBe("CONFIRM");
        expect(row.second?.kind).toBe("TURN_DOWN");
        expect(row.tag).toBe("Wants to book");
    });

    it("a reader sees the request, but no actions", async () => {
        const action = await readBookingRequests(
            prisma,
            input(["booking:read"]),
            clock,
        );
        expect(action!.evidence![0]!.inline).toBeUndefined();
        expect(action!.evidence![0]!.second).toBeUndefined();
    });
});

describe("Snooze", () => {
    const need = "CRM_UNANSWERED_MESSAGES:abc";

    it("hides a row for the person who snoozed it only, till tomorrow", async () => {
        const out = await snoozeNeed(ctx(ownerId), need, clock);
        await snoozeNeed(ctx(ownerId), need, clock); // twice is one
        expect(new Date(out.until).getTime()).toBeGreaterThan(Date.now());
        expect(await snoozedNeeds(prisma, orgId, ownerId, new Date())).toEqual(
            new Set([need]),
        );
        expect(
            (await snoozedNeeds(prisma, orgId, memberId, new Date())).size,
        ).toBe(0);
        // Another business's Home is untouched.
        expect(
            (await snoozedNeeds(prisma, otherOrgId, ownerId, new Date())).size,
        ).toBe(0);
        // Back in the morning.
        expect(
            (
                await snoozedNeeds(
                    prisma,
                    orgId,
                    ownerId,
                    new Date(Date.now() + 48 * HOUR),
                )
            ).size,
        ).toBe(0);
        await unsnoozeNeed(ctx(ownerId), need);
        expect(
            (await snoozedNeeds(prisma, orgId, ownerId, new Date())).size,
        ).toBe(0);
    });

    it("refuses late money and a Reviewer", async () => {
        await expect(
            snoozeNeed(ctx(ownerId), "PAYMENTS_OVERDUE_INVOICES:inv_1", clock),
        ).rejects.toBeInstanceOf(BadRequestException);
        await expect(
            snoozeNeed(ctx(ownerId, { role: "REVIEWER" }), need, clock),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });
});

describe("done today", () => {
    const done = {
        action: "SEND_REMINDER" as const,
        needId: "PAYMENTS_OVERDUE_INVOICES:inv_9",
        recordId: "inv_9",
        label: "Reminder sent to Farah",
    };

    it("records once a day per row, for someone who may do it, and lists the person's own", async () => {
        const first = await recordDone(ctx(ownerId), done, clock);
        const again = await recordDone(ctx(ownerId), done, clock);
        expect(again.id).toBe(first.id);
        // A role without the reminder's write is refused.
        await expect(
            recordDone(
                ctx(memberId, {
                    role: "MEMBER",
                    roleKey: "diary",
                    actions: new Set(["booking:read"]),
                }),
                done,
                clock,
            ),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(await readDoneToday(prisma, orgId, ownerId, clock)).toHaveLength(
            1,
        );
        expect(
            await readDoneToday(prisma, orgId, memberId, clock),
        ).toHaveLength(0);
        expect(
            await readDoneToday(prisma, otherOrgId, ownerId, clock),
        ).toHaveLength(0);
        // Someone else can't take it off; its own person can.
        await expect(
            removeDone(ctx(memberId), first.id),
        ).rejects.toBeInstanceOf(NotFoundException);
        await expect(
            removeDone(
                { ...ctx(ownerId), organizationId: otherOrgId },
                first.id,
            ),
        ).rejects.toBeInstanceOf(NotFoundException);
        await removeDone(ctx(ownerId), first.id);
        expect(await readDoneToday(prisma, orgId, ownerId, clock)).toHaveLength(
            0,
        );
    });
});

describe("Send prices", () => {
    it("drafts the priced services in their own currency, never sends", async () => {
        const reply = await draftPriceReply(ctx(ownerId), contactId);
        expect(reply.text).toMatch(/^Hi Farah/);
        expect(reply.text).toContain("• Facial: ₹1,200");
        expect(reply.text).toContain("• Brow shape: $450.50");
        expect(reply.text).not.toContain("Consult");
        expect(reply.text).not.toContain("Elsewhere");
    });

    it("refuses another business's customer and a role that can't reply", async () => {
        await expect(
            draftPriceReply(ctx(ownerId), otherContactId),
        ).rejects.toBeInstanceOf(NotFoundException);
        await expect(
            draftPriceReply(
                ctx(memberId, {
                    role: "MEMBER",
                    roleKey: "diary",
                    actions: new Set(["booking:read"]),
                }),
                contactId,
            ),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });
});

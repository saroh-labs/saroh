/**
 * Renew now (DEC-316 follow-up), against a real Postgres with the fake
 * payment and email providers: an ending membership pays its next period
 * now (kept, the next period invoiced once), an ended one starts again on
 * its plan today; Owner and Admin with money may, Staff may not; pressed
 * twice, nothing is made twice; the member renews their own and gets a
 * pay link, and never another person's.
 *
 * Runs in the integration project (TEST_DATABASE_URL).
 */
jest.mock("../../env", () => ({
    env: {
        PAYMENTS_ENC_KEY:
            "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        NODE_ENV: "test",
        RENDERER_URL: "https://saroh.app",
    },
}));

import {
    ConflictException,
    ForbiddenException,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import { renewalHarness } from "../../../test/fixtures/renewal-notices";
import type { OrganizationContext } from "../../common/types/organization-context";

const h = renewalHarness();

beforeEach(() => h.reset());

async function role(
    owner: OrganizationContext,
    r: "ADMIN" | "MEMBER",
): Promise<OrganizationContext> {
    const user = await prisma.user.create({
        data: {
            email: `renew-${r}-${process.pid}-${Date.now()}@example.com`,
        },
    });
    return { organizationId: owner.organizationId, userId: user.id, role: r };
}

async function account(organizationId: string, contactId: string) {
    const a = await prisma.customerAccount.create({
        data: {
            organizationId,
            contactId,
            email: `acct-${contactId}@example.com`,
            emailVerifiedAt: new Date(),
        },
    });
    return { organizationId, contactId, accountId: a.id };
}

describe("Renew now from the desk", () => {
    it("an ending membership: kept, the next period invoiced once, however often it is pressed", async () => {
        const biz = await h.business();
        const who = await h.member(biz);
        const admin = await role(biz.owner, "ADMIN");
        await h.subscriptions.cancel(admin, who.subscriptionId, {
            when: "periodEnd",
        });
        const quote = await h.subscriptions.renewQuote(
            admin,
            who.subscriptionId,
        );
        expect(quote).toMatchObject({
            kind: "NEXT",
            periodStart: who.renewal.toISOString(),
            amount: "1200.00",
            currency: "INR",
        });
        const [a, b] = await Promise.all([
            h.subscriptions.renewNow(admin, who.subscriptionId),
            h.subscriptions.renewNow(admin, who.subscriptionId),
        ]);
        expect([a.already, b.already].sort()).toEqual([false, true]);
        expect(a.invoiceId).toBe(b.invoiceId);
        const sub = await prisma.customerSubscription.findUniqueOrThrow({
            where: { id: who.subscriptionId },
        });
        expect(sub.cancelAtPeriodEnd).toBe(false);
        expect(
            await prisma.invoice.count({
                where: {
                    subscriptionId: who.subscriptionId,
                    periodStart: who.renewal,
                },
            }),
        ).toBe(1);
        // The renewal day finds the period invoiced: nothing more.
        expect((await h.renew(who)).outcome).toBe("advanced");
    });

    it("an ended membership starts again on its plan today, once", async () => {
        const biz = await h.business();
        const who = await h.member(biz);
        await h.subscriptions.cancel(biz.owner, who.subscriptionId, {
            when: "now",
        });
        const quote = await h.subscriptions.renewQuote(
            biz.owner,
            who.subscriptionId,
        );
        expect(quote.kind).toBe("RESTART");
        const first = await h.subscriptions.renewNow(
            biz.owner,
            who.subscriptionId,
        );
        expect(first.already).toBe(false);
        expect(first.subscriptionId).not.toBe(who.subscriptionId);
        expect(first.view.status).toBe("ACTIVE");
        const again = await h.subscriptions.renewNow(
            biz.owner,
            who.subscriptionId,
        );
        expect(again).toMatchObject({
            already: true,
            subscriptionId: first.subscriptionId,
        });
        expect(
            await prisma.customerSubscription.count({
                where: { contactId: who.contactId, status: "ACTIVE" },
            }),
        ).toBe(1);
        expect(
            await prisma.invoice.count({
                where: { subscriptionId: first.subscriptionId },
            }),
        ).toBe(1);
    });

    it("refuses Staff, who have no money access", async () => {
        const biz = await h.business();
        const who = await h.member(biz);
        await h.subscriptions.cancel(biz.owner, who.subscriptionId, {
            when: "periodEnd",
        });
        const staff = await role(biz.owner, "MEMBER");
        await expect(
            h.subscriptions.renewNow(staff, who.subscriptionId),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(
            await prisma.invoice.count({
                where: {
                    subscriptionId: who.subscriptionId,
                    periodStart: who.renewal,
                },
            }),
        ).toBe(0);
    });
});

describe("Renew now from the member's account", () => {
    it("renews their own and gives a pay link; another person's is not found", async () => {
        const biz = await h.business();
        const who = await h.member(biz);
        await h.subscriptions.cancel(biz.owner, who.subscriptionId, {
            when: "periodEnd",
        });
        const me = await account(biz.owner.organizationId, who.contactId);
        const done = await h.subscriptions.renewForCustomer(
            me,
            who.subscriptionId,
        );
        expect(done.token).toEqual(expect.any(String));
        const twice = await h.subscriptions.renewForCustomer(
            me,
            who.subscriptionId,
        );
        expect(twice.already).toBe(true);
        expect(twice.invoiceId).toBe(done.invoiceId);

        const other = await h.member(biz);
        const stranger = await account(
            biz.owner.organizationId,
            other.contactId,
        );
        await expect(
            h.subscriptions.renewForCustomer(stranger, who.subscriptionId),
        ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("never starts an ended one before it is paid: no membership, no invoice", async () => {
        const biz = await h.business();
        const who = await h.member(biz);
        await h.subscriptions.cancel(biz.owner, who.subscriptionId, {
            when: "now",
        });
        const me = await account(biz.owner.organizationId, who.contactId);
        const invoices = () =>
            prisma.invoice.count({ where: { contactId: who.contactId } });
        const before = await invoices();
        await expect(
            h.subscriptions.renewForCustomer(me, who.subscriptionId),
        ).rejects.toBeInstanceOf(ConflictException);
        expect(
            await prisma.customerSubscription.count({
                where: { contactId: who.contactId, status: "ACTIVE" },
            }),
        ).toBe(0);
        expect(await invoices()).toBe(before);
    });

    it("refuses a membership that renews on its own: nothing is invoiced (review L8)", async () => {
        const biz = await h.business();
        const who = await h.member(biz);
        const me = await account(biz.owner.organizationId, who.contactId);
        const before = await prisma.invoice.count({
            where: { subscriptionId: who.subscriptionId },
        });
        await expect(
            h.subscriptions.renewForCustomer(me, who.subscriptionId),
        ).rejects.toBeInstanceOf(ConflictException);
        expect(
            await prisma.invoice.count({
                where: { subscriptionId: who.subscriptionId },
            }),
        ).toBe(before);
    });
});

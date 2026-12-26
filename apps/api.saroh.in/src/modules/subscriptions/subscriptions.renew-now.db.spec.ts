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
import {
    lockInvoiceForLedger,
    recordLedgerPaymentInTx,
} from "../invoices/invoice-ledger";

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

    /** An ending membership whose member pressed Renew now, not yet paid. */
    async function pressed() {
        const biz = await h.business();
        const who = await h.member(biz);
        const { organizationId } = biz.owner;
        await h.subscriptions.cancel(biz.owner, who.subscriptionId, {
            when: "periodEnd",
        });
        const me = await account(organizationId, who.contactId);
        const { invoiceId } = await h.subscriptions.renewForCustomer(
            me,
            who.subscriptionId,
        );
        if (!invoiceId) throw new Error("no renewal invoice");
        const pay = (part = 1) =>
            prisma.$transaction(async (tx) => {
                const invoice = await lockInvoiceForLedger(
                    tx,
                    organizationId,
                    invoiceId,
                );
                if (!invoice) throw new Error("no invoice");
                await recordLedgerPaymentInTx(tx, invoice, {
                    amountCents: Math.round(invoice.totalCents * part),
                    method: "UPI",
                    receivedAt: new Date(),
                    actor: { userId: biz.owner.userId },
                });
            });
        const sub = () =>
            prisma.customerSubscription.findUniqueOrThrow({
                where: { id: who.subscriptionId },
            });
        const invoice = () =>
            prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
        const kept = () =>
            prisma.subscriptionEvent.count({
                where: { subscriptionId: who.subscriptionId, kind: "KEPT" },
            });
        return { biz, who, me, pay, sub, invoice, kept };
    }

    it("stays ending until it is paid, then is kept and renews once", async () => {
        const { who, pay, sub, kept } = await pressed();
        expect((await sub()).cancelAtPeriodEnd).toBe(true);
        expect(await kept()).toBe(0);
        await pay();
        expect((await sub()).cancelAtPeriodEnd).toBe(false);
        expect(await kept()).toBe(1);
        // It runs on to the end of the paid period: nothing due before it.
        expect((await h.renew(who)).outcome).toBe("skipped");
        expect((await sub()).status).toBe("ACTIVE");
    });

    it("never paid: it ends on its day and the invoice is void", async () => {
        const { who, sub, invoice } = await pressed();
        expect((await h.renew(who)).outcome).toBe("ended");
        expect((await sub()).status).toBe("CANCELLED");
        expect(await invoice()).toMatchObject({
            status: "VOID",
            payTokenHash: null,
        });
    });

    it("part paid: still ends, and the invoice stays for the desk", async () => {
        const { who, pay, sub, invoice } = await pressed();
        await pay(0.5);
        expect((await sub()).cancelAtPeriodEnd).toBe(true);
        expect((await h.renew(who)).outcome).toBe("ended");
        expect((await invoice()).status).toBe("ISSUED");
    });

    it("paid while the membership was locked: the renewal day keeps it", async () => {
        const { who, pay, sub } = await pressed();
        await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM "CustomerSubscription" WHERE id = ${who.subscriptionId} FOR NO KEY UPDATE`;
            await pay();
        });
        expect((await sub()).cancelAtPeriodEnd).toBe(true);
        expect((await h.renew(who)).outcome).toBe("advanced");
        expect(await sub()).toMatchObject({
            status: "ACTIVE",
            cancelAtPeriodEnd: false,
        });
    });

    it("set to end again by the business: the invoice is void, nothing to pay", async () => {
        const { biz, who, pay, sub, invoice } = await pressed();
        await h.subscriptions.cancel(biz.owner, who.subscriptionId, {
            when: "periodEnd",
        });
        expect((await invoice()).status).toBe("VOID");
        await expect(pay()).rejects.toBeInstanceOf(ConflictException);
        expect((await sub()).cancelAtPeriodEnd).toBe(true);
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

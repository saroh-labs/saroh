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

import { HOUR, renewalHarness } from "../../../test/fixtures/renewal-notices";
import type { OrganizationContext } from "../../common/types/organization-context";
import { INVOICE_AUTO_SEND_TYPE } from "../invoices/invoice-auto-send";
import {
    lockInvoiceForLedger,
    recordLedgerPaymentInTx,
} from "../invoices/invoice-ledger";
import { InvoicePaymentsService } from "../invoices/invoice-payments.service";
import { AutopayService } from "../payments/autopay.service";
import { MandateSetupService } from "../payments/mandate-setup.service";
import { FakeProviderFactory } from "../payments/providers/fake.provider";
import { membershipEndingNotice } from "../site-accounts/notices/membership-ending";
import { nextPeriod } from "./periods";
import { SubscriptionRenewHandler } from "./subscription-renew.handler";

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

    it("says the invoice is on its way only when it can go to them", async () => {
        const biz = await h.business();
        const sent = await h.member(biz);
        const off = await h.member(biz);
        await prisma.consent.create({
            data: {
                organizationId: biz.owner.organizationId,
                contactId: off.contactId,
                channel: "EMAIL",
                status: "REVOKED",
                source: "team",
            },
        });
        const renew = (who: { subscriptionId: string }) =>
            h.subscriptions.renewNow(biz.owner, who.subscriptionId);
        expect(await renew(sent)).toMatchObject({ onItsWay: true });
        expect(await renew(off)).toMatchObject({
            already: false,
            onItsWay: false,
        });
        // Their renewal emails switched off by the business.
        const quiet = await h.member(biz);
        await prisma.customerNoticeSetting.create({
            data: {
                organizationId: biz.owner.organizationId,
                kind: "RENEWAL_INVOICE",
                enabled: false,
            },
        });
        expect(await renew(quiet)).toMatchObject({ onItsWay: false });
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

    it("the week-before email says to pay the waiting bill, not that nothing is charged", async () => {
        const { biz, who, pay } = await pressed();
        const said = () =>
            prisma.$transaction((tx) =>
                membershipEndingNotice.load(
                    tx,
                    biz.owner.organizationId,
                    {
                        kind: "MEMBERSHIP_ENDING",
                        eventKey: "x",
                        subscriptionId: who.subscriptionId,
                        periodEnd: who.renewal.toISOString(),
                    } as never,
                    new Date(),
                ),
            );
        const loaded = await said();
        if (!loaded) throw new Error("nothing said");
        expect(membershipEndingNotice.sentence(loaded.vars)).toContain(
            "Pay it before then and your membership carries on.",
        );
        // Paid: it no longer ends, so nothing is said.
        await pay();
        expect(await said()).toBeNull();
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

    /**
     * Its last day was `days` ago, and the member's bank payment for the
     * next period has been under way since before then.
     */
    async function clearing(days: number) {
        const t = await pressed();
        const end = new Date(Date.now() - days * 24 * HOUR);
        const { id: invoiceId, organizationId } = await t.invoice();
        const { interval, timezone } = await t.sub();
        // By the calendar: months differ in length, so a shift in days drifts.
        const period = nextPeriod(end, interval, timezone, end);
        await prisma.customerSubscription.update({
            where: { id: t.who.subscriptionId },
            data: {
                anchorAt: end,
                currentPeriodStart: new Date(end.getTime() - 30 * 24 * HOUR),
                currentPeriodEnd: end,
            },
        });
        await prisma.invoice.update({
            where: { id: invoiceId },
            data: {
                periodStart: period.start,
                periodEnd: period.end,
            },
        });
        const intent = await prisma.paymentIntent.create({
            data: {
                organizationId,
                invoiceId,
                provider: "STRIPE",
                amountCents: 120000,
                currency: "INR",
                status: "PROCESSING",
            },
        });
        const settle = (status: string) =>
            prisma.paymentIntent.update({
                where: { id: intent.id },
                data: { status },
            });
        const run = () =>
            h.subscriptions.renewOne(t.who.subscriptionId, new Date());
        return { ...t, settle, run };
    }

    it("a bank payment still clearing on its last day: waits, then is kept once it lands", async () => {
        const t = await clearing(3);
        expect(await t.run()).toBe("skipped");
        expect(await t.sub()).toMatchObject({
            status: "ACTIVE",
            cancelAtPeriodEnd: true,
        });
        // A pause would leave that payment behind.
        await expect(
            h.subscriptions.pause(t.biz.owner, t.who.subscriptionId, {
                weeks: 2,
            }),
        ).rejects.toThrow("on its way");
        await t.settle("SUCCEEDED");
        await t.pay();
        expect(await t.kept()).toBe(1);
        expect(await t.run()).toBe("advanced");
        expect(await t.sub()).toMatchObject({
            status: "ACTIVE",
            cancelAtPeriodEnd: false,
            currentPeriodEnd: (await t.invoice()).periodEnd,
        });
    });

    it("a bank payment that then fails: it ends on the day it was set to", async () => {
        const t = await clearing(3);
        expect(await t.run()).toBe("skipped");
        await t.settle("FAILED");
        const { currentPeriodEnd } = await t.sub();
        expect(await t.run()).toBe("ended");
        expect(await t.sub()).toMatchObject({
            status: "CANCELLED",
            cancelledAt: currentPeriodEnd,
        });
        expect((await t.invoice()).status).toBe("VOID");
    });

    it("a bank payment that never settles: it ends after two weeks", async () => {
        const t = await clearing(15);
        expect(await t.run()).toBe("ended");
        expect((await t.sub()).status).toBe("CANCELLED");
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

    it("paid while locked, then the hourly job, then the renewal day: kept, not ended", async () => {
        const { who, pay, sub, invoice, kept } = await pressed();
        await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM "CustomerSubscription" WHERE id = ${who.subscriptionId} FOR NO KEY UPDATE`;
            await pay();
        });
        await new SubscriptionRenewHandler(h.subscriptions).extendPaid(
            new Date(),
        );
        const paidUntil = (await invoice()).periodEnd;
        expect(await sub()).toMatchObject({
            cancelAtPeriodEnd: false,
            currentPeriodEnd: paidUntil,
        });
        expect(await kept()).toBe(1);
        expect((await h.renew(who)).outcome).toBe("skipped");
        expect((await sub()).status).toBe("ACTIVE");
    });

    it("the payment taken back: the booked end is back; paid again, it is kept again", async () => {
        const { biz, who, pay, sub, invoice, kept } = await pressed();
        await pay();
        expect((await sub()).cancelAtPeriodEnd).toBe(false);
        const { id: invoiceId } = await invoice();
        const { id: paymentId } = await prisma.invoicePayment.findFirstOrThrow({
            where: { invoiceId },
        });
        await new InvoicePaymentsService().remove(
            biz.owner,
            invoiceId,
            paymentId,
            { reason: "Recorded by mistake" },
        );
        expect(await sub()).toMatchObject({
            cancelAtPeriodEnd: true,
            currentPeriodEnd: who.renewal,
        });
        const back = await prisma.subscriptionEvent.findFirstOrThrow({
            where: {
                subscriptionId: who.subscriptionId,
                kind: "CANCEL_SCHEDULED",
            },
            orderBy: { createdAt: "desc" },
        });
        expect(back).toMatchObject({
            invoiceId,
            data: { endsAt: who.renewal.toISOString() },
        });
        await pay();
        expect((await sub()).cancelAtPeriodEnd).toBe(false);
        expect(await kept()).toBe(2);
    });

    it("is due no sooner than the period it is for", async () => {
        const { who, invoice } = await pressed();
        const { dueAt } = await invoice();
        expect(dueAt?.getTime()).toBeGreaterThanOrEqual(who.renewal.getTime());
    });

    it("the email waits an hour, and while they are paying: their link is never replaced", async () => {
        const { biz, invoice } = await pressed();
        const { organizationId } = biz.owner;
        const { id: invoiceId, payTokenHash } = await invoice();
        const waiting = () =>
            h.jobsAbout(organizationId, INVOICE_AUTO_SEND_TYPE, invoiceId);
        const [job] = await waiting();
        expect(job.runAt.getTime()).toBeGreaterThan(Date.now() + 50 * 60_000);

        const intent = await prisma.paymentIntent.create({
            data: {
                organizationId,
                invoiceId,
                provider: "RAZORPAY",
                amountCents: 120_000,
                currency: "INR",
                status: "REQUIRES_PAYMENT",
                idempotencyKey: `open-${invoiceId}`,
            },
        });
        const at = new Date(Date.now() + HOUR);
        await prisma.job.update({
            where: { id: job.id },
            data: { status: "DONE" },
        });
        expect(
            await h.autoSend.run(
                organizationId,
                { invoiceId, reason: "RENEWAL" },
                at,
            ),
        ).toBe("PAYING");
        expect((await invoice()).payTokenHash).toBe(payTokenHash);
        const [later] = await waiting();
        expect(later.runAt.getTime()).toBeGreaterThan(at.getTime());

        // They left without paying: the email goes, with a link to pay.
        await prisma.paymentIntent.update({
            where: { id: intent.id },
            data: { status: "CANCELLED" },
        });
        expect(
            await h.autoSend.run(organizationId, {
                invoiceId,
                reason: "RENEWAL",
            }),
        ).toBe("SENT");
    });

    it("part paid at the desk, then pressed and paid: that keeps it too", async () => {
        const { biz, who, me, pay, sub } = await pressed();
        await pay(0.5);
        await h.subscriptions.cancel(biz.owner, who.subscriptionId, {
            when: "periodEnd",
        });
        const again = await h.subscriptions.renewForCustomer(
            me,
            who.subscriptionId,
        );
        expect(again.already).toBe(true);
        await pay(0.5);
        expect((await sub()).cancelAtPeriodEnd).toBe(false);
    });

    it("offers no autopay while it is set to end", async () => {
        const { biz, who } = await pressed();
        await expect(
            new AutopayService(
                new MandateSetupService(new FakeProviderFactory(h.fake)),
            ).startForSubscription({
                organizationId: biz.owner.organizationId,
                subscriptionId: who.subscriptionId,
                method: "UPI",
                source: "ACCOUNT",
                returnUrl: null,
            }),
        ).rejects.toThrow("set to end");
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

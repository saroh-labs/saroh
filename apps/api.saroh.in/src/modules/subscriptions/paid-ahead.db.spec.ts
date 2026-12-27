/**
 * A next period paid before it begins (26 Dec 2026): Renew now, or an early
 * autopay invoice paid by hand. The membership runs to the end of what was
 * paid, whatever is done to it meanwhile: never billed twice for the period,
 * never cut short of it, never given another plan for its price.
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

import { ConflictException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import { HOUR, renewalHarness } from "../../../test/fixtures/renewal-notices";
import {
    lockInvoiceForLedger,
    recordLedgerPaymentInTx,
} from "../invoices/invoice-ledger";
import { InvoicePaymentsService } from "../invoices/invoice-payments.service";
import { readPlan } from "../site-accounts/account-home-reads";
import { AccountPlanService } from "../site-accounts/account-plan.service";
import { membershipNotice } from "../site-accounts/notices/membership";
import { queueEndingNotice } from "./membership-ending.handler";
import { SubscriptionRenewHandler } from "./subscription-renew.handler";

const h = renewalHarness();
const ledger = new InvoicePaymentsService();

beforeEach(() => h.reset());

/** A membership whose next period was invoiced now, and can be paid. */
async function renewedNow(
    opts: { autopay?: boolean; before?: "PLAN_CHANGE" } = {},
) {
    const biz = await h.business();
    const { organizationId } = biz.owner;
    const who = opts.autopay ? await h.autopayMember(biz) : await h.member(biz);
    const yearly = (
        await h.subscriptions.createPlan(biz.owner, {
            name: `Yearly ${who.subscriptionId}`,
            price: "12000",
            currency: "INR",
            interval: "YEAR",
        })
    ).id;
    if (opts.before === "PLAN_CHANGE") {
        await h.subscriptions.changePlan(biz.owner, who.subscriptionId, {
            planId: yearly,
        });
    }
    const { invoiceId } = await h.subscriptions.renewNow(
        biz.owner,
        who.subscriptionId,
    );
    if (!invoiceId) throw new Error("no renewal invoice");
    const pay = (method = "UPI") =>
        prisma.$transaction(async (tx) => {
            const invoice = await lockInvoiceForLedger(
                tx,
                organizationId,
                invoiceId,
            );
            if (!invoice) throw new Error("no invoice");
            return recordLedgerPaymentInTx(tx, invoice, {
                amountCents: invoice.totalCents,
                method,
                receivedAt: new Date(),
                actor: { userId: biz.owner.userId },
            });
        });
    const sub = () =>
        prisma.customerSubscription.findUniqueOrThrow({
            where: { id: who.subscriptionId },
        });
    const paper = () =>
        prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
    /** Every period billed and still standing, in order. */
    const billed = () =>
        prisma.invoice.findMany({
            where: {
                subscriptionId: who.subscriptionId,
                kind: "INVOICE",
                status: { notIn: ["VOID", "CREDITED"] },
            },
            orderBy: { periodStart: "asc" },
        });
    /** The renewal job's turn for this one, `after` a moment. */
    const runAt = (at: Date) =>
        h.subscriptions.renewOne(
            who.subscriptionId,
            new Date(at.getTime() + HOUR),
        );
    const { periodEnd } = await paper();
    if (!periodEnd) throw new Error("no period");
    return {
        biz,
        who,
        yearly,
        invoiceId,
        paidUntil: periodEnd,
        pay,
        sub,
        paper,
        billed,
        runAt,
    };
}

describe("a next period paid early", () => {
    it("runs to the end of what was paid, and bills once from there", async () => {
        const t = await renewedNow();
        expect((await t.sub()).currentPeriodEnd).toEqual(t.who.renewal);
        await t.pay();
        expect((await t.sub()).currentPeriodEnd).toEqual(t.paidUntil);
        const view = await h.subscriptions.get(
            t.biz.owner,
            t.who.subscriptionId,
        );
        expect(view.nextRenewalAt).toBe(t.paidUntil.toISOString());

        expect(await t.runAt(t.who.renewal)).toBe("skipped");
        expect(await t.billed()).toHaveLength(2);
        expect(await t.runAt(t.paidUntil)).toBe("renewed");
        const all = await t.billed();
        expect(all).toHaveLength(3);
        expect(all[2].periodStart).toEqual(t.paidUntil);
    });

    it("cancelled after paying: ends when the paid period does", async () => {
        const t = await renewedNow();
        await t.pay();
        const view = await h.subscriptions.cancel(
            t.biz.owner,
            t.who.subscriptionId,
            { when: "periodEnd" },
        );
        expect(view.endsAt).toBe(t.paidUntil.toISOString());
        await t.runAt(t.who.renewal);
        expect((await t.sub()).status).toBe("ACTIVE");
        expect(await t.runAt(t.paidUntil)).toBe("ended");
        expect(await t.billed()).toHaveLength(2);
    });

    it.each([2, 8] as const)(
        "paused %i weeks after paying: the paid days are kept and nothing is billed twice",
        async (weeks) => {
            const t = await renewedNow();
            await t.pay();
            await h.subscriptions.pause(t.biz.owner, t.who.subscriptionId, {
                weeks,
            });
            const { pausedUntil } = await t.sub();
            if (!pausedUntil) throw new Error("no pause end");
            expect(await t.runAt(pausedUntil)).toBe("resumed");
            const after = await t.sub();
            const days = Math.round(
                (after.currentPeriodEnd.getTime() - t.paidUntil.getTime()) /
                    (24 * HOUR),
            );
            expect(days).toBeGreaterThanOrEqual(weeks * 7 - 1);
            await t.runAt(
                new Date(after.currentPeriodEnd.getTime() - 2 * HOUR),
            );
            expect(await t.billed()).toHaveLength(2);
        },
    );

    it("plan changed after paying: the new plan starts, and is billed, after the paid period", async () => {
        const t = await renewedNow();
        await t.pay();
        await h.subscriptions.changePlan(t.biz.owner, t.who.subscriptionId, {
            planId: t.yearly,
        });
        await t.runAt(t.who.renewal);
        expect((await t.sub()).planId).toBe(t.biz.planId);
        expect(await t.runAt(t.paidUntil)).toBe("renewed");
        expect((await t.sub()).planId).toBe(t.yearly);
        const all = await t.billed();
        expect(Number(all[all.length - 1].total)).toBe(12000);
    });

    it("the payment comes back (a bounced cheque, a removed payment): so does the end", async () => {
        const t = await renewedNow();
        const { paymentId } = await t.pay("CHEQUE");
        expect((await t.sub()).currentPeriodEnd).toEqual(t.paidUntil);
        await ledger.bounced(t.biz.owner, t.invoiceId, paymentId, {});
        expect((await t.sub()).currentPeriodEnd).toEqual(t.who.renewal);
        // Owed again and never paid: a cancel drops it, as any early one.
        await h.subscriptions.cancel(t.biz.owner, t.who.subscriptionId, {
            when: "periodEnd",
        });
        expect((await t.paper()).status).toBe("VOID");
    });

    it("credited in full: the period isn't given for nothing", async () => {
        const t = await renewedNow();
        await t.pay();
        await h.invoices.credit(t.biz.owner, t.invoiceId, {
            reason: "Paid by mistake",
        });
        expect((await t.paper()).status).toBe("CREDITED");
        expect((await t.sub()).currentPeriodEnd).toEqual(t.who.renewal);
    });

    it("paid while the membership was locked: the next job run catches up", async () => {
        const t = await renewedNow();
        await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM "CustomerSubscription" WHERE id = ${t.who.subscriptionId} FOR NO KEY UPDATE`;
            await t.pay();
        });
        expect((await t.sub()).currentPeriodEnd).toEqual(t.who.renewal);
        // Whatever is done to it next sees the paid period first.
        const view = await h.subscriptions.cancel(
            t.biz.owner,
            t.who.subscriptionId,
            { when: "periodEnd" },
        );
        expect(view.endsAt).toBe(t.paidUntil.toISOString());
    });
});

describe("the hourly job", () => {
    it("catches up a paid period no one touched since", async () => {
        const t = await renewedNow();
        await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM "CustomerSubscription" WHERE id = ${t.who.subscriptionId} FOR NO KEY UPDATE`;
            await t.pay();
        });
        const job = new SubscriptionRenewHandler(h.subscriptions);
        await job.extendPaid(new Date());
        expect((await t.sub()).currentPeriodEnd).toEqual(t.paidUntil);
        await job.extendPaid(new Date());
        expect((await t.sub()).currentPeriodEnd).toEqual(t.paidUntil);
    });
});

describe("a next period paid early on a plan change booked for it", () => {
    it("moves to the new plan on its day, once, and is not billed again", async () => {
        const t = await renewedNow({ before: "PLAN_CHANGE" });
        await t.pay();
        expect(await t.sub()).toMatchObject({
            planId: t.biz.planId,
            currentPeriodEnd: t.who.renewal,
        });
        await t.runAt(t.who.renewal);
        expect(await t.sub()).toMatchObject({
            planId: t.yearly,
            currentPeriodEnd: t.paidUntil,
        });
        expect(await t.billed()).toHaveLength(2);
    });

    it("cancelled after paying: still gets the year it paid for", async () => {
        const t = await renewedNow({ before: "PLAN_CHANGE" });
        await t.pay();
        await h.subscriptions.cancel(t.biz.owner, t.who.subscriptionId, {
            when: "periodEnd",
        });
        const said = await prisma.subscriptionEvent.findFirstOrThrow({
            where: {
                subscriptionId: t.who.subscriptionId,
                kind: "CANCEL_SCHEDULED",
            },
        });
        expect(said.data).toEqual({ endsAt: t.paidUntil.toISOString() });
        await t.runAt(t.who.renewal);
        expect(await t.sub()).toMatchObject({
            status: "ACTIVE",
            planId: t.yearly,
            cancelAtPeriodEnd: true,
            currentPeriodEnd: t.paidUntil,
        });
        expect(await t.runAt(t.paidUntil)).toBe("ended");
    });

    it("cancelled after paying: every screen and email says the same end", async () => {
        const t = await renewedNow({ before: "PLAN_CHANGE" });
        const { organizationId } = t.biz.owner;
        await t.pay();
        const until = t.paidUntil.toISOString();
        // Said before the cancel too: the desk names the day it would end.
        expect(
            (await h.subscriptions.get(t.biz.owner, t.who.subscriptionId))
                .paidUpTo,
        ).toBe(until);
        const view = await h.subscriptions.cancel(
            t.biz.owner,
            t.who.subscriptionId,
            { when: "periodEnd" },
        );
        expect(view.endsAt).toBe(until);
        const list = await h.subscriptions.list(t.biz.owner, {} as never);
        expect(JSON.stringify(list)).toContain(`"endsAt":"${until}"`);

        const member = {
            organizationId,
            contactId: t.who.contactId,
            accountId: "none",
        };
        expect((await readPlan(member))?.endsAt).toBe(until);
        const tab = await new AccountPlanService(h.subscriptions).tab(member);
        if (!tab.subscriptions.ok) throw new Error("no plans");
        expect(tab.subscriptions.value[0]).toMatchObject({
            endsAt: until,
            canRenew: false,
        });
        await expect(
            h.subscriptions.renewForCustomer(member, t.who.subscriptionId),
        ).rejects.toThrow("already paid");

        // A day before the old end is not a week before it ends.
        const week = new Date(t.who.renewal.getTime() - 24 * HOUR);
        expect(
            await prisma.$transaction((tx) =>
                queueEndingNotice(
                    tx,
                    organizationId,
                    t.who.subscriptionId,
                    week,
                ),
            ),
        ).toBe("not_due");

        // The new plan starts: it still ends, and says so.
        await t.runAt(t.who.renewal);
        const moved = await prisma.subscriptionEvent.findFirstOrThrow({
            where: {
                subscriptionId: t.who.subscriptionId,
                kind: "PLAN_CHANGED",
            },
        });
        const said = await prisma.$transaction((tx) =>
            membershipNotice.load(
                tx,
                organizationId,
                {
                    kind: "MEMBERSHIP_PLAN_CHANGED",
                    eventKey: "x",
                    subscriptionEventId: moved.id,
                } as never,
                new Date(),
            ),
        );
        if (!said) throw new Error("nothing said");
        const words = membershipNotice.sentence(said.vars);
        expect(words).toContain("It ends on");
        expect(words).not.toContain("renews");
    });

    it("can't be paused or moved to another plan until the paid one starts", async () => {
        const t = await renewedNow({ before: "PLAN_CHANGE" });
        await t.pay();
        const { owner } = t.biz;
        const id = t.who.subscriptionId;
        await expect(
            h.subscriptions.pause(owner, id, { weeks: 2 }),
        ).rejects.toBeInstanceOf(ConflictException);
        await expect(
            h.subscriptions.cancelPlanChange(owner, id),
        ).rejects.toBeInstanceOf(ConflictException);
    });
});

describe("a next period invoiced early and not paid, with autopay on", () => {
    it("a checkout open on it at the renewal: autopay takes it once that closes", async () => {
        const t = await renewedNow({ autopay: true });
        const { organizationId } = t.biz.owner;
        const at = new Date(t.who.renewal.getTime() + HOUR);
        const intent = await prisma.paymentIntent.create({
            data: {
                organizationId,
                invoiceId: t.invoiceId,
                provider: "RAZORPAY",
                amountCents: 120_000,
                currency: "INR",
                status: "REQUIRES_PAYMENT",
                idempotencyKey: `open-${t.invoiceId}`,
                createdAt: t.who.renewal,
            },
        });
        expect(await t.runAt(t.who.renewal)).toBe("advanced");
        const [resume] = await h.jobsAbout(
            organizationId,
            "subscription.charge",
            t.invoiceId,
        );
        expect(resume.payload).toMatchObject({ step: "PREPARE", resume: true });
        expect(resume.runAt.getTime()).toBeGreaterThan(at.getTime());
        await prisma.paymentIntent.update({
            where: { id: intent.id },
            data: { status: "CANCELLED" },
        });
        h.clock.now = resume.runAt;
        await h.runCharges(organizationId, t.invoiceId);
        expect(
            await prisma.paymentIntent.count({
                where: { invoiceId: t.invoiceId, viaMandateId: { not: null } },
            }),
        ).toBe(1);
    });

    it("autopay takes it on the renewal day, once", async () => {
        const t = await renewedNow({ autopay: true });
        const charges = () =>
            prisma.paymentIntent.count({
                where: { invoiceId: t.invoiceId, viaMandateId: { not: null } },
            });
        await t.runAt(t.who.renewal);
        expect(await charges()).toBe(1);
        await t.runAt(t.who.renewal);
        expect(await charges()).toBe(1);
        expect(await t.billed()).toHaveLength(2);
    });
});

describe("a next period part paid", () => {
    it("can't be paused: no day is ever billed twice", async () => {
        const t = await renewedNow();
        await prisma.$transaction(async (tx) => {
            const invoice = await lockInvoiceForLedger(
                tx,
                t.biz.owner.organizationId,
                t.invoiceId,
            );
            if (!invoice) throw new Error("no invoice");
            await recordLedgerPaymentInTx(tx, invoice, {
                amountCents: 50_000,
                method: "UPI",
                receivedAt: new Date(),
                actor: { userId: t.biz.owner.userId },
            });
        });
        await expect(
            h.subscriptions.pause(t.biz.owner, t.who.subscriptionId, {
                weeks: 2,
            }),
        ).rejects.toThrow("part paid");
        expect((await t.sub()).status).toBe("ACTIVE");
        await t.runAt(t.who.renewal);
        expect(await t.billed()).toHaveLength(2);
    });
});

describe("an autopay payment already on its way", () => {
    it.each([
        ["PAUSED", "MEMBERSHIP_PAUSED"],
        ["CANCEL_SCHEDULED", "MEMBERSHIP_CANCELLED"],
    ])("the %s email says it is still taken", async (event, kind) => {
        const biz = await h.business();
        const who = await h.autopayMember(biz);
        await h.renew(who);
        const id = who.subscriptionId;
        if (event === "PAUSED") {
            await h.subscriptions.pause(biz.owner, id, { weeks: 2 });
        } else {
            await h.subscriptions.cancel(biz.owner, id, { when: "periodEnd" });
        }
        const logged = await prisma.subscriptionEvent.findFirstOrThrow({
            where: { subscriptionId: id, kind: event },
        });
        const said = await prisma.$transaction((tx) =>
            membershipNotice.load(
                tx,
                biz.owner.organizationId,
                {
                    kind,
                    eventKey: "x",
                    subscriptionEventId: logged.id,
                } as never,
                new Date(),
            ),
        );
        if (!said) throw new Error("nothing said");
        expect(membershipNotice.sentence(said.vars)).toContain(
            "already on its way will still be taken",
        );
    });
});

describe("pausing a membership already set to end", () => {
    async function endingAndPaused(weeks: 2 | 8) {
        const biz = await h.business();
        const who = await h.member(biz);
        await h.subscriptions.cancel(biz.owner, who.subscriptionId, {
            when: "periodEnd",
        });
        await h.subscriptions.pause(biz.owner, who.subscriptionId, { weeks });
        const sub = () =>
            prisma.customerSubscription.findUniqueOrThrow({
                where: { id: who.subscriptionId },
            });
        return { biz, who, sub };
    }

    it.each([2, 8] as const)(
        "paused %i weeks: the days left are kept, then it ends, and nothing is billed",
        async (weeks) => {
            const { biz, who, sub } = await endingAndPaused(weeks);
            const { pausedUntil } = await sub();
            if (!pausedUntil) throw new Error("no pause end");
            // Its old last day passes while it is paused: it doesn't end.
            if (weeks === 8) {
                expect((await h.renew(who)).outcome).toBe("skipped");
            }
            const desk = await h.subscriptions.get(
                biz.owner,
                who.subscriptionId,
            );
            const said = (
                await readPlan({
                    organizationId: biz.owner.organizationId,
                    contactId: who.contactId,
                })
            )?.endsAt;
            expect(desk.endsAt).toBe(said);
            expect(
                await h.subscriptions.renewOne(
                    who.subscriptionId,
                    new Date(pausedUntil.getTime() + HOUR),
                ),
            ).toBe("resumed");
            const back = await sub();
            expect(back).toMatchObject({
                status: "ACTIVE",
                cancelAtPeriodEnd: true,
            });
            expect(back.currentPeriodEnd.toISOString()).toBe(said);
            const days = Math.round(
                (back.currentPeriodEnd.getTime() - who.renewal.getTime()) /
                    (24 * HOUR),
            );
            expect(days).toBe(weeks * 7);
            expect(
                await h.subscriptions.renewOne(
                    who.subscriptionId,
                    new Date(back.currentPeriodEnd.getTime() + HOUR),
                ),
            ).toBe("ended");
            expect(
                await prisma.invoice.count({
                    where: { subscriptionId: who.subscriptionId },
                }),
            ).toBe(1);
        },
    );
});

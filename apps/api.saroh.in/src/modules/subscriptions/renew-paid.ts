import type { Prisma } from "@saroh/database";

import {
    customerActor,
    JOB,
    subscriptionEventLog,
} from "./subscription-events";

/**
 * A member's own Renew now keeps an ending membership only once it is paid
 * (DEC-316, amended 26 Dec 2026). Pressing it invoices the next period and
 * marks that INVOICED event `keepsWhenPaid`; the end stays booked. Here the
 * end is taken back when that invoice is PAID, unless the membership was set
 * to end again after it.
 *
 * Called where a payment settles an invoice (`recordLedgerPaymentInTx`) and
 * by the renewal job before it ends one. The payment holds the invoice's
 * lock while a cancel holds the subscription's and wants the invoice, so a
 * subscription locked elsewhere is skipped, never waited for: the renewal
 * job then finds it paid.
 */
export async function keepPaidRenewalInTx(
    tx: Prisma.TransactionClient,
    organizationId: string,
    subscriptionId: string,
): Promise<boolean> {
    const rows = await tx.$queryRaw<{ currentPeriodEnd: Date }[]>`
        SELECT "currentPeriodEnd" FROM "CustomerSubscription"
        WHERE id = ${subscriptionId}
          AND "organizationId" = ${organizationId}
          AND status = 'ACTIVE'
          AND "cancelAtPeriodEnd"
        FOR NO KEY UPDATE SKIP LOCKED`;
    const sub = rows[0] as (typeof rows)[number] | undefined;
    if (!sub) return false;
    const last = await renewalThatKeeps(tx, organizationId, subscriptionId);
    if (!last) return false;
    const paid = await tx.invoice.count({
        where: {
            id: last.invoiceId,
            organizationId,
            subscriptionId,
            status: "PAID",
            periodStart: sub.currentPeriodEnd,
        },
    });
    if (paid === 0) return false;
    await tx.customerSubscription.update({
        where: { id: subscriptionId },
        data: { cancelAtPeriodEnd: false },
    });
    await subscriptionEventLog(
        tx,
        organizationId,
        subscriptionId,
        customerActor(last.customerAccountId),
    )("KEPT", { invoiceId: last.invoiceId });
    return true;
}

/**
 * The invoice that keeps an ending membership once it is paid: the
 * member's own Renew now, unless it was set to end again since. An end put
 * back because that payment was undone names its invoice, and doesn't
 * count: paid again, it keeps the membership again.
 */
export async function renewalThatKeeps(
    db: Pick<Prisma.TransactionClient, "subscriptionEvent">,
    organizationId: string,
    subscriptionId: string,
): Promise<{ invoiceId: string; customerAccountId: string } | null> {
    const last = await db.subscriptionEvent.findFirst({
        where: {
            organizationId,
            subscriptionId,
            OR: [
                { kind: "CANCEL_SCHEDULED", invoiceId: null },
                {
                    kind: "INVOICED",
                    data: { path: ["keepsWhenPaid"], equals: true },
                },
            ],
        },
        orderBy: { createdAt: "desc" },
        select: { kind: true, invoiceId: true, customerAccountId: true },
    });
    return last?.kind === "INVOICED" && last.invoiceId && last.customerAccountId
        ? {
              invoiceId: last.invoiceId,
              customerAccountId: last.customerAccountId,
          }
        : null;
}

/**
 * The next period, paid before it begins (Renew now, or an early autopay
 * invoice paid by hand): its invoice's own period, or null. Only the plan
 * the period was billed on may give it: see {@link extendPaidAheadInTx}.
 */
export async function paidAhead(
    db: Pick<Prisma.TransactionClient, "invoice">,
    sub: { id: string; organizationId: string; currentPeriodEnd: Date },
): Promise<{ id: string; start: Date; end: Date } | null> {
    const invoice = await db.invoice.findFirst({
        where: {
            organizationId: sub.organizationId,
            subscriptionId: sub.id,
            kind: "INVOICE",
            source: "SUBSCRIPTION",
            status: "PAID",
            periodStart: sub.currentPeriodEnd,
            periodEnd: { not: null },
        },
        select: { id: true, periodEnd: true },
    });
    return invoice?.periodEnd
        ? {
              id: invoice.id,
              start: sub.currentPeriodEnd,
              end: invoice.periodEnd,
          }
        : null;
}

/** How long past its end a membership waits for a payment to clear. */
const CLEARING_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * The next period's payment is under way: a bank debit takes days to
 * settle, so a membership set to end waits for it rather than end with the
 * money taken. No longer than two weeks, which outlasts every bank debit,
 * nor past the period it pays for: one that never settles keeps nothing.
 */
export async function renewalClearing(
    db: Pick<Prisma.TransactionClient, "invoice">,
    sub: { id: string; organizationId: string; currentPeriodEnd: Date },
    now: Date,
): Promise<boolean> {
    if (now.getTime() - sub.currentPeriodEnd.getTime() > CLEARING_MS) {
        return false;
    }
    const clearing = await db.invoice.count({
        where: {
            organizationId: sub.organizationId,
            subscriptionId: sub.id,
            kind: "INVOICE",
            source: "SUBSCRIPTION",
            status: "ISSUED",
            periodStart: sub.currentPeriodEnd,
            periodEnd: { gt: now },
            paymentIntents: { some: { status: "PROCESSING" } },
        },
    });
    return clearing > 0;
}

/**
 * Run a membership to the end of what is paid (26 Dec 2026). Once the next
 * period's invoice is PAID, `currentPeriodEnd` moves to that period's end,
 * so everything that reads it is right with no rule of its own: the next
 * payment's date, a cancel (ends when the paid time does), a pause (extends
 * it), a plan change (starts after it) and the renewal (bills from there).
 *
 * A member's Renew now is kept first, on the same lock: once the end has
 * moved, nothing could tell that this payment was for keeping it.
 *
 * Left to the renewal day instead, which finds the invoice paid: a period
 * already begun, one paid on a booked plan change (the plan switches with
 * it), and a membership that hasn't started. A row locked elsewhere is
 * skipped, never waited for (see above): the next action on it, or the
 * hourly job, catches up.
 */
export async function extendPaidAheadInTx(
    tx: Prisma.TransactionClient,
    organizationId: string,
    subscriptionId: string,
    now: Date = new Date(),
): Promise<boolean> {
    const rows = await tx.$queryRaw<
        {
            currentPeriodStart: Date;
            currentPeriodEnd: Date;
            pendingPlanId: string | null;
        }[]
    >`
        SELECT "currentPeriodStart", "currentPeriodEnd", "pendingPlanId"
        FROM "CustomerSubscription"
        WHERE id = ${subscriptionId}
          AND "organizationId" = ${organizationId}
          AND status IN ('ACTIVE', 'PAUSED')
        FOR NO KEY UPDATE SKIP LOCKED`;
    const sub = rows[0] as (typeof rows)[number] | undefined;
    if (!sub) return false;
    await keepPaidRenewalInTx(tx, organizationId, subscriptionId);
    if (
        sub.pendingPlanId !== null ||
        sub.currentPeriodEnd <= now ||
        sub.currentPeriodStart >= sub.currentPeriodEnd
    ) {
        return false;
    }
    const paid = await paidAhead(tx, {
        id: subscriptionId,
        organizationId,
        currentPeriodEnd: sub.currentPeriodEnd,
    });
    if (!paid) return false;
    await tx.customerSubscription.update({
        where: { id: subscriptionId },
        data: { currentPeriodEnd: paid.end },
    });
    await subscriptionEventLog(
        tx,
        organizationId,
        subscriptionId,
        JOB,
    )("RENEWED", {
        invoiceId: paid.id,
        data: {
            periodStart: paid.start.toISOString(),
            periodEnd: paid.end.toISOString(),
        },
    });
    return true;
}

/**
 * An invoice paid ahead is no longer paid (a payment removed, a cheque
 * returned, credited in full). Before its period began, the membership's
 * end goes back to where it was. And when that payment is what kept an
 * ending membership, it is set to end again: at once if its period is
 * still to come, else with the period now running. Waits for the row:
 * skipping would give the period for nothing.
 *
 * shortcut: the end moves back only while nothing else moved it since (a
 * pause's extra days, a later period also paid); then the business ends it
 * by hand.
 */
export async function retractPaidAheadInTx(
    tx: Prisma.TransactionClient,
    invoiceId: string,
    now: Date = new Date(),
): Promise<void> {
    const invoice = await tx.invoice.findUnique({
        where: { id: invoiceId },
        select: {
            organizationId: true,
            subscriptionId: true,
            periodStart: true,
            periodEnd: true,
        },
    });
    if (
        !invoice?.subscriptionId ||
        !invoice.periodStart ||
        !invoice.periodEnd ||
        invoice.periodEnd <= now
    ) {
        return;
    }
    const { organizationId, subscriptionId } = invoice;
    if (invoice.periodStart > now) {
        await tx.customerSubscription.updateMany({
            where: {
                id: subscriptionId,
                status: { in: ["ACTIVE", "PAUSED"] },
                currentPeriodStart: { lt: invoice.periodStart },
                currentPeriodEnd: invoice.periodEnd,
            },
            data: { currentPeriodEnd: invoice.periodStart },
        });
    }
    const last = await tx.subscriptionEvent.findFirst({
        where: {
            organizationId,
            subscriptionId,
            kind: { in: ["KEPT", "CANCEL_SCHEDULED"] },
        },
        orderBy: { createdAt: "desc" },
        select: { kind: true, invoiceId: true },
    });
    if (last?.kind !== "KEPT" || last.invoiceId !== invoiceId) return;
    const { count } = await tx.customerSubscription.updateMany({
        where: {
            id: subscriptionId,
            organizationId,
            status: { in: ["ACTIVE", "PAUSED"] },
            cancelAtPeriodEnd: false,
        },
        data: { cancelAtPeriodEnd: true },
    });
    if (count === 0) return;
    const { currentPeriodEnd } =
        await tx.customerSubscription.findUniqueOrThrow({
            where: { id: subscriptionId },
            select: { currentPeriodEnd: true },
        });
    await subscriptionEventLog(
        tx,
        organizationId,
        subscriptionId,
        JOB,
    )("CANCEL_SCHEDULED", {
        invoiceId,
        data: { endsAt: currentPeriodEnd.toISOString() },
    });
}

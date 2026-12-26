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
    const last = await tx.subscriptionEvent.findFirst({
        where: {
            organizationId,
            subscriptionId,
            OR: [
                { kind: "CANCEL_SCHEDULED" },
                {
                    kind: "INVOICED",
                    data: { path: ["keepsWhenPaid"], equals: true },
                },
            ],
        },
        orderBy: { createdAt: "desc" },
        select: { kind: true, invoiceId: true, customerAccountId: true },
    });
    if (
        last?.kind !== "INVOICED" ||
        !last.invoiceId ||
        !last.customerAccountId
    ) {
        return false;
    }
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

/**
 * Run a membership to the end of what is paid (26 Dec 2026). Once the next
 * period's invoice is PAID, `currentPeriodEnd` moves to that period's end,
 * so everything that reads it is right with no rule of its own: the next
 * payment's date, a cancel (ends when the paid time does), a pause (extends
 * it), a plan change (starts after it) and the renewal (bills from there).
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
        { currentPeriodStart: Date; currentPeriodEnd: Date }[]
    >`
        SELECT "currentPeriodStart", "currentPeriodEnd"
        FROM "CustomerSubscription"
        WHERE id = ${subscriptionId}
          AND "organizationId" = ${organizationId}
          AND status IN ('ACTIVE', 'PAUSED')
          AND "pendingPlanId" IS NULL
        FOR NO KEY UPDATE SKIP LOCKED`;
    const sub = rows[0] as (typeof rows)[number] | undefined;
    if (
        !sub ||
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
 * returned, credited in full) before its period began: the membership ends
 * where it did before. Waits for the row: skipping would give the period
 * for nothing.
 *
 * shortcut: only while nothing else moved the end since (a pause's extra
 * days, a later period also paid); then the business ends it by hand.
 */
export async function retractPaidAheadInTx(
    tx: Prisma.TransactionClient,
    invoiceId: string,
    now: Date = new Date(),
): Promise<void> {
    const invoice = await tx.invoice.findUnique({
        where: { id: invoiceId },
        select: { subscriptionId: true, periodStart: true, periodEnd: true },
    });
    if (
        !invoice?.subscriptionId ||
        !invoice.periodStart ||
        !invoice.periodEnd ||
        invoice.periodStart <= now
    ) {
        return;
    }
    await tx.customerSubscription.updateMany({
        where: {
            id: invoice.subscriptionId,
            status: { in: ["ACTIVE", "PAUSED"] },
            currentPeriodStart: { lt: invoice.periodStart },
            currentPeriodEnd: invoice.periodEnd,
        },
        data: { currentPeriodEnd: invoice.periodStart },
    });
}

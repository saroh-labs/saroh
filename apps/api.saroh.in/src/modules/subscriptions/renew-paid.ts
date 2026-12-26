import type { Prisma } from "@saroh/database";

import { customerActor, subscriptionEventLog } from "./subscription-events";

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

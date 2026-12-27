import type { Prisma } from "@saroh/database";

import { checkoutOpenUntil } from "../payments/charge-under-way";
import { recordChargeEventInTx } from "../payments/mandate-charge-outcome";
import { chargeKey, enqueueChargeStepInTx } from "./charge-job";

/** The charge that stands aside: which invoice, by which mandate. */
interface Standing {
    invoiceId: string;
    mandateId: string;
}

/**
 * Autopay stood aside for a pay-link checkout the customer has open on the
 * invoice (nothing is charging it): RENEWAL_FAILED (CHECKOUT_OPEN), so the
 * renewal reads as not charged on Home and the subscription's history. Not
 * the team's "Payment failed" alert: nothing was declined, and that alert
 * words only a FAILED intent.
 *
 * And autopay comes back on its own: a PREPARE under a new key is written,
 * on the same transaction, for the moment that checkout stops counting as
 * open (`checkoutOpenUntil`). Until then Retry offers the pay link; from
 * then, the charge is queued again (`resume`) without the merchant pressing
 * anything. It can't charge twice: every step still re-asks for an open
 * checkout, and the debit's claim does too.
 */
export async function standAsideInTx(
    tx: Prisma.TransactionClient,
    organizationId: string,
    charge: Standing,
    now: Date,
): Promise<void> {
    await recordChargeEventInTx(
        tx,
        organizationId,
        charge.invoiceId,
        "RENEWAL_FAILED",
        { reason: "CHECKOUT_OPEN" },
    );
    await resumeWhenClosedInTx(tx, organizationId, charge, now);
}

/**
 * The resume step, at the moment the checkout open on the invoice now
 * closes (or now, should it have closed meanwhile). A new key: a charge
 * that stood aside keeps its own, CANCELLED.
 */
export async function resumeWhenClosedInTx(
    tx: Prisma.TransactionClient,
    organizationId: string,
    { invoiceId, mandateId }: Standing,
    now: Date,
): Promise<void> {
    const until = await checkoutOpenUntil(tx, organizationId, invoiceId, now);
    const earlier = await tx.paymentIntent.count({
        where: {
            organizationId,
            invoiceId,
            viaMandateId: { not: null },
            purpose: null,
        },
    });
    await enqueueChargeStepInTx(
        tx,
        organizationId,
        {
            invoiceId,
            mandateId,
            key: chargeKey(invoiceId, earlier + 1),
            step: "PREPARE",
            tries: 0,
            resume: true,
        },
        until && until > now ? until : now,
    );
}

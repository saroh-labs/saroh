import {
    ConflictException,
    HttpException,
    HttpStatus,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import { toMinor } from "../../common/money";
import { planTakesOnlinePayment } from "../billing/online-payments-plan";
import { bookingPayLinkInTx } from "../bookings/booking-pay-link";
import { assertBusinessDetails } from "../invoices/business-details";
import { leftToPayCents } from "../invoices/invoice-state";
import { payLinkUrlFor } from "../invoices/pay-link-url";
import { paymentsOn } from "../invoices/payments-on";
import { OPENS_CHECKOUT } from "../payments/public-key";
import type { WindowLimiter } from "../rate-limits/shared-window";
import { SharedRateLimiter } from "../rate-limits/shared-window";
import type { Ctx, Row } from "./account-booking-rules";
import { ownBookingsWhere, ROW_SELECT } from "./account-booking-rules";
import type { AccountBookingRow } from "./account-bookings-view";
import { dueView } from "./account-bookings-view";

/*
 * "Pay ₹X" on a booking from the customer's account (owner, 10 Dec): what
 * is still due on it, paid online through the business's own pay page. It
 * is the team's "Send a pay link" (`bookings/booking-pay-link.ts`) asked by
 * the customer, with one difference (DEC-297): an invoice is numbered only
 * once the business sends it. The invoice the business already sent is
 * found again; else the booking's draft (no number) carries a fresh pay
 * token, and takes its number when the money arrives. The link is
 * `/pay/<token>`, the page every invoice link opens. The webhook pays it as
 * it does a hold's draft, so nothing new takes money.
 *
 * - Only the signed-in customer's own booking in that business: another
 *   customer's, or a pay-now hold, is a 404.
 * - The amount is the server's: the booking's due (`dueView`), and the
 *   invoice the link opens must leave exactly that to pay, else nothing
 *   is written (the transaction rolls back).
 * - Only while the business takes money online: Payments on, the plan's
 *   online payments, and a provider that opens the checkout.
 * - Only a booking paid by its own invoice: none yet, its draft, or the one
 *   issued and not paid. A deposit's balance (a supplementary invoice
 *   against a paid deposit) is not paid online here.
 * - Asking again finds the same invoice or draft (no second bill); the link
 *   before stops working. Counted per account and per booking.
 */

/** Said when it can't be paid online now (409). */
export const PAY_AT_BUSINESS =
    "This can't be paid online right now. Ask the business how to pay.";

/** Said when nothing is left to pay (409). */
export const NOTHING_DUE = "Nothing is left to pay on this booking.";

const HOUR_MS = 60 * 60_000;

export interface BookingPayLimiters {
    perBooking: WindowLimiter;
    perAccount: WindowLimiter;
}

export const bookingPayLimiters: BookingPayLimiters = {
    perBooking: new SharedRateLimiter("site-booking-pay", 10, HOUR_MS),
    perAccount: new SharedRateLimiter("site-account-booking-pay", 30, HOUR_MS),
};

/** Take one pay link for `ref`, or throw a 429 with a sentence. */
export async function takeBookingPay(
    ctx: Ctx,
    ref: string,
    limiters: BookingPayLimiters = bookingPayLimiters,
): Promise<void> {
    const accountKey = `${ctx.organizationId}:${ctx.accountId}`;
    if (
        (await limiters.perAccount.take(accountKey)) &&
        (await limiters.perBooking.take(`${accountKey}:${ref}`))
    ) {
        return;
    }
    throw new HttpException(
        {
            message:
                "You've asked to pay several times in a short while. Try again in an hour.",
            details: { reason: "too-many" },
        },
        HttpStatus.TOO_MANY_REQUESTS,
    );
}

/**
 * Whether the business takes a booking's money online now: Payments on,
 * its plan's online payments, and a provider that can open the checkout
 * (a Razorpay one missing its key id can't, DEC-054).
 */
export async function takesBookingPayOnline(
    organizationId: string,
): Promise<boolean> {
    if (!(await paymentsOn(prisma, organizationId))) return false;
    if (!(await planTakesOnlinePayment(organizationId))) return false;
    const providers = await prisma.merchantPaymentProvider.count({
        where: { organizationId, status: "CONNECTED", ...OPENS_CHECKOUT },
    });
    return providers > 0;
}

/**
 * Whether this row's due can be paid by its own invoice's link: something
 * is due, and its only paper is none yet or the one invoice issued. Its
 * draft (DEC-297) is not paper, so it is not in the row and asking again
 * finds it.
 */
export function payableByLink(
    row: Pick<Row, "status" | "invoices">,
    due: { amount: string } | null,
): boolean {
    return (
        due !== null &&
        row.status === "CONFIRMED" &&
        row.invoices.every((p) => p.kind === "INVOICE" && p.status === "ISSUED")
    );
}

/**
 * Each row's `payOnline`, the business asked once and only when a row has
 * something due.
 */
export async function withPayOnline(
    organizationId: string,
    pairs: readonly (readonly [Row, AccountBookingRow])[],
): Promise<AccountBookingRow[]> {
    const online = pairs.some(([, view]) => view.due)
        ? await takesBookingPayOnline(organizationId)
        : false;
    return pairs.map(([row, view]) => ({
        ...view,
        payOnline: online && payableByLink(row, view.due),
    }));
}

/** A fresh pay link for what is due on the customer's own booking. */
export async function payBookingLink(
    ctx: Ctx,
    ref: string,
    now: Date = new Date(),
): Promise<{ url: string }> {
    const row = await prisma.booking.findFirst({
        where: { id: ref, ...ownBookingsWhere(ctx) },
        select: ROW_SELECT,
    });
    if (!row || row.status === "PENDING") throw new NotFoundException();
    const due = dueView(row, now);
    if (!due) throw new ConflictException(NOTHING_DUE);
    if (
        !payableByLink(row, due) ||
        !(await takesBookingPayOnline(ctx.organizationId))
    ) {
        throw new ConflictException(PAY_AT_BUSINESS);
    }
    const dueCents = toMinor(due.amount);
    let token: string;
    try {
        // The invoice is the business's paper: its details first (DEC-068).
        await assertBusinessDetails(prisma, ctx.organizationId);
        token = await prisma.$transaction(async (tx) => {
            const made = await bookingPayLinkInTx(tx, {
                organizationId: ctx.organizationId,
                bookingId: row.id,
                actorUserId: null,
                now,
                draft: true,
            });
            const invoice = await tx.invoice.findUniqueOrThrow({
                where: { id: made.invoiceId },
                select: { total: true, paidCents: true },
            });
            // The link charges what the invoice leaves to pay: it must be
            // the due the customer was shown, or nothing is kept.
            if (leftToPayCents(invoice) !== dueCents) {
                throw new ConflictException(PAY_AT_BUSINESS);
            }
            return made.token;
        });
    } catch (err) {
        // What the link refuses is written for the team (a missing GST
        // rate, business details, "already paid"): the customer hears
        // only that it can't be paid online now.
        if (err instanceof HttpException) {
            throw new ConflictException(PAY_AT_BUSINESS);
        }
        throw err;
    }
    return { url: await payLinkUrlFor(ctx.organizationId, token) };
}

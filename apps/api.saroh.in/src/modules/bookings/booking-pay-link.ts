import { ConflictException, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@saroh/database";

import { contactBillToGst } from "../invoices/contact-gstin";
import { rateToBps } from "../invoices/gst";
import { assertRatesSet } from "../invoices/gst-rate-required";
import { buildManualInvoice } from "../invoices/order-invoice";
import {
    documentColumns,
    loadTaxProfile,
    numberFor,
    writeDocumentLines,
} from "../invoices/order-invoicing";
import { mintPayToken } from "../invoices/pay-token";
import {
    holdLineDescription,
    issueBookingDraftInTx,
    lockBookingInTx,
    PAID_ALREADY,
} from "./booking-hold";
import { bookedPriceMode } from "./service-price";

/**
 * "Send a pay link" for a booking made by staff (E4, ADR-007's link path).
 *
 * The booking is already CONFIRMED — the place is theirs, so a link that
 * sits unread in a chat never loses it. Its invoice is issued (numbered,
 * source BOOKING, priced from what the booking was made at) with a pay
 * token, and the link is `/pay/<token>`, the same page every invoice link
 * opens. When the customer pays, the webhook marks the invoice paid and the
 * booking paid online ({@link markBookingPaidInTx}). Asking again makes a
 * new link on the same invoice, and the one before stops working.
 *
 * Unlike the booking page's pay-now hold (`booking-hold.ts`), whose invoice
 * stays a draft until paid, this is a bill the business chose to send, so it
 * is paper from the start. Cancelling the booking retires its link
 * ({@link retirePayLinkInTx}); the invoice stays for the business to void.
 *
 * The customer pressing Pay on the booking in their account asks the same
 * with `draft` (DEC-297: an invoice is numbered once the business sends
 * it, paid or not): an invoice the business sent is re-linked as it is;
 * else the booking's draft — no number, no issue date — carries the token,
 * made once and found again. It is numbered and issued when its money
 * arrives (`confirmHoldInTx`, then `markBookingPaidInTx`), or when the
 * business sends it ("Send a pay link" here, or Issue on Invoices). A
 * cancelled booking's draft is voided with its link.
 *
 * Saroh sends nothing itself yet (A14, D17): the link is handed back to be
 * copied.
 */

type Tx = Prisma.TransactionClient;

/** Why a cancelled booking's draft was voided. */
export const BOOKING_CANCELLED_REASON = "The booking was cancelled.";

// Kept in `booking-hold.ts`, which the webhook's draft payment reads too.
export { PAID_ALREADY };

interface Snapshot {
    service?: { priceCents?: unknown; currency?: unknown };
}

/** The price and currency the booking was made at, else the service's. */
function termsOf(
    snapshot: unknown,
    service: { priceCents: number | null; currency: string | null },
): { priceCents: number; currency: string } {
    const s = (snapshot as Snapshot | null)?.service;
    return {
        priceCents:
            typeof s?.priceCents === "number"
                ? s.priceCents
                : (service.priceCents ?? 0),
        currency:
            typeof s?.currency === "string"
                ? s.currency
                : (service.currency ?? "INR"),
    };
}

/**
 * Issue (or re-link) the booking's invoice and mint its pay token, under the
 * invoice's and then the booking's row lock (the webhook's order). Returns
 * the token — the only time it exists outside its hash. The caller has
 * authorized, and checked a provider is connected. With `draft` (the
 * customer asking, DEC-297) nothing is issued: the booking's draft carries
 * the token. Without it, a draft the customer made is the one issued.
 */
export async function bookingPayLinkInTx(
    tx: Tx,
    input: {
        organizationId: string;
        bookingId: string;
        actorUserId: string | null;
        now: Date;
        /** The customer asked: a draft, numbered only once sent or paid. */
        draft?: boolean;
    },
): Promise<{ invoiceId: string; token: string }> {
    const { organizationId, bookingId, now } = input;
    await lockBookingInTx(tx, bookingId);
    const booking = await tx.booking.findFirst({
        where: { id: bookingId, organizationId },
        select: {
            id: true,
            status: true,
            paidWith: true,
            courseEnrollmentId: true,
            orderId: true,
            startAt: true,
            timezone: true,
            contactId: true,
            bookerName: true,
            bookerEmail: true,
            snapshot: true,
            service: {
                select: {
                    id: true,
                    name: true,
                    priceCents: true,
                    currency: true,
                    gstRate: true,
                    sacCode: true,
                },
            },
        },
    });
    if (!booking) throw new NotFoundException("Booking not found");
    if (booking.status === "CANCELLED") {
        throw new ConflictException(
            "This booking is cancelled, so there's nothing to pay.",
        );
    }
    if (booking.status === "PENDING") {
        throw new ConflictException(
            "This booking is waiting on the customer's own online payment.",
        );
    }
    // A treatment's visit is paid for on its order (E9, DEC-050): a visit
    // is never invoiced on its own.
    if (booking.orderId) {
        throw new ConflictException(
            "This visit is part of a treatment, so it's paid for on its order.",
        );
    }
    // A course's session is paid for with the course, on its enrolment's
    // invoice (ADR-007); a link per session would charge for it twice.
    if (booking.courseEnrollmentId) {
        throw new ConflictException(
            "This session is part of a course, so it's paid for with the course.",
        );
    }
    if (booking.paidWith && PAID_ALREADY.includes(booking.paidWith)) {
        throw new ConflictException("This booking is already paid.");
    }
    const terms = termsOf(booking.snapshot, booking.service);
    if (terms.priceCents <= 0) {
        throw new ConflictException(
            "This booking has no price, so there's nothing to pay.",
        );
    }

    const { token, tokenHash } = mintPayToken();
    // Due by the session; a booking already under way, today.
    const dueAt = booking.startAt > now ? booking.startAt : now;
    const existing = await tx.invoice.findFirst({
        where: {
            organizationId,
            bookingId,
            kind: "INVOICE",
            source: "BOOKING",
            status: { in: ["DRAFT", "ISSUED", "PAID"] },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, status: true },
    });
    if (existing?.status === "PAID") {
        throw new ConflictException("This booking is already paid.");
    }
    if (existing) {
        // The business sends the customer's draft: it is numbered now.
        if (existing.status === "DRAFT" && !input.draft) {
            await issueBookingDraftInTx(
                tx,
                organizationId,
                existing.id,
                now,
                dueAt,
            );
        }
        await tx.invoice.update({
            where: { id: existing.id },
            data: { payTokenHash: tokenHash, payLinkCreatedAt: now },
        });
        return { invoiceId: existing.id, token };
    }

    const profile = await loadTaxProfile(tx, organizationId);
    // A bill the business chose to send: a tax invoice never goes out
    // with a rate nobody chose (`gst-rate-required.ts`). A link already
    // out, above, is paper already issued and is left as it is.
    assertRatesSet(profile.registered, [
        {
            kind: "SERVICE",
            id: booking.service.id,
            name: booking.service.name,
            rate: booking.service.gstRate,
        },
    ]);
    const gst = await contactBillToGst(tx, organizationId, booking.contactId);
    const doc = buildManualInvoice(
        [
            {
                description: holdLineDescription(
                    booking.service.name,
                    booking.startAt,
                    booking.timezone,
                ),
                quantity: 1,
                unitCents: terms.priceCents,
                rateBps: rateToBps(booking.service.gstRate?.toString() ?? null),
                code: booking.service.sacCode,
                priceMode: bookedPriceMode(booking.snapshot),
            },
        ],
        profile,
        gst.billToState,
        0,
    );
    const issued = !input.draft;
    const number = issued
        ? await numberFor(tx, organizationId, profile, "INVOICE", now)
        : null;
    const created = await tx.invoice.create({
        data: {
            organizationId,
            status: issued ? "ISSUED" : "DRAFT",
            number,
            kind: "INVOICE",
            source: "BOOKING",
            bookingId,
            contactId: booking.contactId,
            billToName: booking.bookerName,
            billToEmail: booking.bookerEmail,
            ...gst,
            currency: terms.currency,
            ...documentColumns(doc),
            issuedAt: issued ? now : null,
            // A draft is given its date when it is issued.
            dueAt: issued ? dueAt : null,
            payTokenHash: tokenHash,
            payLinkCreatedAt: now,
            createdByUserId: input.actorUserId,
        },
        select: { id: true },
    });
    await writeDocumentLines(tx, organizationId, created.id, doc);
    return { invoiceId: created.id, token };
}

/**
 * The booking's invoice was paid online (the webhook, under the invoice's
 * row lock): the booking reads as paid online, unless it was cancelled or
 * is already paid another way. Returns whether it changed.
 */
export async function markBookingPaidInTx(
    tx: Tx,
    bookingId: string,
): Promise<boolean> {
    const { count } = await tx.booking.updateMany({
        where: {
            id: bookingId,
            status: "CONFIRMED",
            OR: [{ paidWith: null }, { paidWith: { notIn: PAID_ALREADY } }],
        },
        data: { paidWith: "PAID" },
    });
    return count > 0;
}

/**
 * A cancelled booking's pay link stops working: nobody should be able to
 * pay for a place they no longer have. The issued invoice stays, unpaid,
 * for the business to void (DEC-023: an issued invoice never changes here).
 * The customer's draft (DEC-297) was never paper: it is voided, as a
 * released hold's is, so a payment already under way still finds it and
 * is recorded as owed back. Returns whether a link or draft was retired,
 * for the caller to close its open checkouts after the commit.
 */
export async function retirePayLinkInTx(
    tx: Tx,
    bookingId: string,
    now: Date = new Date(),
): Promise<boolean> {
    const drafts = await tx.invoice.updateMany({
        where: {
            bookingId,
            kind: "INVOICE",
            source: "BOOKING",
            status: "DRAFT",
        },
        data: {
            status: "VOID",
            voidedAt: now,
            voidReason: BOOKING_CANCELLED_REASON,
            payTokenHash: null,
            payLinkCreatedAt: null,
        },
    });
    const links = await tx.invoice.updateMany({
        where: {
            bookingId,
            kind: "INVOICE",
            source: "BOOKING",
            status: "ISSUED",
            payTokenHash: { not: null },
        },
        data: { payTokenHash: null, payLinkCreatedAt: null },
    });
    return drafts.count + links.count > 0;
}

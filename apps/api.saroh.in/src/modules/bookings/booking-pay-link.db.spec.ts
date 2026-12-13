/**
 * "Send a pay link" for a booking against a real Postgres (E4): the
 * booking's invoice is issued once, numbered, at the booked price; asking
 * again re-links it; cancelling retires the link; another business's booking
 * is a 404. The customer asking from their account makes a draft, numbered
 * only when paid or sent (DEC-297). Runs in the integration project
 * (TEST_DATABASE_URL).
 */
import { ConflictException, NotFoundException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import { giveBusinessDetails } from "../../../test/business-details";
import type { OrganizationContext } from "../../common/types/organization-context";
import type { InvoiceInputDto } from "../invoices/dto";
import {
    CUSTOMER_PAYING_DRAFT,
    InvoicesService,
} from "../invoices/invoices.service";
import { hashPayToken } from "../invoices/pay-token";
import { confirmHoldInTx } from "./booking-hold";
import { bookingPayLinkInTx, markBookingPaidInTx } from "./booking-pay-link";
import { BookingsService } from "./bookings.service";

const bookings = new BookingsService();
const NOW = new Date("2026-09-27T09:00:00.000Z");

let owner: OrganizationContext;
let other: OrganizationContext;
let serviceId: string;
let freeServiceId: string;
let contactId: string;

async function book(service = serviceId, startAt = "2026-09-29T05:30:00Z") {
    const start = new Date(startAt);
    return prisma.booking.create({
        data: {
            organizationId: owner.organizationId,
            serviceId: service,
            contactId,
            startAt: start,
            endAt: new Date(start.getTime() + 30 * 60_000),
            timezone: "Asia/Kolkata",
            status: "CONFIRMED",
            bookerName: "Priya Raman",
            bookerEmail: "priya@example.com",
            snapshot: {
                service: {
                    priceCents: service === serviceId ? 80_000 : 0,
                    currency: "INR",
                },
            },
        },
    });
}

beforeAll(async () => {
    const [org, rival] = await Promise.all([
        prisma.organization.create({
            data: { name: "Kavi Dental", slug: `e4-pay-${process.pid}` },
        }),
        prisma.organization.create({
            data: { name: "Another clinic", slug: `e4-pay-o-${process.pid}` },
        }),
    ]);
    await giveBusinessDetails(org.id);
    const user = await prisma.user.create({
        data: { email: `e4-pay-${process.pid}@example.in` },
    });
    owner = { organizationId: org.id, userId: user.id, role: "OWNER" };
    other = { organizationId: rival.id, userId: "user_2", role: "OWNER" };
    await prisma.merchantPaymentProvider.create({
        data: {
            organizationId: org.id,
            provider: "RAZORPAY",
            publicKey: "rzp_test_Kavi1",
            encryptedCredentials: "x",
            credentialsIv: "x",
            credentialsAuthTag: "x",
        },
    });
    contactId = (
        await prisma.contact.create({
            data: {
                organizationId: org.id,
                email: "priya@example.com",
                firstName: "Priya",
                lastName: "Raman",
            },
        })
    ).id;
    serviceId = (
        await prisma.service.create({
            data: {
                organizationId: org.id,
                name: "Check-up",
                durationMinutes: 30,
                // Raised since the booking was made at ₹800.
                priceCents: 90_000,
                currency: "INR",
                timezone: "Asia/Kolkata",
            },
        })
    ).id;
    freeServiceId = (
        await prisma.service.create({
            data: {
                organizationId: org.id,
                name: "Free consult",
                durationMinutes: 30,
                timezone: "Asia/Kolkata",
            },
        })
    ).id;
});

describe("a booking's pay link (E4, real database)", () => {
    it("issues one numbered invoice at the booked price, and re-links it when asked again", async () => {
        const booking = await book();
        const first = await bookings.payLink(owner, booking.id, NOW);
        const invoices = await prisma.invoice.findMany({
            where: { bookingId: booking.id },
        });
        expect(invoices).toHaveLength(1);
        expect(invoices[0]).toMatchObject({
            status: "ISSUED",
            source: "BOOKING",
            kind: "INVOICE",
            contactId,
            billToEmail: "priya@example.com",
            payTokenHash: hashPayToken(first.token),
        });
        expect(invoices[0]!.number).toBeTruthy();
        expect(invoices[0]!.total.toString()).toBe("800");
        expect(invoices[0]!.dueAt).toEqual(booking.startAt);

        const second = await bookings.payLink(owner, booking.id, NOW);
        const again = await prisma.invoice.findMany({
            where: { bookingId: booking.id },
        });
        expect(again).toHaveLength(1);
        expect(again[0]!.payTokenHash).toBe(hashPayToken(second.token));
        expect(second.token).not.toBe(first.token);
    });

    it("cancelling the booking retires its link and leaves the invoice issued", async () => {
        const booking = await book(serviceId, "2026-09-30T05:30:00Z");
        await bookings.payLink(owner, booking.id, NOW);
        await bookings.cancelBooking(owner, booking.id, NOW);
        const [invoice] = await prisma.invoice.findMany({
            where: { bookingId: booking.id },
        });
        expect(invoice).toMatchObject({ status: "ISSUED", payTokenHash: null });
        await expect(
            bookings.payLink(owner, booking.id, NOW),
        ).rejects.toBeInstanceOf(ConflictException);
    });

    it("a paid link marks the booking paid online", async () => {
        const booking = await book(serviceId, "2026-10-01T05:30:00Z");
        await bookings.payLink(owner, booking.id, NOW);
        await prisma.$transaction((tx) => markBookingPaidInTx(tx, booking.id));
        await expect(
            prisma.booking.findUnique({ where: { id: booking.id } }),
        ).resolves.toMatchObject({ paidWith: "PAID" });
        await expect(bookings.payLink(owner, booking.id, NOW)).rejects.toThrow(
            "already paid",
        );
    });

    describe("Home's Turn down cancels only what still awaits payment (review #11)", () => {
        it("turns down a booking whose link nobody has paid", async () => {
            const booking = await book(serviceId, "2026-10-02T05:30:00Z");
            await bookings.payLink(owner, booking.id, NOW);
            const cancelled = await bookings.cancelBooking(
                owner,
                booking.id,
                NOW,
                { ifUnpaid: true },
            );
            expect(cancelled.status).toBe("CANCELLED");
        });

        it('refuses 409 "They just paid" when the link was paid during the hold, and the booking stands', async () => {
            const booking = await book(serviceId, "2026-10-03T05:30:00Z");
            await bookings.payLink(owner, booking.id, NOW);
            // The webhook, inside Undo's ten seconds.
            await prisma.$transaction(async (tx) => {
                await tx.invoice.updateMany({
                    where: { bookingId: booking.id },
                    data: { status: "PAID", paidAt: NOW, paidCents: 80_000 },
                });
                await markBookingPaidInTx(tx, booking.id);
            });
            const refused = bookings.cancelBooking(owner, booking.id, NOW, {
                ifUnpaid: true,
            });
            await expect(refused).rejects.toBeInstanceOf(ConflictException);
            await expect(refused).rejects.toMatchObject({
                response: {
                    message: "They just paid. The booking stands.",
                    details: { reason: "paid" },
                },
            });
            await expect(
                prisma.booking.findUnique({ where: { id: booking.id } }),
            ).resolves.toMatchObject({ status: "CONFIRMED", paidWith: "PAID" });
        });

        it("refuses a pay-now hold the webhook confirmed meanwhile", async () => {
            const booking = await book(serviceId, "2026-10-04T05:30:00Z");
            // Confirmed and paid by the booking page's own checkout.
            await prisma.booking.update({
                where: { id: booking.id },
                data: { paidWith: "PAID" },
            });
            await expect(
                bookings.cancelBooking(owner, booking.id, NOW, {
                    ifUnpaid: true,
                }),
            ).rejects.toBeInstanceOf(ConflictException);
        });

        it("still lets a hold nobody paid go", async () => {
            const start = new Date("2026-10-05T05:30:00Z");
            const hold = await prisma.booking.create({
                data: {
                    organizationId: owner.organizationId,
                    serviceId,
                    contactId,
                    startAt: start,
                    endAt: new Date(start.getTime() + 30 * 60_000),
                    timezone: "Asia/Kolkata",
                    status: "PENDING",
                    holdExpiresAt: new Date(NOW.getTime() + 15 * 60_000),
                    bookerName: "Priya Raman",
                    bookerEmail: "priya@example.com",
                    snapshot: {
                        service: { priceCents: 80_000, currency: "INR" },
                    },
                },
            });
            const letGo = await bookings.cancelBooking(owner, hold.id, NOW, {
                ifUnpaid: true,
            });
            expect(letGo.status).not.toBe("PENDING");
        });
    });

    it("refuses an unpriced booking, and another business's", async () => {
        const free = await book(freeServiceId, "2026-10-02T05:30:00Z");
        await expect(bookings.payLink(owner, free.id, NOW)).rejects.toThrow(
            "no price",
        );
        const booking = await book(serviceId, "2026-10-03T05:30:00Z");
        await expect(
            bookings.payLink(other, booking.id, NOW),
        ).rejects.toBeInstanceOf(NotFoundException);
        await expect(
            prisma.invoice.count({ where: { bookingId: booking.id } }),
        ).resolves.toBe(0);
    });

    it("says to connect a provider while Razorpay lacks its public key id (DEC-054)", async () => {
        const booking = await book(serviceId, "2026-10-04T05:30:00Z");
        await prisma.merchantPaymentProvider.updateMany({
            where: { organizationId: owner.organizationId },
            data: { publicKey: null },
        });
        try {
            await expect(
                bookings.payLink(owner, booking.id, NOW),
            ).rejects.toThrow("Connect a payment provider");
            await expect(
                prisma.invoice.count({ where: { bookingId: booking.id } }),
            ).resolves.toBe(0);
        } finally {
            await prisma.merchantPaymentProvider.updateMany({
                where: { organizationId: owner.organizationId },
                data: { publicKey: "rzp_test_Kavi1" },
            });
        }
    });
});

describe("the customer asking to pay: a draft until paid or sent (DEC-297, real database)", () => {
    const ask = (bookingId: string) =>
        prisma.$transaction((tx) =>
            bookingPayLinkInTx(tx, {
                organizationId: owner.organizationId,
                bookingId,
                actorUserId: null,
                now: NOW,
                draft: true,
            }),
        );

    /** The webhook's write for the draft's payment, as `applyInvoiceSuccess` makes it. */
    async function pay(invoiceId: string, bookingId: string, cents = 80_000) {
        const intent = await prisma.paymentIntent.create({
            data: {
                organizationId: owner.organizationId,
                invoiceId,
                provider: "RAZORPAY",
                providerIntentId: `order_${invoiceId}_${cents}`,
                amountCents: cents,
                currency: "INR",
                status: "SUCCEEDED",
            },
        });
        return prisma.$transaction(async (tx) => {
            const held = await confirmHoldInTx(tx, {
                invoiceId,
                organizationId: owner.organizationId,
                now: NOW,
                payment: {
                    paymentIntentId: intent.id,
                    amountCents: cents,
                    reference: "pay_dec297",
                    note: "Paid online through Razorpay",
                    receivedAt: NOW,
                },
            });
            if (held === "billed") await markBookingPaidInTx(tx, bookingId);
            return held;
        });
    }

    it("makes one unnumbered draft, finds it again, and numbers it when paid", async () => {
        const booking = await book(serviceId, "2026-10-10T05:30:00Z");
        const first = await ask(booking.id);
        const draft = await prisma.invoice.findUniqueOrThrow({
            where: { id: first.invoiceId },
        });
        expect(draft).toMatchObject({
            status: "DRAFT",
            number: null,
            issuedAt: null,
            source: "BOOKING",
            payTokenHash: hashPayToken(first.token),
        });
        expect(draft.total.toString()).toBe("800");

        const second = await ask(booking.id);
        expect(second.invoiceId).toBe(first.invoiceId);
        await expect(
            prisma.invoice.count({ where: { bookingId: booking.id } }),
        ).resolves.toBe(1);

        await expect(pay(first.invoiceId, booking.id)).resolves.toBe("billed");
        const paid = await prisma.invoice.findUniqueOrThrow({
            where: { id: first.invoiceId },
        });
        expect(paid.status).toBe("PAID");
        expect(paid.number).toBeTruthy();
        expect(paid.issuedAt).toEqual(NOW);
        await expect(
            prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }),
        ).resolves.toMatchObject({ status: "CONFIRMED", paidWith: "PAID" });
    });

    it("the team can't edit the draft the customer is paying; paid for another amount, it stays a draft (M1)", async () => {
        const booking = await book(serviceId, "2026-10-14T05:30:00Z");
        const asked = await ask(booking.id);
        await expect(
            new InvoicesService().updateDraft(owner, asked.invoiceId, {
                lines: [
                    { description: "Check-up", quantity: 1, unitPrice: "900" },
                ],
            } as InvoiceInputDto),
        ).rejects.toThrow(CUSTOMER_PAYING_DRAFT);

        // A checkout opened for another amount (an edit before this rule):
        // nothing is numbered, and the caller owes the money back.
        await expect(pay(asked.invoiceId, booking.id, 90_000)).resolves.toBe(
            "amount-changed",
        );
        await expect(
            prisma.invoice.findUniqueOrThrow({
                where: { id: asked.invoiceId },
            }),
        ).resolves.toMatchObject({ status: "DRAFT", number: null });
        await expect(
            prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }),
        ).resolves.toMatchObject({ paidWith: null });
    });

    it("paid with a pack after the customer pressed Pay: the draft stays unnumbered (L1)", async () => {
        const booking = await book(serviceId, "2026-10-15T05:30:00Z");
        const asked = await ask(booking.id);
        await prisma.booking.update({
            where: { id: booking.id },
            data: { paidWith: "PACK" },
        });
        await expect(pay(asked.invoiceId, booking.id)).resolves.toBe(
            "already-paid",
        );
        await expect(
            prisma.invoice.findUniqueOrThrow({
                where: { id: asked.invoiceId },
            }),
        ).resolves.toMatchObject({ status: "DRAFT", number: null });
        await expect(
            prisma.invoicePayment.count({
                where: { invoiceId: asked.invoiceId },
            }),
        ).resolves.toBe(0);
    });

    it("the business sending a link numbers that same draft", async () => {
        const booking = await book(serviceId, "2026-10-11T05:30:00Z");
        const asked = await ask(booking.id);
        const sent = await bookings.payLink(owner, booking.id, NOW);
        const [invoice, ...more] = await prisma.invoice.findMany({
            where: { bookingId: booking.id },
        });
        expect(more).toHaveLength(0);
        expect(invoice).toMatchObject({
            id: asked.invoiceId,
            status: "ISSUED",
            issuedAt: NOW,
            dueAt: booking.startAt,
            payTokenHash: hashPayToken(sent.token),
        });
        expect(invoice!.number).toBeTruthy();
    });

    it("an invoice the business sent is re-linked unchanged", async () => {
        const booking = await book(serviceId, "2026-10-12T05:30:00Z");
        await bookings.payLink(owner, booking.id, NOW);
        const before = await prisma.invoice.findFirstOrThrow({
            where: { bookingId: booking.id },
        });
        const asked = await ask(booking.id);
        const after = await prisma.invoice.findUniqueOrThrow({
            where: { id: asked.invoiceId },
        });
        expect(after.id).toBe(before.id);
        expect(after.status).toBe("ISSUED");
        expect(after.number).toBe(before.number);
        expect(after.payTokenHash).toBe(hashPayToken(asked.token));
    });

    it("cancelling the booking voids the draft and its link", async () => {
        const booking = await book(serviceId, "2026-10-13T05:30:00Z");
        const asked = await ask(booking.id);
        await bookings.cancelBooking(owner, booking.id, NOW);
        await expect(
            prisma.invoice.findUniqueOrThrow({
                where: { id: asked.invoiceId },
            }),
        ).resolves.toMatchObject({
            status: "VOID",
            number: null,
            payTokenHash: null,
        });
    });
});

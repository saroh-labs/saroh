jest.mock("@saroh/database", () => ({
    prisma: {
        booking: { findFirst: jest.fn() },
        merchantPaymentProvider: { count: jest.fn() },
        $transaction: jest.fn(),
    },
}));
jest.mock("../invoices/payments-on", () => ({ paymentsOn: jest.fn() }));
jest.mock("../billing/online-payments-plan", () => ({
    planTakesOnlinePayment: jest.fn(),
}));
jest.mock("../bookings/booking-pay-link", () => ({
    bookingPayLinkInTx: jest.fn(),
}));
jest.mock("../invoices/business-details", () => ({
    assertBusinessDetails: jest.fn(),
}));
jest.mock("../invoices/pay-link-url", () => ({
    payLinkUrlFor: jest.fn(
        (_org: string, token: string) => `https://pay.example.com/pay/${token}`,
    ),
}));
jest.mock("./account-bookings-view", () => ({ dueView: jest.fn() }));
jest.mock("./account-booking-rules", () => ({
    ROW_SELECT: {},
    ownBookingsWhere: (c: { organizationId: string; contactId: string }) => ({
        organizationId: c.organizationId,
        contactId: c.contactId,
    }),
}));
// The real limiters are Redis's; the specs hand in their own.
jest.mock("../rate-limits/shared-window", () => ({
    SharedRateLimiter: jest.fn(),
}));
jest.mock("../payments/public-key", () => ({
    OPENS_CHECKOUT: { publicKey: { not: null } },
}));

import {
    BadRequestException,
    ConflictException,
    HttpException,
    HttpStatus,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import { planTakesOnlinePayment } from "../billing/online-payments-plan";
import { bookingPayLinkInTx } from "../bookings/booking-pay-link";
import { FixedWindowRateLimiter } from "../bookings/rate-limiter";
import { assertBusinessDetails } from "../invoices/business-details";
import { paymentsOn } from "../invoices/payments-on";
import {
    NOTHING_DUE,
    PAY_AT_BUSINESS,
    payableByLink,
    payBookingLink,
    takeBookingPay,
    withPayOnline,
} from "./account-booking-pay";
import type { Row } from "./account-booking-rules";
import type { AccountBookingRow } from "./account-bookings-view";
import { dueView } from "./account-bookings-view";

const ctx = { organizationId: "org_1", contactId: "con_1", accountId: "acc_1" };
const DUE = { amount: "800.00", currency: "INR" };

const findBooking = prisma.booking.findFirst as jest.Mock;
const providers = prisma.merchantPaymentProvider.count as jest.Mock;
const transaction = prisma.$transaction as jest.Mock;
const link = bookingPayLinkInTx as jest.Mock;
const invoiceRead = jest.fn();

function row(invoices: { kind: string; status: string }[] = []) {
    return { id: "bk_1", status: "CONFIRMED", invoices } as unknown as Row;
}

function online(on = true) {
    (paymentsOn as jest.Mock).mockResolvedValue(on);
    (planTakesOnlinePayment as jest.Mock).mockResolvedValue(true);
    providers.mockResolvedValue(1);
}

beforeEach(() => {
    jest.clearAllMocks();
    online();
    (dueView as jest.Mock).mockReturnValue(DUE);
    findBooking.mockResolvedValue(row());
    transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
        fn({ invoice: { findUniqueOrThrow: invoiceRead } }),
    );
    link.mockResolvedValue({ invoiceId: "inv_1", token: "tok_1" });
    invoiceRead.mockResolvedValue({ total: "800.00", paidCents: 0 });
});

describe("payableByLink", () => {
    it("pays a booking with no paper yet, or its one invoice issued", () => {
        expect(payableByLink(row(), DUE)).toBe(true);
        expect(
            payableByLink(row([{ kind: "INVOICE", status: "ISSUED" }]), DUE),
        ).toBe(true);
    });

    it("never a deposit's balance, nothing due, or a booking not confirmed", () => {
        expect(
            payableByLink(
                row([
                    { kind: "INVOICE", status: "PAID" },
                    { kind: "SUPPLEMENTARY", status: "ISSUED" },
                ]),
                DUE,
            ),
        ).toBe(false);
        expect(payableByLink(row(), null)).toBe(false);
        expect(
            payableByLink({ ...row(), status: "CANCELLED" } as Row, DUE),
        ).toBe(false);
    });
});

describe("payBookingLink", () => {
    it("answers the pay page for the customer's own booking", async () => {
        await expect(payBookingLink(ctx, "bk_1")).resolves.toEqual({
            url: "https://pay.example.com/pay/tok_1",
        });
        // Found by its id and the signed-in customer's business and contact.
        expect(findBooking.mock.calls[0][0].where).toEqual({
            id: "bk_1",
            organizationId: "org_1",
            contactId: "con_1",
        });
        // The customer asking makes a draft, never a numbered invoice
        // (DEC-297): only the business sending it numbers it.
        expect(link.mock.calls[0][1]).toMatchObject({
            organizationId: "org_1",
            bookingId: "bk_1",
            actorUserId: null,
            draft: true,
        });
    });

    it("is a 404 for another customer's booking or a pay-now hold", async () => {
        findBooking.mockResolvedValueOnce(null);
        await expect(payBookingLink(ctx, "bk_x")).rejects.toBeInstanceOf(
            NotFoundException,
        );
        findBooking.mockResolvedValueOnce({ ...row(), status: "PENDING" });
        await expect(payBookingLink(ctx, "bk_1")).rejects.toBeInstanceOf(
            NotFoundException,
        );
        expect(link).not.toHaveBeenCalled();
    });

    it("refuses when nothing is due", async () => {
        (dueView as jest.Mock).mockReturnValue(null);
        await expect(payBookingLink(ctx, "bk_1")).rejects.toThrow(NOTHING_DUE);
        expect(link).not.toHaveBeenCalled();
    });

    it("makes no link while the business doesn't take money online", async () => {
        online(false);
        await expect(payBookingLink(ctx, "bk_1")).rejects.toThrow(
            PAY_AT_BUSINESS,
        );
        online();
        providers.mockResolvedValue(0);
        await expect(payBookingLink(ctx, "bk_1")).rejects.toThrow(
            PAY_AT_BUSINESS,
        );
        expect(link).not.toHaveBeenCalled();
    });

    it("keeps nothing when the invoice would charge other than the due", async () => {
        invoiceRead.mockResolvedValue({ total: "1000.00", paidCents: 0 });
        await expect(payBookingLink(ctx, "bk_1")).rejects.toThrow(
            PAY_AT_BUSINESS,
        );
        // A part paid by hand leaves exactly the due: paid.
        invoiceRead.mockResolvedValue({ total: "1000.00", paidCents: 20000 });
        await expect(payBookingLink(ctx, "bk_1")).resolves.toEqual({
            url: "https://pay.example.com/pay/tok_1",
        });
    });

    it("says the team's refusals to the customer as can't-pay-online", async () => {
        (assertBusinessDetails as jest.Mock).mockRejectedValueOnce(
            new BadRequestException("Add your business details first"),
        );
        const error = await payBookingLink(ctx, "bk_1").catch(
            (e: unknown) => e,
        );
        expect(error).toBeInstanceOf(ConflictException);
        expect((error as Error).message).toBe(PAY_AT_BUSINESS);
    });
});

describe("withPayOnline", () => {
    const view = (due: AccountBookingRow["due"]) =>
        ({ due, payOnline: false }) as AccountBookingRow;

    it("asks the business nothing when nothing is due", async () => {
        const [shown] = await withPayOnline("org_1", [[row(), view(null)]]);
        expect(shown.payOnline).toBe(false);
        expect(paymentsOn).not.toHaveBeenCalled();
    });

    it("offers Pay only on a payable row while online payment is on", async () => {
        const shown = await withPayOnline("org_1", [
            [row(), view(DUE)],
            [row([{ kind: "INVOICE", status: "PAID" }]), view(DUE)],
        ]);
        expect(shown.map((r) => r.payOnline)).toEqual([true, false]);
        online(false);
        const [off] = await withPayOnline("org_1", [[row(), view(DUE)]]);
        expect(off.payOnline).toBe(false);
    });
});

describe("takeBookingPay", () => {
    it("refuses past a booking's own limit with a 429", async () => {
        const limiters = {
            perBooking: new FixedWindowRateLimiter(1, 60_000),
            perAccount: new FixedWindowRateLimiter(10, 60_000),
        };
        await takeBookingPay(ctx, "bk_1", limiters);
        const error = await takeBookingPay(ctx, "bk_1", limiters).catch(
            (e: unknown) => e,
        );
        expect((error as HttpException).getStatus()).toBe(
            HttpStatus.TOO_MANY_REQUESTS,
        );
        await expect(
            takeBookingPay(ctx, "bk_2", limiters),
        ).resolves.toBeUndefined();
    });
});

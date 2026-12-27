import {
    Body,
    Controller,
    Get,
    Header,
    HttpCode,
    HttpException,
    HttpStatus,
    Post,
    Query,
    UseGuards,
} from "@nestjs/common";

import { prisma } from "@saroh/database";
import { notTakingOrders } from "../billing/paused-errors";
import type { PublicCredit } from "../bookings/booking-credit";
import type { OwnStart } from "../bookings/own-bookings";
import { ownStarts } from "../bookings/own-bookings";
import type { PublicBookingResult } from "../bookings/public-bookings.controller";
import { publicBookingResult } from "../bookings/public-bookings.controller";
import { PublicBookingsService } from "../bookings/public-bookings.service";
import { recordWhatsappOptIn } from "../messages/opt-in-consent";
import { siteTakingBookings } from "../orders/checkout-paused";
import type { PayInstructionsView } from "../organizations/business-pay-instructions";
import { businessPayInstructionsOf } from "../organizations/business-pay-instructions";
import { SharedRateLimiter } from "../rate-limits/shared-window";
import type { CustomerContext } from "./customer-context.decorator";
import { CurrentCustomer } from "./customer-context.decorator";
import { CustomerSessionGuard } from "./customer-session.guard";
import {
    AccountBookDto,
    AccountCreditQueryDto,
    AccountOwnStartsQueryDto,
} from "./dto";
import type { NoticeReach } from "./notice-reach";
import { contactReach } from "./notice-reach";
import type { SiteRelay } from "./site-relay";
import { RelayContext } from "./site-relay";

/**
 * "Already booked" reads per visitor (the relayed client address): the page
 * reads once per two weeks shown and again on "Show later dates", so 30 a
 * minute is room for a busy page, not for a scraper. Exported so a spec can
 * spend it.
 */
export const OWN_STARTS_PER_MINUTE = 30;
export const ownStartsLimiter = new SharedRateLimiter(
    "site-bookings-mine",
    OWN_STARTS_PER_MINUTE,
    60_000,
);
/**
 * The same reads per signed-in account (C1-2, DEC-302), so one account
 * can't read past the limit by changing the relayed address.
 */
export const ownStartsAccountLimiter = new SharedRateLimiter(
    "site-bookings-mine-account",
    OWN_STARTS_PER_MINUTE,
    60_000,
);

/**
 * Booking as a signed-in customer (round-2 plan A, A9; ADR-011), mounted at
 * `POST /public/site-accounts/bookings`. It is how every merchant site's
 * booking page books now: sign-in is always on, and there is no guest path.
 *
 * Behind {@link CustomerSessionGuard}: the site's signed relay and a live
 * session for that very site, so the business is the one the host resolves
 * to and the handler runs in its RLS context. The booker is the account's
 * contact, and the booking names the account. The same person holding the
 * same session twice is a 409 "You're already booked for this."
 *
 * Registered by `BookingsModule`, which owns the booking service and its
 * rate limiter; it lives here with the other customer routes.
 */
@Controller("public/site-accounts")
@UseGuards(CustomerSessionGuard)
export class AccountBookingsController {
    constructor(private readonly bookings: PublicBookingsService) {}

    @Post("bookings")
    @HttpCode(HttpStatus.CREATED)
    @Header("Cache-Control", "no-store")
    async book(
        @CurrentCustomer() customer: CustomerContext,
        @RelayContext() relay: SiteRelay,
        @Body() dto: AccountBookDto,
    ): Promise<
        PublicBookingResult & {
            payInstructions?: PayInstructionsView | null;
            /**
             * How they hear it is booked (A14's reach): the page says "We've
             * emailed ‹address›" only when an email goes.
             */
            reach?: NoticeReach;
        }
    > {
        // A website a move to a lower plan paused takes no bookings (#800).
        if (
            !(await siteTakingBookings(
                customer.organizationId,
                customer.siteId,
            ))
        ) {
            throw notTakingOrders("bookings");
        }
        const { booking, payToken } = await this.bookings.bookOnline(
            dto.serviceId,
            {
                startAt: dto.startAt,
                bookerName: dto.bookerName,
                // Replaced by the account's own before anything is written.
                bookerEmail: "",
                idempotencyKey: dto.idempotencyKey,
                staffId: dto.staffId,
                pay: dto.pay,
                locationType: dto.locationType,
                intakeNote: dto.intakeNote,
                bookerPhone: dto.bookerPhone,
                packPurchaseId: dto.packPurchaseId,
                subscriptionId: dto.subscriptionId,
                // The QR code's tag, if the page's address carried one.
                sourceTag: dto.source,
            },
            // The visitor's address, as the site's server relayed it: the
            // API only ever sees that server's.
            relay.clientHash,
            new Date(),
            {
                organizationId: customer.organizationId,
                accountId: customer.accountId,
                contactId: customer.contactId,
                siteId: customer.siteId,
            },
        );
        if (dto.whatsappOptIn) {
            await recordWhatsappOptIn(customer, "site:booking");
        }
        const result = {
            ...publicBookingResult(booking, payToken),
            // Never a reason to lose the answer: the booking is made. A
            // read that fails promises no email.
            ...(await contactReach(
                prisma,
                customer.organizationId,
                customer.contactId,
            )
                .then((reach) => ({ reach }))
                .catch(() => ({}))),
        };
        // Booked to pay at the desk (R32): how to pay the business ahead,
        // if it says — the customer's own booking, in the business the
        // session resolved to.
        return booking.paidWith === "DESK" &&
            !payToken &&
            result.state === "CONFIRMED"
            ? {
                  ...result,
                  payInstructions: await businessPayInstructionsOf(
                      customer.organizationId,
                  ),
              }
            : result;
    }

    /**
     * The credit the pay step offers (A10): one class from the customer's
     * own pack or membership for this service at this time, or null. The
     * booking names what this gave it (`pay: "CREDIT"`) and is checked
     * again under the pack's or the membership's lock.
     */
    /**
     * "Already booked" (plan 2026-12-07-001 U4, KTD-9): the customer's own
     * confirmed bookings and live pay-now holds of one service over at most
     * two weeks, so the booking page can mark them before the press. Behind
     * the customer session, not the account-area switch: booking needs
     * sign-in whether or not the account area is on. Limited per visitor
     * (the relayed client address) and per account in Redis; past either,
     * the busy answer, and the page carries on without marks.
     */
    @Get("bookings/mine")
    @Header("Cache-Control", "no-store")
    async mine(
        @CurrentCustomer() customer: CustomerContext,
        @RelayContext() relay: SiteRelay,
        @Query() query: AccountOwnStartsQueryDto,
    ): Promise<{ starts: OwnStart[] }> {
        if (
            !(await ownStartsLimiter.take(relay.clientHash)) ||
            !(await ownStartsAccountLimiter.take(
                `${customer.organizationId}:${customer.accountId}`,
            ))
        ) {
            throw new HttpException(
                "Too many requests. Try again shortly.",
                HttpStatus.TOO_MANY_REQUESTS,
            );
        }
        return {
            starts: await ownStarts(
                customer,
                query.serviceId,
                query.from,
                query.to,
            ),
        };
    }

    @Get("bookings/credit")
    @Header("Cache-Control", "no-store")
    credit(
        @CurrentCustomer() customer: CustomerContext,
        @Query() query: AccountCreditQueryDto,
    ): Promise<{ credit: PublicCredit | null }> {
        return this.bookings.creditFor(
            {
                organizationId: customer.organizationId,
                accountId: customer.accountId,
                contactId: customer.contactId,
            },
            query.serviceId,
            query.startAt,
        );
    }
}

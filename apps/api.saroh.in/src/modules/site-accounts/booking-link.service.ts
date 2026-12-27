import {
    HttpException,
    Injectable,
    NotFoundException,
    Optional,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import { BookingEventType } from "../bookings/booking-event-type";
import { loadBookingRules } from "../bookings/booking-rules";
import { reminderSettings } from "../bookings/reminder-settings";
import { assertNotDemo } from "../organizations/organization-lifecycle.gate";
import type { WindowLimiter } from "../rate-limits/shared-window";
import { SharedRateLimiter } from "../rate-limits/shared-window";
import type { Ctx } from "./account-booking-rules";
import type {
    AccountBookingRow,
    AccountCancelResult,
    AccountTimes,
} from "./account-bookings-view";
import { AccountBookingsService } from "./account-bookings.service";
import { takeBookingChange } from "./booking-change-limit";
import { verifyBookingLink } from "./booking-link";
import { siteCodeSecret } from "./site-secrets";

/** What `/b/‹token›` on the business's site draws (board FD-VG3-2A). */
export interface PublicBookingLink {
    /**
     * - `open`: it can be moved or cancelled from here;
     * - `started`: the link has ended with the start;
     * - `cancelled`: it was cancelled already (`cancelledBy`);
     * - `class-cancelled`: the business cancelled the class.
     */
    state: "open" | "started" | "cancelled" | "class-cancelled";
    business: string;
    /** "Kabir A.": who it is for, without the whole name. */
    who: string | null;
    /** The business's public phone, for "to move, call …". */
    phone: string | null;
    /** After the free-cancel time: "Free up my place anyway", or no cancel. */
    afterFreeCancel: "FREE_UP" | "HIDE";
    /** Moving online closes this long before the start; null: no rule. */
    latestBookingMinutes: number | null;
    /** When it was cancelled, for "Already cancelled". */
    cancelledAt: string | null;
    /** Who cancelled it; null: not cancelled, or a request that ran out. */
    cancelledBy: "CUSTOMER" | "BUSINESS" | null;
    booking: AccountBookingRow;
}

/** Reads per visitor per minute: a reload is fine, a scraper is not. */
const READS_PER_WINDOW = 30;
const READ_WINDOW_MS = 60_000;

/**
 * Who a link's move or cancel counts against: the customer's site account
 * when they have one, so the link and the account share one daily cap
 * (review L5); else the contact.
 */
async function asChanger(ctx: Ctx): Promise<Ctx> {
    const account = await prisma.customerAccount.findFirst({
        where: {
            organizationId: ctx.organizationId,
            contactId: ctx.contactId,
            status: { not: "REMOVED" },
        },
        select: { id: true },
    });
    return { ...ctx, accountId: account?.id ?? `contact:${ctx.contactId}` };
}

/** A cancel with nobody of the team on it is the customer's own. */
function cancelledBy(
    cancel: { actorUserId: string | null; data: unknown } | null,
): PublicBookingLink["cancelledBy"] {
    if (!cancel) return null;
    if (cancel.actorUserId) return "BUSINESS";
    // A class called off, or a request that ended (DEC-308), carries data.
    return cancel.data === null ? "CUSTOMER" : null;
}

function notFound(): never {
    throw new NotFoundException("Booking not found");
}

/**
 * The reminder's Move and Cancel link (DEC-314): no session, so everything
 * hangs on the signed token (`booking-link.ts`) and the site the page is
 * on. The token names a booking; the site names the business, and the
 * booking is read only in that business, so a link opened on another
 * business's site is not found. The booking's own customer is the one the
 * moves and cancels are made as, through the account's own rules and
 * writes (`AccountBookingsService`): the history reads "by the customer".
 *
 * Opening it changes nothing: the move and the cancel are POSTs the page
 * sends when a button is pressed. It works until the booking starts.
 * While the business asks for a sign-in code instead (`links: CODE`),
 * the link is not found.
 */
@Injectable()
export class BookingLinkService {
    constructor(
        private readonly bookings: AccountBookingsService,
        @Optional()
        // In Redis, so every replica shares one window (review L5).
        private readonly limiter: WindowLimiter = new SharedRateLimiter(
            "booking-link-read",
            READS_PER_WINDOW,
            READ_WINDOW_MS,
        ),
    ) {}

    async read(
        siteId: string,
        token: string,
        visitor: string | undefined,
        now: Date = new Date(),
    ): Promise<PublicBookingLink> {
        await this.limit(visitor);
        const { ctx, booking } = await this.resolve(siteId, token);
        const [row, settings, rules, profile, org, cancel] = await Promise.all([
            this.bookings.one(ctx, booking.id, now),
            reminderSettings(prisma, ctx.organizationId),
            loadBookingRules(prisma, ctx.organizationId),
            prisma.businessProfile.findUnique({
                where: { organizationId: ctx.organizationId },
                select: { phone: true },
            }),
            prisma.organization.findUnique({
                where: { id: ctx.organizationId },
                select: { name: true },
            }),
            booking.status === "CANCELLED"
                ? prisma.bookingEvent.findFirst({
                      where: {
                          bookingId: booking.id,
                          type: BookingEventType.Cancelled,
                      },
                      orderBy: { createdAt: "desc" },
                      select: {
                          createdAt: true,
                          data: true,
                          actorUserId: true,
                      },
                  })
                : null,
        ]);
        const classCancelled =
            cancel?.data !== null &&
            typeof cancel?.data === "object" &&
            (cancel.data as { classCancelled?: unknown }).classCancelled ===
                true;
        const state: PublicBookingLink["state"] =
            booking.status === "CANCELLED"
                ? classCancelled
                    ? "class-cancelled"
                    : "cancelled"
                : booking.startAt.getTime() <= now.getTime()
                  ? "started"
                  : "open";
        return {
            state,
            business: org?.name ?? "",
            who: booking.who,
            phone: profile?.phone ?? null,
            afterFreeCancel: settings.afterFreeCancel,
            latestBookingMinutes: rules.latestBookingMinutes,
            cancelledAt: cancel?.createdAt.toISOString() ?? null,
            cancelledBy: cancelledBy(cancel),
            booking: row,
        };
    }

    async times(
        siteId: string,
        token: string,
        visitor: string | undefined,
    ): Promise<AccountTimes> {
        await this.limit(visitor);
        const { ctx, booking } = await this.resolve(siteId, token);
        return this.bookings.moveTimes(ctx, booking.id);
    }

    async move(
        siteId: string,
        token: string,
        startAt: string,
    ): Promise<AccountBookingRow> {
        const { ctx, booking } = await this.resolve(siteId, token);
        // A demo's customers change nothing (DEC-188).
        await assertNotDemo(ctx.organizationId);
        await takeBookingChange(await asChanger(ctx), booking.id);
        return this.bookings.move(ctx, booking.id, startAt);
    }

    async cancel(siteId: string, token: string): Promise<AccountCancelResult> {
        const { ctx, booking } = await this.resolve(siteId, token);
        await assertNotDemo(ctx.organizationId);
        if (booking.status !== "CANCELLED") {
            const settings = await reminderSettings(prisma, ctx.organizationId);
            // Past the free-cancel time with Cancel hidden: they message the
            // business instead (the page offers no button).
            if (
                settings.afterFreeCancel === "HIDE" &&
                booking.freeCancelUntil !== null &&
                Date.now() > booking.freeCancelUntil.getTime()
            ) {
                throw new HttpException(
                    {
                        message:
                            "It's past the free-cancel time. Send the business a message instead.",
                        details: { reason: "late" },
                    },
                    409,
                );
            }
        }
        await takeBookingChange(await asChanger(ctx), booking.id);
        return this.bookings.cancel(ctx, booking.id);
    }

    private async limit(visitor: string | undefined): Promise<void> {
        if (!(await this.limiter.take(visitor ?? "unknown"))) {
            throw new HttpException(
                "Too many requests for this link. Try again shortly.",
                429,
            );
        }
    }

    /** The token's booking on this site's business, as its own customer. */
    private async resolve(siteId: string, token: string) {
        const link = verifyBookingLink(siteCodeSecret(), token);
        if (!link) notFound();
        const site = await prisma.site.findFirst({
            where: {
                id: siteId,
                deletedAt: null,
                currentPublicationId: { not: null },
            },
            select: { organizationId: true },
        });
        if (!site) notFound();
        const organizationId = site.organizationId;
        const [booking, settings] = await Promise.all([
            prisma.booking.findFirst({
                where: { id: link.bookingId, organizationId },
                select: {
                    id: true,
                    status: true,
                    startAt: true,
                    freeCancelUntil: true,
                    contactId: true,
                    bookerName: true,
                    contact: { select: { firstName: true, lastName: true } },
                },
            }),
            reminderSettings(prisma, organizationId),
        ]);
        // A pay-now hold, a booking with no customer, or a business that
        // asks for a sign-in code instead: not found, as a forged link is.
        if (
            !booking?.contactId ||
            booking.status === "PENDING" ||
            settings.links !== "LINK"
        ) {
            notFound();
        }
        const ctx: Ctx = {
            organizationId,
            contactId: booking.contactId,
            accountId: "",
        };
        const first =
            [
                booking.contact?.firstName?.trim(),
                booking.bookerName?.trim().split(/\s+/)[0],
            ].find(Boolean) ?? "";
        const last = booking.contact?.lastName?.trim().charAt(0) ?? "";
        return {
            ctx,
            booking: {
                ...booking,
                who: first ? `${first}${last ? ` ${last}.` : ""}` : null,
            },
        };
    }
}

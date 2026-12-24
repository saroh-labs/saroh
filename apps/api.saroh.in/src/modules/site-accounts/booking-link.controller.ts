import {
    Body,
    Controller,
    Get,
    Header,
    Headers,
    HttpCode,
    HttpStatus,
    Param,
    Post,
    UseGuards,
} from "@nestjs/common";

import { ClientAddress } from "../../common/decorators/client-address.decorator";
import { PublicSiteOnlineGuard } from "../../common/guards/public-site-online.guard";
import type {
    AccountBookingRow,
    AccountCancelResult,
    AccountTimes,
} from "./account-bookings-view";
import type { PublicBookingLink } from "./booking-link.service";
import { BookingLinkService } from "./booking-link.service";
import { AccountBookingTimeDto } from "./dto";
import { SITE_RELAY_HEADER, visitorKey } from "./site-relay";

/**
 * A reminder's Move and Cancel link (DEC-314), read and used by saroh.app's
 * `/b/‹token›` page on the site it is opened on:
 * `public/sites/:siteId/booking-link/:token` (GET the booking, GET free
 * times, POST move, POST cancel). No sign-in: the signed token is the key,
 * for this one booking until it starts. Opening it never changes anything.
 *
 * The token is a credential, so nothing is cached, indexed or passed on in
 * a Referer, and the path is logged with it replaced
 * (`common/logging/redact.ts`).
 */
@Controller("public/sites")
@UseGuards(PublicSiteOnlineGuard)
export class BookingLinkController {
    constructor(private readonly links: BookingLinkService) {}

    @Get(":siteId/booking-link/:token")
    @Header("Cache-Control", "no-store")
    @Header("Referrer-Policy", "no-referrer")
    @Header("X-Robots-Tag", "noindex, nofollow")
    read(
        @Param("siteId") siteId: string,
        @Param("token") token: string,
        @ClientAddress() ip: string,
        @Headers(SITE_RELAY_HEADER) relay: string | undefined,
    ): Promise<PublicBookingLink> {
        return this.links.read(siteId, token, visitorKey(ip, relay));
    }

    @Get(":siteId/booking-link/:token/times")
    @Header("Cache-Control", "no-store")
    @Header("Referrer-Policy", "no-referrer")
    @Header("X-Robots-Tag", "noindex, nofollow")
    times(
        @Param("siteId") siteId: string,
        @Param("token") token: string,
        @ClientAddress() ip: string,
        @Headers(SITE_RELAY_HEADER) relay: string | undefined,
    ): Promise<AccountTimes> {
        return this.links.times(siteId, token, visitorKey(ip, relay));
    }

    @Post(":siteId/booking-link/:token/move")
    @HttpCode(HttpStatus.OK)
    @Header("Cache-Control", "no-store")
    move(
        @Param("siteId") siteId: string,
        @Param("token") token: string,
        @Body() dto: AccountBookingTimeDto,
    ): Promise<AccountBookingRow> {
        return this.links.move(siteId, token, dto.startAt);
    }

    @Post(":siteId/booking-link/:token/cancel")
    @HttpCode(HttpStatus.OK)
    @Header("Cache-Control", "no-store")
    cancel(
        @Param("siteId") siteId: string,
        @Param("token") token: string,
    ): Promise<AccountCancelResult> {
        return this.links.cancel(siteId, token);
    }
}

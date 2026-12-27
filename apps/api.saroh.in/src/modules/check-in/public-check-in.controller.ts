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

import { SharedRateLimiter } from "../rate-limits/shared-window";
import { AccountAreaGuard } from "../site-accounts/account-area";
import type { CustomerContext } from "../site-accounts/customer-context.decorator";
import { CurrentCustomer } from "../site-accounts/customer-context.decorator";
import { CustomerSessionGuard } from "../site-accounts/customer-session.guard";
import { resolveSiteHost } from "../site-accounts/site-host";
import type { SiteRelay } from "../site-accounts/site-relay";
import { RelayContext, SiteRelayGuard } from "../site-accounts/site-relay";
import type { CheckInLook } from "./check-in-look";
import { lookOf } from "./check-in-look";
import {
    sameSecret,
    settingsOf,
    tabletCode,
    tabletCodeChangesIn,
    tabletKeyOf,
} from "./check-in-settings";
import { PosterQueryDto, ScanDto, TabletQueryDto } from "./check-in.dto";
import type { ScanAnswer } from "./scan";
import { scan, wayOf } from "./scan";

export const SCANS_PER_MINUTE = 10;
const scanLimiter = new SharedRateLimiter(
    "check-in-scan",
    SCANS_PER_MINUTE,
    60_000,
);
const scanAccountLimiter = new SharedRateLimiter(
    "check-in-scan-account",
    SCANS_PER_MINUTE,
    60_000,
);
const pageLimiter = new SharedRateLimiter("check-in-page", 30, 60_000);

function tooMany(): never {
    throw new HttpException(
        "Too many tries. Wait a minute, or tell the desk your name.",
        HttpStatus.TOO_MANY_REQUESTS,
    );
}

export interface PosterState {
    state: "ok" | "off" | "old";
    business: string;
    page: CheckInLook["scanPage"];
}

/**
 * The scan page on the business's site (`/in`, DEC-313). Every call comes
 * from the site's own server (the signed relay); the member's own scan is
 * behind their site session, the same one sign-in makes.
 */
@Controller("public")
export class PublicCheckInController {
    /** Signed out: is this poster (or tablet code) still good here? */
    @Get("check-in/poster")
    @UseGuards(SiteRelayGuard)
    @Header("Cache-Control", "no-store")
    async poster(
        @RelayContext() relay: SiteRelay,
        @Query() q: PosterQueryDto,
    ): Promise<PosterState> {
        if (!(await pageLimiter.take(relay.clientHash))) tooMany();
        const site = await resolveSiteHost(relay.host);
        const row = await prisma.checkInSettings.findUnique({
            where: { organizationId: site.organizationId },
        });
        const page = lookOf(row?.look).scanPage;
        if (!row) return { state: "old", business: site.businessName, page };
        const way = wayOf(
            { ...settingsOf(row), organizationId: row.organizationId },
            q,
            Date.now(),
        );
        return {
            state: way === "off" || way === "old" ? way : "ok",
            business: site.businessName,
            page,
        };
    }

    /** The tablet at the desk: today's code, while the tablet way is on. */
    @Get("check-in/tablet")
    @UseGuards(SiteRelayGuard)
    @Header("Cache-Control", "no-store")
    async tablet(
        @RelayContext() relay: SiteRelay,
        @Query() q: TabletQueryDto,
    ): Promise<{
        state: "ok" | "off" | "old";
        code: string | null;
        changesInMs: number;
        business: string;
    }> {
        if (!(await pageLimiter.take(relay.clientHash))) tooMany();
        const site = await resolveSiteHost(relay.host);
        const row = await prisma.checkInSettings.findUnique({
            where: { organizationId: site.organizationId },
        });
        const now = Date.now();
        const base = {
            business: site.businessName,
            changesInMs: tabletCodeChangesIn(now),
        };
        if (
            !row ||
            !sameSecret(q.key, tabletKeyOf(row.organizationId, row.posterKey))
        ) {
            return { ...base, state: "old", code: null };
        }
        if (!row.kiosk) return { ...base, state: "off", code: null };
        return {
            ...base,
            state: "ok",
            code: tabletCode(row.organizationId, row.posterKey, now),
        };
    }

    /** Signed in: what a tap on Check in would do. Saves nothing. */
    @Get("site-accounts/check-in")
    @UseGuards(AccountAreaGuard, CustomerSessionGuard)
    @Header("Cache-Control", "no-store")
    async preview(
        @CurrentCustomer() customer: CustomerContext,
        @Query() q: ScanDto,
    ): Promise<ScanAnswer> {
        if (
            !(await pageLimiter.take(
                `${customer.organizationId}:${customer.accountId}`,
            ))
        ) {
            tooMany();
        }
        return scan(customer, q, new Date(), false);
    }

    /** Signed in: check in. One visit a day; a class in the window is marked Came. */
    @Post("site-accounts/check-in")
    @UseGuards(AccountAreaGuard, CustomerSessionGuard)
    @HttpCode(200)
    @Header("Cache-Control", "no-store")
    async checkIn(
        @RelayContext() relay: SiteRelay,
        @CurrentCustomer() customer: CustomerContext,
        @Body() dto: ScanDto,
    ): Promise<ScanAnswer> {
        if (
            !(await scanLimiter.take(relay.clientHash)) ||
            !(await scanAccountLimiter.take(
                `${customer.organizationId}:${customer.accountId}`,
            ))
        ) {
            tooMany();
        }
        return scan(customer, dto, new Date(), true);
    }
}

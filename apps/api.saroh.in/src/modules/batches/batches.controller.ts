import {
    Body,
    Controller,
    Delete,
    Get,
    Header,
    Headers,
    HttpCode,
    Param,
    Patch,
    Post,
    UseGuards,
} from "@nestjs/common";

import { ClientAddress } from "../../common/decorators/client-address.decorator";
import { OrgContext } from "../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../common/guards/organization.guard";
import { PublicSiteOnlineGuard } from "../../common/guards/public-site-online.guard";
import type { OrganizationContext } from "../../common/types/organization-context";
import { PublicTimetableService } from "../bookings/public-timetable";
import { ModuleEnforcementGuard } from "../capabilities/module-enforcement.guard";
import { RequireModule } from "../capabilities/require-module.decorator";
import { AccountAreaGuard } from "../site-accounts/account-area";
import { takeBookingChange } from "../site-accounts/booking-change-limit";
import type { CustomerContext } from "../site-accounts/customer-context.decorator";
import { CurrentCustomer } from "../site-accounts/customer-context.decorator";
import { CustomerSessionGuard } from "../site-accounts/customer-session.guard";
import { SITE_RELAY_HEADER, visitorKey } from "../site-accounts/site-relay";
import {
    BatchCheckDto,
    BatchDto,
    DecideDto,
    JoinBatchDto,
    PlanAccessDto,
    UpdateBatchSettingsDto,
} from "./batches.dto";
import type {
    BatchCheck,
    BatchDetail,
    BatchesView,
    BatchRow,
    BatchSettingsView,
    PlanAccessView,
} from "./batches.service";
import { BatchesService } from "./batches.service";
import type {
    JoinResult,
    MemberBatches,
    PublicBatches,
} from "./member-batches";
import { MemberBatchesService } from "./member-batches";

/** Bookings › Batches and Batch settings (DEC-312, DEC-315). */
@Controller("organizations/:organizationId/batches")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("APPOINTMENTS")
export class BatchesController {
    constructor(private readonly batches: BatchesService) {}

    @Get()
    list(@OrgContext() ctx: OrganizationContext): Promise<BatchesView> {
        return this.batches.list(ctx);
    }

    @Get("settings")
    settings(
        @OrgContext() ctx: OrganizationContext,
    ): Promise<BatchSettingsView> {
        return this.batches.settings(ctx);
    }

    @Patch("settings")
    updateSettings(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: UpdateBatchSettingsDto,
    ): Promise<BatchSettingsView> {
        return this.batches.updateSettings(ctx, dto);
    }

    @Post("check")
    @HttpCode(200)
    check(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: BatchCheckDto,
    ): Promise<BatchCheck> {
        return this.batches.check(ctx, dto);
    }

    @Get("plans/:planId")
    planAccess(
        @OrgContext() ctx: OrganizationContext,
        @Param("planId") planId: string,
    ): Promise<PlanAccessView> {
        return this.batches.planAccess(ctx, planId);
    }

    @Patch("plans/:planId")
    setPlanAccess(
        @OrgContext() ctx: OrganizationContext,
        @Param("planId") planId: string,
        @Body() dto: PlanAccessDto,
    ): Promise<PlanAccessView> {
        return this.batches.setPlanAccess(ctx, planId, dto);
    }

    @Get(":id")
    detail(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
    ): Promise<BatchDetail> {
        return this.batches.detail(ctx, id);
    }

    @Post()
    @HttpCode(201)
    create(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: BatchDto,
    ): Promise<BatchRow> {
        return this.batches.create(ctx, dto);
    }

    @Patch(":id")
    update(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
        @Body() dto: BatchDto,
    ): Promise<BatchRow> {
        return this.batches.update(ctx, id, dto);
    }

    @Post(":id/stop")
    @HttpCode(200)
    stop(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
    ): Promise<BatchRow> {
        return this.batches.stop(ctx, id);
    }

    @Post(":id/resume")
    @HttpCode(200)
    resume(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
    ): Promise<BatchRow> {
        return this.batches.resume(ctx, id);
    }

    @Delete(":id")
    @HttpCode(204)
    remove(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
    ): Promise<void> {
        return this.batches.remove(ctx, id);
    }

    @Post(":id/enrollments/:enrollmentId/decide")
    @HttpCode(204)
    decide(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
        @Param("enrollmentId") enrollmentId: string,
        @Body() dto: DecideDto,
    ): Promise<void> {
        return this.batches.decide(ctx, id, enrollmentId, dto.approve);
    }

    @Post(":id/enrollments/:enrollmentId/take-out")
    @HttpCode(204)
    takeOut(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
        @Param("enrollmentId") enrollmentId: string,
    ): Promise<void> {
        return this.batches.takeOut(ctx, id, enrollmentId);
    }
}

/** The site's batch cards, public (FD-VG6-1A). */
@Controller("public/sites")
@UseGuards(PublicSiteOnlineGuard)
export class PublicBatchesController {
    constructor(
        private readonly member: MemberBatchesService,
        private readonly timetable: PublicTimetableService,
    ) {}

    @Get(":siteId/batches")
    @Header("Cache-Control", "no-store")
    read(
        @Param("siteId") siteId: string,
        @ClientAddress() ip: string,
        @Headers(SITE_RELAY_HEADER) relay: string | undefined,
    ): Promise<PublicBatches> {
        return this.member.publicRead(
            siteId,
            visitorKey(ip, relay) ?? `site:${siteId}`,
            this.timetable,
        );
    }
}

/** A signed-in member's batches on the site (FD-VG6-2A). */
@Controller("public/site-accounts/batches")
@UseGuards(AccountAreaGuard, CustomerSessionGuard)
export class AccountBatchesController {
    constructor(private readonly member: MemberBatchesService) {}

    @Get()
    @Header("Cache-Control", "no-store")
    standing(
        @CurrentCustomer() customer: CustomerContext,
    ): Promise<MemberBatches> {
        return this.member.standing(customer);
    }

    @Post(":id/join")
    @HttpCode(201)
    async join(
        @CurrentCustomer() customer: CustomerContext,
        @Param("id") id: string,
        @Body() dto: JoinBatchDto,
    ): Promise<JoinResult> {
        // Each queues bookings and notices: counted per member (review L3).
        await takeBookingChange(customer, `batch:${id}`);
        return this.member.join(customer, id, dto, false);
    }

    @Post(":id/waitlist")
    @HttpCode(201)
    async waitlist(
        @CurrentCustomer() customer: CustomerContext,
        @Param("id") id: string,
        @Body() dto: JoinBatchDto,
    ): Promise<JoinResult> {
        // Each queues bookings and notices: counted per member (review L3).
        await takeBookingChange(customer, `batch:${id}`);
        return this.member.join(customer, id, dto, true);
    }

    @Post(":id/leave")
    @HttpCode(200)
    async leave(
        @CurrentCustomer() customer: CustomerContext,
        @Param("id") id: string,
    ): Promise<{ keptUntil: string; was: string }> {
        // Each queues bookings and notices: counted per member (review L3).
        await takeBookingChange(customer, `batch:${id}`);
        return this.member.leave(customer, id);
    }

    @Post(":id/take")
    @HttpCode(200)
    take(
        @CurrentCustomer() customer: CustomerContext,
        @Param("id") id: string,
    ): Promise<{ booked: number; status: "ACTIVE" | "PENDING" }> {
        return this.member.take(customer, id);
    }
}

import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    Param,
    Patch,
    Post,
    Query,
    UseGuards,
} from "@nestjs/common";

import { OrgContext } from "../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../common/guards/organization.guard";
import type { OrganizationContext } from "../../common/types/organization-context";
import { ModuleEnforcementGuard } from "../capabilities/module-enforcement.guard";
import { RequireModule } from "../capabilities/require-module.decorator";
import type { CheckInToday, VisitsOfContact } from "./check-in-views";
import {
    HandCheckInDto,
    MarkDto,
    UpdateCheckInSettingsDto,
    VisitsQueryDto,
} from "./check-in.dto";
import type { CheckInSettingsView, PersonOptions } from "./check-in.service";
import { CheckInService } from "./check-in.service";

/** Bookings › Check-in and Today (DEC-312, DEC-313). */
@Controller("organizations/:organizationId/check-in")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("APPOINTMENTS")
export class CheckInController {
    constructor(private readonly checkIn: CheckInService) {}

    @Get("settings")
    settings(
        @OrgContext() ctx: OrganizationContext,
    ): Promise<CheckInSettingsView> {
        return this.checkIn.settings(ctx);
    }

    @Patch("settings")
    update(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: UpdateCheckInSettingsDto,
    ): Promise<CheckInSettingsView> {
        return this.checkIn.updateSettings(ctx, dto);
    }

    /** "Print a new poster": old posters and the tablet link stop working. */
    @Post("settings/new-poster")
    @HttpCode(200)
    newPoster(
        @OrgContext() ctx: OrganizationContext,
    ): Promise<CheckInSettingsView> {
        return this.checkIn.newPoster(ctx);
    }

    @Get("today")
    today(@OrgContext() ctx: OrganizationContext): Promise<CheckInToday> {
        return this.checkIn.today(ctx);
    }

    @Post("bookings/:bookingId/mark")
    @HttpCode(200)
    mark(
        @OrgContext() ctx: OrganizationContext,
        @Param("bookingId") bookingId: string,
        @Body() dto: MarkDto,
    ): Promise<{ bookingId: string; outcome: string | null }> {
        return this.checkIn.mark(ctx, bookingId, dto.outcome);
    }

    /** Undo a class joined at the desk: that booking, and its credit back. */
    @Post("bookings/:bookingId/undo-join")
    @HttpCode(200)
    undoJoin(
        @OrgContext() ctx: OrganizationContext,
        @Param("bookingId") bookingId: string,
    ): Promise<{ bookingId: string }> {
        return this.checkIn.undoJoin(ctx, bookingId);
    }

    @Post("visits")
    @HttpCode(201)
    byHand(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: HandCheckInDto,
    ): Promise<{ visitId: string | null; bookingId: string | null }> {
        return this.checkIn.checkInByHand(ctx, dto);
    }

    @Delete("visits/:visitId")
    @HttpCode(204)
    removeVisit(
        @OrgContext() ctx: OrganizationContext,
        @Param("visitId") visitId: string,
    ): Promise<void> {
        return this.checkIn.removeVisit(ctx, visitId);
    }

    @Get("people/:contactId")
    person(
        @OrgContext() ctx: OrganizationContext,
        @Param("contactId") contactId: string,
    ): Promise<PersonOptions> {
        return this.checkIn.personOptions(ctx, contactId);
    }

    @Get("contacts/:contactId/visits")
    visits(
        @OrgContext() ctx: OrganizationContext,
        @Param("contactId") contactId: string,
        @Query() q: VisitsQueryDto,
    ): Promise<VisitsOfContact> {
        return this.checkIn.visitsOf(ctx, contactId, q.all === "1");
    }
}

import {
    Body,
    Controller,
    Get,
    Header,
    Patch,
    UseGuards,
} from "@nestjs/common";

import { OrgContext } from "../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../common/guards/organization.guard";
import type { OrganizationContext } from "../../common/types/organization-context";
import { ModuleEnforcementGuard } from "../capabilities/module-enforcement.guard";
import { RequireModule } from "../capabilities/require-module.decorator";
import { UpdateReminderSettingsDto } from "./reminder-settings.dto";
import type { ReminderSettingsView } from "./reminder-settings.service";
import { ReminderSettingsService } from "./reminder-settings.service";

/**
 * Bookings › Reminders (DEC-312, DEC-314):
 * `GET|PATCH organizations/:organizationId/booking-reminders`. Reads need
 * `booking:read`, changes `service:write`; the service says so in words.
 */
@Controller("organizations/:organizationId/booking-reminders")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
export class ReminderSettingsController {
    constructor(private readonly reminders: ReminderSettingsService) {}

    @Get()
    @RequireModule("APPOINTMENTS")
    @Header("Cache-Control", "no-store")
    read(
        @OrgContext() ctx: OrganizationContext,
    ): Promise<ReminderSettingsView> {
        return this.reminders.read(ctx);
    }

    @Patch()
    @RequireModule("APPOINTMENTS")
    update(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: UpdateReminderSettingsDto,
    ): Promise<ReminderSettingsView> {
        return this.reminders.update(ctx, dto);
    }
}

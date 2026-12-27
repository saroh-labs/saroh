import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Patch,
    Post,
    Put,
    UseGuards,
} from "@nestjs/common";

import { OrgContext } from "../../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../../common/guards/organization.guard";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { ModuleEnforcementGuard } from "../../capabilities/module-enforcement.guard";
import { RequireModule } from "../../capabilities/require-module.decorator";
import {
    CreateQuickReplyDto,
    MessagesSettingsDto,
    UpdateQuickReplyDto,
} from "./dto";
import { MessagesSettingsService } from "./messages-settings.service";

/**
 * Messages › Settings (DEC-306, U4) under `/organizations/:organizationId/inbox`:
 * quick replies, the inbox's team settings, and the WhatsApp opt-in link.
 * Not `messages/…`: Communications' `messages/:messageId` would take it.
 * The service asks `message:read` for reads and `comms:manage` for writes.
 */
@Controller("organizations/:organizationId/inbox")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("MESSAGES")
export class MessagesSettingsController {
    constructor(private readonly service: MessagesSettingsService) {}

    @Get("quick-replies")
    quickReplies(@OrgContext() ctx: OrganizationContext) {
        return this.service.listQuickReplies(ctx);
    }

    @Post("quick-replies")
    createQuickReply(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: CreateQuickReplyDto,
    ) {
        return this.service.createQuickReply(ctx, dto);
    }

    @Patch("quick-replies/:id")
    updateQuickReply(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
        @Body() dto: UpdateQuickReplyDto,
    ) {
        return this.service.updateQuickReply(ctx, id, dto);
    }

    @Delete("quick-replies/:id")
    @HttpCode(HttpStatus.NO_CONTENT)
    deleteQuickReply(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
    ) {
        return this.service.deleteQuickReply(ctx, id);
    }

    @Get("settings")
    settings(@OrgContext() ctx: OrganizationContext) {
        return this.service.settings(ctx);
    }

    @Put("settings")
    saveSettings(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: MessagesSettingsDto,
    ) {
        return this.service.saveSettings(ctx, dto);
    }

    @Get("opt-in")
    optIn(@OrgContext() ctx: OrganizationContext) {
        return this.service.optIn(ctx);
    }
}

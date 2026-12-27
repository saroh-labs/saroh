import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    Post,
    UseGuards,
} from "@nestjs/common";

import { OrgContext } from "../../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../../common/guards/organization.guard";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { ModuleEnforcementGuard } from "../../capabilities/module-enforcement.guard";
import { RequireModule } from "../../capabilities/require-module.decorator";
import { WhatsAppHealthService } from "../health/health.service";
import { WhatsAppConnectService } from "./connect.service";
import { ConnectWhatsAppDto, ManualWhatsAppDto } from "./dto";

/**
 * Messages › Channels and connecting WhatsApp (DEC-306, U2, WA1 and WA10),
 * under `/organizations/:organizationId/inbox` (not `/messages`, where Communications' `messages/:messageId` would answer first). The service asks
 * `message:read` for reads and `comms:manage` for writes.
 */
@Controller("organizations/:organizationId/inbox")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("MESSAGES")
export class WhatsAppConnectController {
    constructor(
        private readonly connects: WhatsAppConnectService,
        private readonly health: WhatsAppHealthService,
    ) {}

    /** Every channel's state, for Channels and the WhatsApp page. */
    @Get("channels")
    channels(@OrgContext() ctx: OrganizationContext) {
        return this.connects.channels(ctx);
    }

    /** The number's health and what needs the business (WA15). */
    @Get("whatsapp/health")
    whatsappHealth(@OrgContext() ctx: OrganizationContext) {
        return this.health.view(ctx);
    }

    /** Embedded Signup's app and configuration ids; 503 while unset. */
    @Get("whatsapp/signup-config")
    signupConfig(@OrgContext() ctx: OrganizationContext) {
        return this.connects.signupConfig(ctx);
    }

    @Post("whatsapp/connect")
    @HttpCode(200)
    connect(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: ConnectWhatsAppDto,
    ) {
        return this.connects.connect(ctx, dto);
    }

    /** Developer only (`MESSAGES_MANUAL_CONNECT=1`); a 404 otherwise. */
    @Post("whatsapp/manual")
    @HttpCode(200)
    manual(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: ManualWhatsAppDto,
    ) {
        return this.connects.manual(ctx, dto);
    }

    /** Disconnects the number; every conversation stays. */
    @Delete("whatsapp")
    disconnect(@OrgContext() ctx: OrganizationContext) {
        return this.connects.disconnect(ctx);
    }
}

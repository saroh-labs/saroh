import { Body, Controller, Get, Put, UseGuards } from "@nestjs/common";

import { OrgContext } from "../../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../../common/guards/organization.guard";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { ModuleEnforcementGuard } from "../../capabilities/module-enforcement.guard";
import { RequireModule } from "../../capabilities/require-module.decorator";
import { SaveWebchatDto } from "./dto";
import { WebchatService } from "./webchat.service";

/**
 * Messages › Website chat (WA13, DEC-306 U12) under
 * `/organizations/:organizationId/inbox/webchat`: on or off, the greeting
 * and what it asks. Reading needs `message:read`, saving `comms:manage`.
 */
@Controller("organizations/:organizationId/inbox/webchat")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("MESSAGES")
export class WebchatController {
    constructor(private readonly webchat: WebchatService) {}

    @Get()
    view(@OrgContext() ctx: OrganizationContext) {
        return this.webchat.view(ctx);
    }

    @Put()
    save(@OrgContext() ctx: OrganizationContext, @Body() dto: SaveWebchatDto) {
        return this.webchat.save(ctx, dto);
    }
}

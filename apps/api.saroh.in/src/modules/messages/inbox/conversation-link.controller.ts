import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    Param,
    Post,
    UseGuards,
} from "@nestjs/common";

import { OrgContext } from "../../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../../common/guards/organization.guard";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { ModuleEnforcementGuard } from "../../capabilities/module-enforcement.guard";
import { RequireModule } from "../../capabilities/require-module.decorator";
import { ConversationLinkService } from "./conversation-link.service";
import { LinkConversationDto } from "./dto";

/**
 * "Who is this?" (WA17, DEC-306) under
 * `/organizations/:organizationId/inbox/conversations/:id`: suggestions
 * (`message:read`), link and unlink (`message:write`). Under `inbox/`, not
 * `messages/`: Communications' `messages/:messageId` holds that path.
 */
@Controller("organizations/:organizationId/inbox/conversations/:id")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("MESSAGES")
export class ConversationLinkController {
    constructor(private readonly links: ConversationLinkService) {}

    @Get("link-suggestions")
    suggestions(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
    ) {
        return this.links.suggestions(ctx, id);
    }

    @Post("link")
    @HttpCode(200)
    link(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
        @Body() dto: LinkConversationDto,
    ) {
        return this.links.link(ctx, id, dto);
    }

    @Delete("link")
    unlink(@OrgContext() ctx: OrganizationContext, @Param("id") id: string) {
        return this.links.unlink(ctx, id);
    }
}

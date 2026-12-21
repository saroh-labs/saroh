import {
    Body,
    Controller,
    Get,
    Param,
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
import { AutomaticMessagesService } from "./automatic.service";
import { SaveAutomaticDto } from "./dto";

/**
 * Messages › Automatic messages (WA5, U7) under
 * `/organizations/:organizationId/inbox/automatic` (not `messages/…`:
 * Communications' `messages/:messageId` would take it). The service asks
 * `message:read` to read and `comms:manage` to change.
 */
@Controller("organizations/:organizationId/inbox/automatic")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("MESSAGES")
export class AutomaticMessagesController {
    constructor(private readonly service: AutomaticMessagesService) {}

    @Get()
    list(@OrgContext() ctx: OrganizationContext) {
        return this.service.list(ctx);
    }

    @Put(":rowKey")
    save(
        @OrgContext() ctx: OrganizationContext,
        @Param("rowKey") rowKey: string,
        @Body() dto: SaveAutomaticDto,
    ) {
        return this.service.save(ctx, rowKey.slice(0, 60), dto);
    }

    /** Turn a row on with Saroh's own template, sent to Meta (DEC-314). */
    @Post(":rowKey/suggested")
    useSuggested(
        @OrgContext() ctx: OrganizationContext,
        @Param("rowKey") rowKey: string,
    ) {
        return this.service.useSuggested(ctx, rowKey.slice(0, 60));
    }
}

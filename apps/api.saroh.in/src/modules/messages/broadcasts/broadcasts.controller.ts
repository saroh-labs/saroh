import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    Param,
    Post,
    Put,
    Query,
    UseGuards,
} from "@nestjs/common";

import { OrgContext } from "../../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../../common/guards/organization.guard";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { ModuleEnforcementGuard } from "../../capabilities/module-enforcement.guard";
import { RequireModule } from "../../capabilities/require-module.decorator";
import { BroadcastsService } from "./broadcasts.service";
import {
    EstimateBroadcastDto,
    SaveBroadcastDto,
    SendBroadcastDto,
} from "./dto";

/**
 * Messages › Broadcasts (WA4) and Costs (WA7), U6, under
 * `/organizations/:organizationId/inbox/…` (not `messages/…`:
 * Communications' `messages/:messageId` would take it). The service asks
 * `message:read` to read and `comms:manage` to change or send.
 */
@Controller("organizations/:organizationId/inbox")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("MESSAGES")
export class BroadcastsController {
    constructor(private readonly service: BroadcastsService) {}

    @Get("broadcasts")
    list(@OrgContext() ctx: OrganizationContext) {
        return this.service.list(ctx);
    }

    /** Before `broadcasts/:id`, which would take the word as an id. */
    @Get("broadcasts/estimate")
    estimate(
        @OrgContext() ctx: OrganizationContext,
        @Query() dto: EstimateBroadcastDto,
    ) {
        return this.service.estimate(ctx, dto);
    }

    @Get("broadcasts/:id")
    get(@OrgContext() ctx: OrganizationContext, @Param("id") id: string) {
        return this.service.get(ctx, id.slice(0, 40));
    }

    @Post("broadcasts")
    create(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: SaveBroadcastDto,
    ) {
        return this.service.create(ctx, dto);
    }

    @Put("broadcasts/:id")
    update(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
        @Body() dto: SaveBroadcastDto,
    ) {
        return this.service.update(ctx, id.slice(0, 40), dto);
    }

    @Delete("broadcasts/:id")
    @HttpCode(204)
    remove(@OrgContext() ctx: OrganizationContext, @Param("id") id: string) {
        return this.service.remove(ctx, id.slice(0, 40));
    }

    @Post("broadcasts/:id/send")
    @HttpCode(200)
    send(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
        @Body() dto: SendBroadcastDto,
    ) {
        return this.service.send(ctx, id.slice(0, 40), dto);
    }

    /** "Send me a test": to the member's own verified phone only. */
    @Post("broadcasts/:id/test")
    @HttpCode(200)
    sendTest(@OrgContext() ctx: OrganizationContext, @Param("id") id: string) {
        return this.service.sendTest(ctx, id.slice(0, 40));
    }

    @Post("broadcasts/:id/cancel")
    @HttpCode(200)
    cancel(@OrgContext() ctx: OrganizationContext, @Param("id") id: string) {
        return this.service.cancel(ctx, id.slice(0, 40));
    }

    @Get("costs")
    costs(@OrgContext() ctx: OrganizationContext) {
        return this.service.costs(ctx);
    }
}

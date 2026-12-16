import {
    Body,
    Controller,
    Get,
    HttpCode,
    Post,
    UseGuards,
} from "@nestjs/common";

import { OrgContext } from "../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../common/guards/organization.guard";
import type { OrganizationContext } from "../../common/types/organization-context";
import { CloseNoticeDto } from "./notices-closed.dto";
import type { NoticesClosedView } from "./notices-closed.service";
import { NoticesClosedService } from "./notices-closed.service";

/**
 * Notices the signed-in person closed (DEC-290), beside "Help improve
 * Saroh": no user id in the path, always the session's own.
 *
 * Not module-gated: it belongs to no module.
 */
@Controller("organizations/:organizationId/me/notices-closed")
@UseGuards(BetterAuthGuard, OrganizationGuard)
export class NoticesClosedController {
    constructor(private readonly notices: NoticesClosedService) {}

    @Get()
    read(@OrgContext() ctx: OrganizationContext): Promise<NoticesClosedView> {
        return this.notices.read(ctx);
    }

    @Post()
    @HttpCode(200)
    close(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: CloseNoticeDto,
    ): Promise<NoticesClosedView> {
        return this.notices.close(ctx, dto.key);
    }
}

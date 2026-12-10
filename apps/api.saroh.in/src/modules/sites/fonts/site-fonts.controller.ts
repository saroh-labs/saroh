import { Body, Controller, Param, Post, UseGuards } from "@nestjs/common";

import { OrgContext } from "../../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../../common/guards/organization.guard";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { ModuleEnforcementGuard } from "../../capabilities/module-enforcement.guard";
import { RequireModule } from "../../capabilities/require-module.decorator";
import { PrepareSiteFontDto } from "../dto";
import { FontMirrorService } from "./font-mirror.service";

/**
 * A Google family for a site (DEC-295): the editor's font picker asks for
 * one's files before it previews or uses it. `site:update`.
 */
@Controller("organizations/:organizationId/sites/:siteId/fonts")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("WEBSITE")
export class SiteFontsController {
    constructor(private readonly fonts: FontMirrorService) {}

    /** Mirror the family's files now, or queue it: `ready` says which. */
    @Post()
    prepare(
        @OrgContext() ctx: OrganizationContext,
        @Param("siteId") siteId: string,
        @Body() dto: PrepareSiteFontDto,
    ) {
        return this.fonts.prepareForSite(ctx, siteId, dto.family);
    }
}

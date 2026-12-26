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
import { UpdateMemberAccountDto } from "./member-account.dto";
import type { MemberAccountView } from "./member-account.service";
import { MemberAccountService } from "./member-account.service";

/**
 * Website › Member account (DEC-316):
 * `GET|PATCH organizations/:organizationId/member-account`.
 */
@Controller("organizations/:organizationId/member-account")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("WEBSITE")
export class MemberAccountController {
    constructor(private readonly memberAccount: MemberAccountService) {}

    @Get()
    @Header("Cache-Control", "no-store")
    read(@OrgContext() ctx: OrganizationContext): Promise<MemberAccountView> {
        return this.memberAccount.read(ctx);
    }

    @Patch()
    update(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: UpdateMemberAccountDto,
    ): Promise<MemberAccountView> {
        return this.memberAccount.update(ctx, dto);
    }
}

import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    Param,
    Post,
    Query,
    UseGuards,
} from "@nestjs/common";

import { OrgContext } from "../../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../../common/guards/organization.guard";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { ModuleEnforcementGuard } from "../../capabilities/module-enforcement.guard";
import { RequireModule } from "../../capabilities/require-module.decorator";
import { CreateTemplateDto, UseLibraryTemplateDto } from "./dto";
import { TemplatesService } from "./templates.service";

/** A library name or search as Meta writes them. */
const LIBRARY_WORDS = /^[\w .-]{1,80}$/;

/**
 * Messages › Templates (WA3, DEC-306), under
 * `/organizations/:organizationId/inbox/templates`. Gated on MESSAGES;
 * the service asks `message:read` for reads and `comms:manage` for writes.
 * `library` and `sync` sit above `:id`. The API prefix is `inbox`, not
 * `messages`: Communications' `GET messages/:messageId` would catch it.
 */
@Controller("organizations/:organizationId/inbox/templates")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("MESSAGES")
export class TemplatesController {
    constructor(private readonly templates: TemplatesService) {}

    @Get()
    list(@OrgContext() ctx: OrganizationContext) {
        return this.templates.list(ctx);
    }

    @Post("sync")
    @HttpCode(200)
    sync(@OrgContext() ctx: OrganizationContext) {
        return this.templates.sync(ctx);
    }

    @Get("library")
    library(
        @OrgContext() ctx: OrganizationContext,
        @Query("search") search?: string,
    ) {
        return this.templates.library(
            ctx,
            typeof search === "string" && LIBRARY_WORDS.test(search)
                ? search
                : undefined,
        );
    }

    @Post("library/:name")
    useLibrary(
        @OrgContext() ctx: OrganizationContext,
        @Param("name") name: string,
        @Body() dto: UseLibraryTemplateDto,
    ) {
        return this.templates.useLibrary(ctx, name.slice(0, 200), dto);
    }

    @Post()
    create(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: CreateTemplateDto,
    ) {
        return this.templates.create(ctx, dto);
    }

    @Get(":id")
    detail(@OrgContext() ctx: OrganizationContext, @Param("id") id: string) {
        return this.templates.detail(ctx, id);
    }

    @Delete(":id")
    @HttpCode(204)
    remove(@OrgContext() ctx: OrganizationContext, @Param("id") id: string) {
        return this.templates.remove(ctx, id);
    }
}

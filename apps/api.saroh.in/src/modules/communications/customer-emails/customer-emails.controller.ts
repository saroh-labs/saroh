import {
    Body,
    Controller,
    Get,
    HttpCode,
    Param,
    Post,
    Put,
    Query,
    UseGuards,
} from "@nestjs/common";

import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { OrgContext } from "../../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../../common/guards/organization.guard";
import type { OrganizationContext } from "../../../common/types/organization-context";
import type { AuthUser } from "../../../common/types/store-context";
import { ModuleEnforcementGuard } from "../../capabilities/module-enforcement.guard";
import { RequireModule } from "../../capabilities/require-module.decorator";
import { CustomerEmailsService } from "./customer-emails.service";
import {
    SaveEmailDraftDto,
    SaveEmailLookDraftDto,
    SendEmailTestDto,
} from "./dto";

/**
 * Emails (ADR-012, DEC-303, U7), under `/organizations/:organizationId`.
 * The service asks `message:read` for reads and `comms:manage` for writes.
 *
 * Reads are not module-gated, so what is sent stays readable with Emails
 * off; every write is gated on EMAILS. Registered after
 * `CommunicationsController`, so its `customer-emails/sender` wins over
 * `customer-emails/:key`; `look`, `overview` and `test-addresses` sit above `:key` here.
 */
@Controller("organizations/:organizationId/customer-emails")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
export class CustomerEmailsController {
    constructor(private readonly emails: CustomerEmailsService) {}

    @Get()
    list(@OrgContext() ctx: OrganizationContext) {
        return this.emails.list(ctx);
    }

    @Get("overview")
    overview(@OrgContext() ctx: OrganizationContext) {
        return this.emails.overview(ctx);
    }

    // ---- The Look ----
    @Get("look")
    look(@OrgContext() ctx: OrganizationContext) {
        return this.emails.look(ctx);
    }

    @Put("look/draft")
    @RequireModule("EMAILS")
    saveLookDraft(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: SaveEmailLookDraftDto,
    ) {
        return this.emails.saveLookDraft(ctx, dto);
    }

    @Post("look/publish")
    @RequireModule("EMAILS")
    @HttpCode(200)
    publishLook(@OrgContext() ctx: OrganizationContext) {
        return this.emails.publishLook(ctx);
    }

    @Post("look/reset")
    @RequireModule("EMAILS")
    @HttpCode(200)
    resetLook(@OrgContext() ctx: OrganizationContext) {
        return this.emails.resetLook(ctx);
    }

    /** Who a test can go to: this business's members with a verified address. */
    @Get("test-addresses")
    testAddresses(@OrgContext() ctx: OrganizationContext) {
        return this.emails.testAddresses(ctx);
    }

    // ---- One email ----
    @Get(":key")
    detail(@OrgContext() ctx: OrganizationContext, @Param("key") key: string) {
        return this.emails.detail(ctx, key);
    }

    /** Its sends, newest first, the last 90 days; `cursor`: the page before's last id. */
    @Get(":key/sends")
    sends(
        @OrgContext() ctx: OrganizationContext,
        @Param("key") key: string,
        @Query("cursor") cursor?: string,
    ) {
        return this.emails.sends(
            ctx,
            key,
            typeof cursor === "string" && /^[a-z0-9]{1,40}$/i.test(cursor)
                ? cursor
                : null,
        );
    }

    /** Who stopped it, newest first (DEC-305); read-only. */
    @Get(":key/stops")
    stops(@OrgContext() ctx: OrganizationContext, @Param("key") key: string) {
        return this.emails.stops(ctx, key);
    }

    @Put(":key/messages/:message/draft")
    @RequireModule("EMAILS")
    saveDraft(
        @OrgContext() ctx: OrganizationContext,
        @Param("key") key: string,
        @Param("message") message: string,
        @Body() dto: SaveEmailDraftDto,
    ) {
        return this.emails.saveDraft(ctx, key, message, dto);
    }

    @Post(":key/messages/:message/publish")
    @RequireModule("EMAILS")
    @HttpCode(200)
    publish(
        @OrgContext() ctx: OrganizationContext,
        @Param("key") key: string,
        @Param("message") message: string,
    ) {
        return this.emails.publish(ctx, key, message);
    }

    @Post(":key/messages/:message/discard")
    @RequireModule("EMAILS")
    @HttpCode(200)
    discard(
        @OrgContext() ctx: OrganizationContext,
        @Param("key") key: string,
        @Param("message") message: string,
    ) {
        return this.emails.discard(ctx, key, message);
    }

    @Post(":key/messages/:message/reset")
    @RequireModule("EMAILS")
    @HttpCode(200)
    reset(
        @OrgContext() ctx: OrganizationContext,
        @Param("key") key: string,
        @Param("message") message: string,
    ) {
        return this.emails.reset(ctx, key, message);
    }

    @Post(":key/messages/:message/test")
    @RequireModule("EMAILS")
    @HttpCode(200)
    sendTest(
        @OrgContext() ctx: OrganizationContext,
        @CurrentUser() user: AuthUser,
        @Param("key") key: string,
        @Param("message") message: string,
        @Body() dto: SendEmailTestDto,
    ) {
        return this.emails.sendTest(ctx, user, key, message, dto.memberUserId);
    }
}

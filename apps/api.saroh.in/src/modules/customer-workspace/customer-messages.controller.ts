import {
    Body,
    Controller,
    Get,
    Param,
    Put,
    Query,
    UseGuards,
} from "@nestjs/common";
import { IsIn, IsString } from "class-validator";

import { OrgContext } from "../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../common/guards/organization.guard";
import type { OrganizationContext } from "../../common/types/organization-context";
import { CustomerMessagesService } from "./customer-messages.service";
import { CONSENT_CHANNELS } from "./merge-plan";

class SetConsentDto {
    @IsString()
    @IsIn(CONSENT_CHANNELS)
    channel!: string;

    @IsString()
    @IsIn(["GRANTED", "REVOKED"])
    status!: string;
}

/**
 * A customer's Messages tab (WA14, DEC-306): every channel's messages,
 * newest first in pages (`?before=` the last page's `next`, `?channel=`
 * one channel), with `contact:read` and `message:read`; and how they hear
 * from you, read with `consent:read`, changed with `consent:write`. Not
 * module-gated: it is history. (`:contactId/timeline` stays the activity
 * timeline.)
 */
@Controller("organizations/:organizationId/customers/:contactId")
@UseGuards(BetterAuthGuard, OrganizationGuard)
export class CustomerMessagesController {
    constructor(private readonly messages: CustomerMessagesService) {}

    @Get("messages")
    timeline(
        @OrgContext() ctx: OrganizationContext,
        @Param("contactId") contactId: string,
        @Query("before") before?: string,
        @Query("channel") channel?: string,
    ) {
        return this.messages.timeline(ctx, contactId, {
            before:
                typeof before === "string" ? before.slice(0, 200) : undefined,
            channel: typeof channel === "string" ? channel : undefined,
        });
    }

    @Get("consents")
    consents(
        @OrgContext() ctx: OrganizationContext,
        @Param("contactId") contactId: string,
    ) {
        return this.messages.consents(ctx, contactId);
    }

    @Put("consents")
    setConsent(
        @OrgContext() ctx: OrganizationContext,
        @Param("contactId") contactId: string,
        @Body() dto: SetConsentDto,
    ) {
        return this.messages.setConsent(ctx, contactId, dto);
    }
}

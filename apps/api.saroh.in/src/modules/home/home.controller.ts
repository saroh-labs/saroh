import {
    BadRequestException,
    Body,
    Controller,
    Delete,
    Get,
    Header,
    HttpCode,
    Param,
    Post,
    Query,
    UseGuards,
} from "@nestjs/common";

import { OrgContext } from "../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../common/guards/organization.guard";
import type { OrganizationContext } from "../../common/types/organization-context";
import { NotificationsService } from "../notifications/notifications.service";
import { RecordDoneDto, SnoozeNeedDto } from "./dto";
import type { HomeDoneItem } from "./home-done";
import { recordDone, removeDone } from "./home-done";
import type { PriceReply } from "./home-send-prices";
import { draftPriceReply } from "./home-send-prices";
import { homeClock, snoozeNeed, unsnoozeNeed } from "./home-snooze";
import { HomeService } from "./home.service";

/**
 * The aggregated Home read model (#119). One request → the ranked next-actions
 * for the active Organization (± Project), so the client never fans out. Double-
 * guarded; the read respects the actor's role via the availability projection.
 */
@Controller("organizations/:organizationId/home")
@UseGuards(BetterAuthGuard, OrganizationGuard)
export class HomeController {
    constructor(
        private readonly home: HomeService,
        private readonly notifications: NotificationsService,
    ) {}

    /**
     * The shell's bell and badges (owner, 25 Nov 2026), read on every live
     * tick and after every save that moves them: counts alone, in one
     * call, instead of the rail's actions and the unread count apiece. A
     * role without notifications has none unread, as the bell always drew.
     */
    @Get("badges")
    @Header("Cache-Control", "no-store")
    async badges(@OrgContext() ctx: OrganizationContext) {
        const [unread, counts] = await Promise.all([
            this.notifications
                .unreadCount(ctx)
                .then((r) => r.count)
                .catch(() => 0),
            this.home.badges(this.input(ctx)),
        ]);
        return { unread, counts };
    }

    /**
     * `?parts=rail` was the shell's read (review #16), kept for an app
     * deployed before `badges`: the ranked actions
     * its badges count, without the sources only Home's page draws. Any
     * other value, or none, is the whole of Home.
     */
    @Get()
    get(
        @OrgContext() ctx: OrganizationContext,
        @Query("projectId") projectId?: string,
        @Query("parts") parts?: string,
    ) {
        const input = { ...this.input(ctx), projectId };
        return parts === "rail"
            ? this.home.rail(input)
            : this.home.build(input);
    }

    /**
     * Snooze a Needs-you row till tomorrow morning, for this person only
     * (DEC-307). 400 for late money; the same press twice is one snooze.
     */
    @Post("snooze")
    @HttpCode(200)
    async snooze(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: SnoozeNeedDto,
    ): Promise<{ needId: string; until: string }> {
        return snoozeNeed(ctx, dto.needId, await homeClock(ctx));
    }

    /** Bring a snoozed row back now. */
    @Delete("snooze/:needId")
    @HttpCode(204)
    async unsnooze(
        @OrgContext() ctx: OrganizationContext,
        @Param("needId") needId: string,
    ): Promise<void> {
        await unsnoozeNeed(ctx, needId);
    }

    /**
     * A Home action finished, for "done today" (DEC-307): recorded after
     * the record's own write succeeded, and only for someone who may do
     * that action. Twice the same day is one.
     */
    @Post("done")
    @HttpCode(200)
    async done(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: RecordDoneDto,
    ): Promise<HomeDoneItem> {
        return recordDone(ctx, dto, await homeClock(ctx));
    }

    /** Take one of your own off done today again, once it was undone. */
    @Delete("done/:id")
    @HttpCode(204)
    async undone(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
    ): Promise<void> {
        await removeDone(ctx, id);
    }

    /**
     * Send prices (DEC-307): a draft reply to the customer's enquiry from
     * the business's priced services. Never sent from here.
     */
    @Get("price-reply")
    @Header("Cache-Control", "no-store")
    priceReply(
        @OrgContext() ctx: OrganizationContext,
        @Query("contactId") contactId?: string,
    ): Promise<PriceReply> {
        if (!contactId) throw new BadRequestException("Say whose enquiry.");
        return draftPriceReply(ctx, contactId);
    }

    private input(ctx: OrganizationContext) {
        return {
            organizationId: ctx.organizationId,
            userId: ctx.userId,
            organizationRole: ctx.role,
            organizationRoleKey: ctx.roleKey,
            organizationActions: ctx.actions,
            edition: ctx.edition,
        };
    }
}

import {
    Body,
    Controller,
    Get,
    Header,
    HttpCode,
    Param,
    Patch,
    Post,
    Query,
    Res,
    UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import { Readable } from "node:stream";

import { OrgContext } from "../../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../../common/guards/organization.guard";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { ModuleEnforcementGuard } from "../../capabilities/module-enforcement.guard";
import { RequireModule } from "../../capabilities/require-module.decorator";
import {
    AddNoteDto,
    ListConversationsQuery,
    SendTemplateDto,
    SendTextDto,
    UpdateConversationDto,
} from "./dto";
import { InboxService } from "./inbox.service";

/** A file type the browser may show inline; anything else downloads. */
const INLINE =
    /^(image\/(jpeg|png|webp|gif)|audio\/[\w.+-]+|video\/(mp4|3gpp)|application\/pdf)$/;

/**
 * Messages › Inbox (WA2, DEC-306) under
 * `/organizations/:organizationId/inbox`: the conversations, a
 * conversation's messages, replies (text and template), notes, assign and
 * Done, read marks, and customers' files proxied from Meta. Not
 * `messages/…`: Communications' `messages/:messageId` would take it. The
 * service asks `message:read` for reads and `message:write` for the rest.
 */
@Controller("organizations/:organizationId/inbox")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
@RequireModule("MESSAGES")
export class InboxController {
    constructor(private readonly inbox: InboxService) {}

    @Get("conversations")
    @Header("Cache-Control", "no-store")
    list(
        @OrgContext() ctx: OrganizationContext,
        @Query() q: ListConversationsQuery,
    ) {
        return this.inbox.list(ctx, q);
    }

    @Get("conversations/:id/messages")
    @Header("Cache-Control", "no-store")
    conversation(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
    ) {
        return this.inbox.conversation(ctx, id);
    }

    @Post("conversations/:id/messages")
    sendText(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
        @Body() dto: SendTextDto,
    ) {
        return this.inbox.sendText(ctx, id, dto);
    }

    @Post("conversations/:id/templates")
    sendTemplate(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
        @Body() dto: SendTemplateDto,
    ) {
        return this.inbox.sendTemplate(ctx, id, dto);
    }

    @Post("conversations/:id/notes")
    addNote(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
        @Body() dto: AddNoteDto,
    ) {
        return this.inbox.addNote(ctx, id, dto);
    }

    @Patch("conversations/:id")
    update(
        @OrgContext() ctx: OrganizationContext,
        @Param("id") id: string,
        @Body() dto: UpdateConversationDto,
    ) {
        return this.inbox.update(ctx, id, dto);
    }

    @Post("conversations/:id/read")
    @HttpCode(200)
    read(@OrgContext() ctx: OrganizationContext, @Param("id") id: string) {
        return this.inbox.markRead(ctx, id);
    }

    /** Streamed from Meta, never stored; private to the person asking. */
    @Get("media/:messageId")
    async media(
        @OrgContext() ctx: OrganizationContext,
        @Param("messageId") messageId: string,
        @Res() res: Response,
    ): Promise<void> {
        const file = await this.inbox.media(ctx, messageId);
        const inline = INLINE.test(file.mimeType);
        res.setHeader(
            "Content-Type",
            inline ? file.mimeType : "application/octet-stream",
        );
        res.setHeader("Content-Disposition", inline ? "inline" : "attachment");
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
        const stream = Readable.fromWeb(file.body);
        stream.on("error", () => res.destroy());
        stream.pipe(res);
    }
}

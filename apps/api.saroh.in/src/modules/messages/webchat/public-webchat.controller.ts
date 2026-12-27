import {
    Body,
    Controller,
    Get,
    Header,
    Headers,
    HttpCode,
    Param,
    Post,
    Query,
    UseGuards,
} from "@nestjs/common";

import { ClientAddress } from "../../../common/decorators/client-address.decorator";
import { PublicSiteOnlineGuard } from "../../../common/guards/public-site-online.guard";
import { SITE_RELAY_HEADER, visitorKey } from "../../site-accounts/site-relay";
import { ListChatQuery, StartChatDto, VisitorMessageDto } from "./dto";
import type {
    ChatConfig,
    ChatStarted,
    VisitorMessage,
} from "./webchat.service";
import { WebchatService } from "./webchat.service";

/** The visitor's token travels in a header, never the address (logs, referrers). */
export const CHAT_TOKEN_HEADER = "x-chat-token";

/**
 * Website chat on a business's published site (WA13, DEC-306 U12). No
 * session: the site names the business, and `WebchatService` checks the
 * rest (site live, Messages on, chat on; a 404 otherwise).
 *
 * - `GET  :siteId/chat`: what the chat button shows.
 * - `POST :siteId/chat`: `{ body, name?, contact? }`, a new chat; 201
 *   `{ token, messages }`.
 * - `POST :siteId/chat/messages`: `{ body }`, with the token.
 * - `GET  :siteId/chat/messages[?after=]`: the chat, with the token.
 *
 * saroh.app relays the visitor's address (ADR-011), so the limits count the
 * visitor, not the renderer.
 */
@Controller("public/sites")
@UseGuards(PublicSiteOnlineGuard)
export class PublicWebchatController {
    constructor(private readonly webchat: WebchatService) {}

    @Get(":siteId/chat")
    @Header("Cache-Control", "no-store")
    config(
        @Param("siteId") siteId: string,
        @ClientAddress() ip: string,
        @Headers(SITE_RELAY_HEADER) relay: string | undefined,
    ): Promise<ChatConfig> {
        return this.webchat.config(siteId, visitorKey(ip, relay));
    }

    @Post(":siteId/chat")
    @HttpCode(201)
    @Header("Cache-Control", "no-store")
    start(
        @Param("siteId") siteId: string,
        @Body() dto: StartChatDto,
        @ClientAddress() ip: string,
        @Headers(SITE_RELAY_HEADER) relay: string | undefined,
    ): Promise<ChatStarted> {
        return this.webchat.start(siteId, dto, visitorKey(ip, relay));
    }

    @Post(":siteId/chat/messages")
    @HttpCode(201)
    @Header("Cache-Control", "no-store")
    send(
        @Param("siteId") siteId: string,
        @Body() dto: VisitorMessageDto,
        @Headers(CHAT_TOKEN_HEADER) token: string | undefined,
        @ClientAddress() ip: string,
        @Headers(SITE_RELAY_HEADER) relay: string | undefined,
    ): Promise<VisitorMessage[]> {
        return this.webchat.send(
            siteId,
            token,
            dto.body,
            visitorKey(ip, relay),
        );
    }

    @Get(":siteId/chat/messages")
    @Header("Cache-Control", "no-store")
    list(
        @Param("siteId") siteId: string,
        @Query() q: ListChatQuery,
        @Headers(CHAT_TOKEN_HEADER) token: string | undefined,
        @ClientAddress() ip: string,
        @Headers(SITE_RELAY_HEADER) relay: string | undefined,
    ): Promise<VisitorMessage[]> {
        return this.webchat.list(siteId, token, q.after, visitorKey(ip, relay));
    }
}

import { Body, Controller, Param, Req, UseGuards } from "@nestjs/common";
import type { MessageView, SendMessageBody } from "@saroh/api-contract";
import {
    id,
    sendMessageBody,
    v1GetMessage,
    v1SendMessage,
} from "@saroh/api-contract";

import { OrgContext } from "../../common/decorators/org-context.decorator";
import { IdempotencyService } from "../../common/idempotency/idempotency.service";
import { ZodContractPipe } from "../../common/pipes/zod-contract.pipe";
import type { OrganizationContext } from "../../common/types/organization-context";
import type { KeyedRequest } from "../api-keys/api-key.guard";
import { ApiKeyGuard } from "../api-keys/api-key.guard";
import { ModuleEnforcementGuard } from "../capabilities/module-enforcement.guard";
import { RequireModule } from "../capabilities/require-module.decorator";
import { messageById, sendFromApi } from "../messages/api/api-messages";
import { authorize } from "../organizations/organization-policy";
import { ContractRoute, notFound, once } from "./v1-support";

/**
 * WhatsApp messages on `/v1` (DEC-306, U11). A send is gated on Messages;
 * reading one back stays open, as history does. Everything is the key's
 * business's: the organization comes from the key, never the body.
 */
@Controller("v1")
@UseGuards(ApiKeyGuard, ModuleEnforcementGuard)
export class MessagesV1Controller {
    constructor(private readonly idempotency: IdempotencyService) {}

    @ContractRoute(v1SendMessage)
    @RequireModule("MESSAGES")
    send(
        @OrgContext() ctx: OrganizationContext,
        @Req() req: KeyedRequest,
        @Body(new ZodContractPipe(sendMessageBody)) body: SendMessageBody,
    ): Promise<MessageView> {
        authorize(ctx, "message:write");
        return once(this.idempotency, req, ctx, body, () =>
            sendFromApi(ctx.organizationId, body),
        );
    }

    @ContractRoute(v1GetMessage)
    async get(
        @OrgContext() ctx: OrganizationContext,
        @Param("messageId", new ZodContractPipe(id)) messageId: string,
    ): Promise<MessageView> {
        authorize(ctx, "message:read");
        const found = await messageById(ctx.organizationId, messageId);
        if (!found) throw notFound("message");
        return found;
    }
}

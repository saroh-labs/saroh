import {
    Controller,
    Headers,
    HttpCode,
    Param,
    Post,
    RawBodyRequest,
    Req,
    UnauthorizedException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";
import type { Request } from "express";

import {
    applyEmailEvent,
    storedWebhookSecret,
    svixVerified,
} from "./email-events";

/**
 * PUBLIC: a business's own Resend posts its delivery reports here
 * (`email-events.ts`). No session: the business is in the URL only so its
 * sealed signing secret can be read, and nothing is trusted before the
 * Svix signature over the raw body checks out. A wrong or missing
 * signature, or a business with no secret saved, is a 401 alike.
 *
 * Under `public/webhooks/email/…` (three segments), so it never meets
 * the payments route `public/webhooks/:provider/:organizationId`.
 */
@Controller("public/webhooks/email")
export class EmailEventsController {
    @Post("resend/:organizationId")
    @HttpCode(200)
    async resend(
        @Param("organizationId") organizationId: string,
        @Headers("svix-id") id: string | undefined,
        @Headers("svix-timestamp") timestamp: string | undefined,
        @Headers("svix-signature") signature: string | undefined,
        @Req() req: RawBodyRequest<Request>,
    ): Promise<{ ok: true }> {
        const refused = new UnauthorizedException(
            "Webhook signature verification failed",
        );
        const raw = req.rawBody;
        if (!raw?.length || !/^[a-z0-9]{1,40}$/i.test(organizationId)) {
            throw refused;
        }
        const row = await prisma.communicationProvider.findUnique({
            where: {
                organizationId_channel: { organizationId, channel: "EMAIL" },
            },
        });
        const secret =
            row?.provider === "RESEND" ? storedWebhookSecret(row) : null;
        if (
            !secret ||
            !svixVerified(secret, { id, timestamp, signature }, raw)
        ) {
            throw refused;
        }
        let event: unknown;
        try {
            event = JSON.parse(raw.toString("utf8"));
        } catch {
            return { ok: true };
        }
        if (event && typeof event === "object") {
            await applyEmailEvent(organizationId, event);
        }
        return { ok: true };
    }
}

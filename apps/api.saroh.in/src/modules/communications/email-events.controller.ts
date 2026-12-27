import {
    Controller,
    Headers,
    HttpCode,
    HttpException,
    Param,
    Post,
    RawBodyRequest,
    Req,
    UnauthorizedException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";
import type { Request } from "express";

import { hashClientIp } from "../../common/client-ip";
import { ClientAddress } from "../../common/decorators/client-address.decorator";
import { SharedRateLimiter } from "../rate-limits/shared-window";
import {
    applyEmailEvent,
    storedWebhookSecret,
    svixVerified,
} from "./email-events";

/**
 * Reports a minute from one address, checked before any read. By address
 * alone: a caller could make up a business in the URL for each try. High,
 * as Resend reports for every business from a few addresses.
 */
const EMAIL_EVENTS_PER_MINUTE = 1_200;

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
    private readonly perCaller = new SharedRateLimiter(
        "email-events-caller",
        EMAIL_EVENTS_PER_MINUTE,
        60_000,
    );

    @Post("resend/:organizationId")
    @HttpCode(200)
    async resend(
        @Param("organizationId") organizationId: string,
        @Headers("svix-id") id: string | undefined,
        @Headers("svix-timestamp") timestamp: string | undefined,
        @Headers("svix-signature") signature: string | undefined,
        @Req() req: RawBodyRequest<Request>,
        @ClientAddress() ip?: string,
    ): Promise<{ ok: true }> {
        const refused = new UnauthorizedException(
            "Webhook signature verification failed",
        );
        const raw = req.rawBody;
        if (!raw?.length || !/^[a-z0-9]{1,40}$/i.test(organizationId)) {
            throw refused;
        }
        // Resend tries a 429 again later, so a real burst loses nothing.
        if (!(await this.perCaller.take(hashClientIp(ip) ?? "unknown"))) {
            throw new HttpException("Too many requests.", 429);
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

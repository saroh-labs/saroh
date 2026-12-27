import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import {
    Controller,
    ForbiddenException,
    Get,
    Header,
    Headers,
    HttpCode,
    Logger,
    Optional,
    Post,
    Query,
    RawBodyRequest,
    Req,
    UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";

import { env } from "../../env";
import { releaseUndelivered } from "../account-phone/phone-limits";
import { channelFor, storeChange } from "../messages/webhook/inbox";
import { applyInbound, applyStatus } from "./delivery-reports";
import { WalletService } from "./wallet.service";
import { WhatsappSignInHealth } from "./whatsapp-signin-health";

/** Meta's signature header: `sha256=<hex HMAC-SHA256 of the raw body under the app secret>`. */
export const META_SIGNATURE_HEADER = "x-hub-signature-256";

/**
 * Meta's template webhooks on Saroh's WhatsApp account (owner subscribed,
 * 19 Nov): only the sign-in template's are acted on
 * ({@link WhatsappSignInHealth.templateEvent}).
 */
const TEMPLATE_FIELDS = new Set([
    "message_template_status_update",
    "message_template_quality_update",
    "message_template_components_update",
]);

/** The parts of Meta's `messages` webhook we read; each is checked as read. */
interface MetaValue {
    metadata?: { phone_number_id?: unknown };
    statuses?: unknown;
    messages?: unknown;
}

/**
 * PUBLIC, platform-level Meta WhatsApp Cloud API webhook (DEC-213): the Meta
 * app subscribed to Saroh's WhatsApp account posts every send's status and
 * every inbound message here, so there is no business in the URL. What each
 * one changes is `delivery-reports.ts`, shared with MSG91's webhook.
 * Shapes: https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint
 *
 * - GET is Meta's verify handshake: the challenge goes back only for
 *   `hub.mode=subscribe` with our verify token, else 403.
 * - POST is trusted only when `X-Hub-Signature-256` is the HMAC of the exact
 *   raw bytes under the app secret, checked before the body is read; else
 *   401. A signed body we can't read or match is a 200 no-op, as Meta
 *   retries anything else for days.
 * - A business's own WhatsApp (DEC-306): a change for its number or
 *   account is stored with a `messages.webhook` job in one transaction
 *   (`messages/webhook/inbox.ts`), and only a failure to store it is 5xx.
 * - Template status, quality and components changes for no business go to
 *   {@link WhatsappSignInHealth}; any other change is dropped with a
 *   counted log, 200.
 */
@Controller("public/webhooks/meta")
export class MetaWebhookController {
    private readonly logger = new Logger(MetaWebhookController.name);
    /** Changes for no channel we know, since this instance started. */
    private dropped = 0;

    constructor(
        private readonly wallet: WalletService,
        // Not a DI provider: a per-instance default tests can replace.
        @Optional()
        private readonly health: WhatsappSignInHealth = new WhatsappSignInHealth(),
    ) {}

    @Get()
    @Header("Content-Type", "text/plain")
    verify(
        @Query("hub.mode") mode: unknown,
        @Query("hub.verify_token") token: unknown,
        @Query("hub.challenge") challenge: unknown,
    ): string {
        if (
            mode !== "subscribe" ||
            typeof challenge !== "string" ||
            !sameSecret(token, env.META_WA_WEBHOOK_VERIFY_TOKEN)
        ) {
            throw new ForbiddenException("Webhook verification failed");
        }
        return challenge;
    }

    @Post()
    @HttpCode(200)
    async handle(
        @Headers(META_SIGNATURE_HEADER) signature: string | undefined,
        @Req() req: RawBodyRequest<Request>,
    ): Promise<{ ok: true }> {
        const raw = req.rawBody;
        if (!raw || !signatureMatches(raw, signature, env.META_APP_SECRET)) {
            throw new UnauthorizedException("Webhook verification failed");
        }
        // Read from the verified bytes, never a separately parsed body.
        let body: unknown;
        try {
            body = JSON.parse(raw.toString("utf8"));
        } catch {
            return { ok: true };
        }
        const source = text((body as { object?: unknown } | null)?.object);
        for (const { entryId, field, value } of changes(body)) {
            await this.route(source, entryId, field, value);
        }
        return { ok: true };
    }

    /**
     * One change, after the signature (DEC-306 §2): Saroh's own number's
     * messages keep their path; a business's channel (by number, else by
     * account) gets the change stored with its job; anything else is
     * Saroh's template health or dropped. Business routing runs before the
     * "no number configured" fallback, so a business's messages never open
     * Saroh's reply window.
     */
    private async route(
        source: string,
        entryId: string,
        field: string,
        value: unknown,
    ): Promise<void> {
        const ours = env.META_WA_PHONE_NUMBER_ID;
        const meta = (value ?? {}) as MetaValue;
        const numberId = text(meta.metadata?.phone_number_id);
        if (field === "messages" && ours && numberId === ours) {
            return this.apply(meta);
        }
        // A failed lookup or store throws: 5xx, and Meta sends it again.
        const channel = await channelFor(numberId, entryId);
        if (channel && channel.status !== "DISCONNECTED") {
            await storeChange({ channel, source, field, value });
            return;
        }
        if (!channel && field === "messages" && !ours) {
            return this.apply(meta);
        }
        if (!channel && TEMPLATE_FIELDS.has(field)) {
            await this.health.templateEvent(field, value);
            return;
        }
        this.dropped += 1;
        this.logger.warn(
            `meta_webhook_dropped field=${field || "none"} reason=${channel ? "disconnected" : "unknown"} count=${this.dropped}`,
        );
    }

    private async apply(value: MetaValue): Promise<void> {
        for (const s of list<{
            id?: unknown;
            status?: unknown;
            errors?: unknown;
        }>(value.statuses)) {
            const [code] = list<{ code?: unknown }>(s.errors).map(
                (e) => e.code,
            );
            // Only Meta's numeric code is kept; its words can carry the number.
            const failureReason =
                typeof code === "number" || /^\d{1,8}$/.test(text(code))
                    ? `whatsapp_${String(code)}`
                    : "undelivered";
            await applyStatus(this.wallet, {
                ids: [text(s.id)],
                status: text(s.status),
                failureReason,
            });
            // An account sign-in code Meta couldn't deliver (counted once);
            // adding a phone, its request then spends no limit (DEC-300).
            if (text(s.status).toLowerCase() === "failed") {
                const startId = await this.health.deliveryFailed(
                    text(s.id),
                    failureReason,
                );
                if (startId) await releaseUndelivered(startId, failureReason);
            }
        }
        for (const m of list<{
            id?: unknown;
            from?: unknown;
            timestamp?: unknown;
        }>(value.messages)) {
            const from = text(m.from);
            // Meta's `from` is the WhatsApp id: country code and digits.
            if (!/^\d{8,15}$/.test(from)) continue;
            await applyInbound(text(m.id), `+${from}`, inboundAt(m.timestamp));
        }
    }
}

/** Every `entry[].changes[]`, with its entry's id (the WhatsApp account). */
function changes(
    body: unknown,
): { entryId: string; field: string; value: unknown }[] {
    const entry = (body as { entry?: unknown } | null)?.entry;
    return list<{ id?: unknown; changes?: unknown }>(entry).flatMap((e) =>
        list<{ field?: unknown; value?: unknown }>(e.changes).map((c) => ({
            entryId: text(e.id),
            field: text(c.field),
            value: c.value,
        })),
    );
}

/** The objects in `value` when it is an array; anything else is none. */
function list<T extends object>(value: unknown): T[] {
    return Array.isArray(value)
        ? value.filter((v): v is T => !!v && typeof v === "object")
        : [];
}

function text(value: unknown): string {
    return typeof value === "string" ? value : "";
}

/** Meta's unix-seconds `timestamp`, never later than now (the window can't be opened ahead). */
function inboundAt(ts: unknown): Date {
    const now = new Date();
    const seconds = Number(text(ts));
    const at =
        Number.isFinite(seconds) && seconds > 0
            ? new Date(seconds * 1000)
            : now;
    return at > now ? now : at;
}

function signatureMatches(
    raw: Buffer,
    header: string | undefined,
    secret: string | undefined,
): boolean {
    if (raw.length === 0 || !header || !secret) return false;
    const expected = Buffer.from(
        `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`,
    );
    const given = Buffer.from(header.trim().toLowerCase());
    return given.length === expected.length && timingSafeEqual(given, expected);
}

function sameSecret(given: unknown, expected?: string): boolean {
    if (typeof given !== "string" || !given || !expected) return false;
    // Hashed first so the compare is constant time whatever the lengths.
    const digest = (s: string) => createHash("sha256").update(s).digest();
    return timingSafeEqual(digest(given), digest(expected));
}

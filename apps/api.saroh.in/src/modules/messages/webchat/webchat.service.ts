import {
    HttpException,
    Injectable,
    NotFoundException,
    Optional,
} from "@nestjs/common";
import type { Prisma } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";
import { isEmail } from "class-validator";
import { randomUUID } from "node:crypto";

import { isCustomerPhone } from "../../../common/customer-phone";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { moduleRolledOut } from "../../capabilities/module-registry";
import { FeatureFlagService } from "../../feature-flags/feature-flags.service";
import { FlagKey } from "../../feature-flags/flags";
import { assertNotDemo } from "../../organizations/organization-lifecycle.gate";
import { SITE_ONLINE_ORGANIZATION } from "../../organizations/organization-lifecycle.policy";
import { authorize } from "../../organizations/organization-policy";
import { emitWebhook } from "../../outbound-webhooks/emitter";
import type { WindowLimiter } from "../../rate-limits/shared-window";
import { SharedRateLimiter } from "../../rate-limits/shared-window";
import { siteCodeSecret } from "../../site-accounts/site-secrets";
import { assignNewConversation } from "../routing/assign";
import { queueUnansweredCheck } from "../routing/unanswered-alert.job";
import type { SaveWebchatDto, StartChatDto } from "./dto";
import type { WebchatSettings } from "./webchat";
import {
    settingsOf,
    signVisitorToken,
    verifyVisitorToken,
    waLink,
} from "./webchat";

type Tx = Prisma.TransactionClient;

/** What the merchant's settings page reads and saves (WA13). */
export interface WebchatView extends WebchatSettings {
    on: boolean;
}

/** What the chat button on the site needs; only while it is on. */
export interface ChatConfig {
    business: string;
    greeting: string;
    askName: boolean;
    askContact: boolean;
    /** "Prefer WhatsApp? Chat there"; null when not offered. */
    whatsapp: string | null;
}

/** A message as the visitor sees it: never the team's names or notes. */
export interface VisitorMessage {
    id: string;
    from: "visitor" | "business";
    body: string;
    at: Date;
}

export interface ChatStarted {
    token: string;
    messages: VisitorMessage[];
}

/** Chats a visitor (the relayed address) may start in an hour. */
const STARTS_PER_HOUR = 5;
/** Messages per conversation per minute, and per visitor across them. */
const SENDS_PER_CHAT = 10;
const SENDS_PER_VISITOR = 30;
/** Reads (config, polling) per visitor per minute: a poll every few seconds. */
const READS_PER_MINUTE = 60;
/** New chats one site takes a day, whoever starts them: a flood of visitors (many addresses) can't bury the inbox or the team's alerts. */
const STARTS_PER_SITE_PER_DAY = 200;
/** The newest messages the widget shows. */
const SHOWN = 100;

function tooMany(): never {
    throw new HttpException("Too many messages. Try again shortly.", 429);
}

/** Every miss looks the same: chat off, no site, another visitor's chat. */
function notFound(): never {
    throw new NotFoundException("No chat here");
}

const flags = new FeatureFlagService();

/** Website chat's release switch (`MESSAGES_WEBCHAT`): off, every route here is a 404. */
export function webchatOn(organizationId: string): Promise<boolean> {
    return flags.isEnabled(FlagKey.MESSAGES_WEBCHAT, organizationId);
}

/**
 * Website chat (WA13, DEC-306 U12). The merchant turns it on and words it
 * (`comms:manage`); visitors on the published site start a chat, write and
 * read the replies, with a signed visitor token (`webchat.ts`).
 *
 * - **Public, site-scoped.** The site names the business: every read and
 *   write runs in its RLS context and filters on it, never on anything the
 *   visitor sent. A token is bound to its site and conversation; the
 *   conversation must also be this business's website chat.
 * - **Only while on:** Saroh's `MESSAGES_WEBCHAT` switch, the site live
 *   and online, Messages on for the business, and the chat switched on.
 *   Otherwise a 404 (the merchant's settings too, while the switch is off).
 * - **Abuse:** limited per visitor (the relayed address) and per chat; a
 *   demo business keeps nothing (DEC-188). Plain text only, stored as
 *   typed and drawn as text.
 * - Visitors are never made customers (WA17): the team links them with
 *   "Who is this?".
 * - Team replies are written by the inbox (`InboxService`) straight to
 *   the conversation, SENT: there is no 24-hour window on the website.
 */
@Injectable()
export class WebchatService {
    constructor(
        // Not DI providers: per-instance defaults that tests can replace.
        // Shared across replicas and deploys (Redis): these guard writes and
        // the team's alerts, as the contact and enquiry forms' limits do.
        @Optional()
        private readonly starts: WindowLimiter = new SharedRateLimiter(
            "webchat-starts",
            STARTS_PER_HOUR,
            3_600_000,
        ),
        @Optional()
        private readonly perChat: WindowLimiter = new SharedRateLimiter(
            "webchat-chat-sends",
            SENDS_PER_CHAT,
            60_000,
        ),
        @Optional()
        private readonly perVisitor: WindowLimiter = new SharedRateLimiter(
            "webchat-visitor-sends",
            SENDS_PER_VISITOR,
            60_000,
        ),
        @Optional()
        private readonly reads: WindowLimiter = new SharedRateLimiter(
            "webchat-reads",
            READS_PER_MINUTE,
            60_000,
        ),
        @Optional()
        private readonly siteStarts: WindowLimiter = new SharedRateLimiter(
            "webchat-site-starts",
            STARTS_PER_SITE_PER_DAY,
            86_400_000,
        ),
    ) {}

    // ---- The merchant's settings --------------------------------------

    async view(ctx: OrganizationContext): Promise<WebchatView> {
        authorize(ctx, "message:read");
        if (!(await webchatOn(ctx.organizationId))) notFound();
        const row = await prisma.messageChannel.findUnique({
            where: {
                organizationId_kind: {
                    organizationId: ctx.organizationId,
                    kind: "WEBCHAT",
                },
            },
            select: { status: true, settings: true },
        });
        return {
            on: row?.status === "CONNECTED",
            ...settingsOf(row?.settings),
        };
    }

    async save(
        ctx: OrganizationContext,
        dto: SaveWebchatDto,
    ): Promise<WebchatView> {
        authorize(ctx, "comms:manage");
        if (!(await webchatOn(ctx.organizationId))) notFound();
        const settings: WebchatSettings = {
            greeting: dto.greeting,
            askName: dto.askName,
            askContact: dto.askContact,
            offerWhatsApp: dto.offerWhatsApp,
        };
        const status = dto.on ? "CONNECTED" : "DISCONNECTED";
        const row = await prisma.messageChannel.upsert({
            where: {
                organizationId_kind: {
                    organizationId: ctx.organizationId,
                    kind: "WEBCHAT",
                },
            },
            create: {
                organizationId: ctx.organizationId,
                kind: "WEBCHAT",
                name: "Website chat",
                status,
                settings: { ...settings },
                connectedByUserId: ctx.userId,
            },
            update: { status, settings: { ...settings } },
            select: { status: true, settings: true },
        });
        return { on: row.status === "CONNECTED", ...settingsOf(row.settings) };
    }

    // ---- The site's chat button ----------------------------------------

    /** What the button shows; a 404 while the chat isn't on here. */
    async config(
        siteId: string,
        visitor: string | undefined,
    ): Promise<ChatConfig> {
        if (!(await this.reads.take(visitor ?? `site:${siteId}`))) tooMany();
        return this.inChat(siteId, async (chat, tx) => {
            const s = settingsOf(chat.settings);
            const wa = s.offerWhatsApp
                ? await tx.messageChannel.findFirst({
                      where: {
                          organizationId: chat.organizationId,
                          kind: "WHATSAPP",
                          status: { not: "DISCONNECTED" },
                      },
                      select: { address: true },
                  })
                : null;
            return {
                business: chat.business,
                greeting: s.greeting,
                askName: s.askName,
                askContact: s.askContact,
                whatsapp: wa ? waLink(wa.address) : null,
            };
        });
    }

    /** A new chat with its first message; the token to carry on with. */
    async start(
        siteId: string,
        dto: StartChatDto,
        visitor: string | undefined,
        now: Date = new Date(),
    ): Promise<ChatStarted> {
        if (!(await this.starts.take(visitor ?? `site:${siteId}`))) tooMany();
        if (!(await this.siteStarts.take(siteId))) tooMany();
        // The DTO trims; left empty is not given.
        const contact = dto.contact ?? null;
        const email =
            contact && isEmail(contact) ? contact.toLowerCase() : null;
        const phone =
            contact && !email && isCustomerPhone(contact) ? contact : null;
        return this.inChat(siteId, async (chat, tx) => {
            await assertNotDemo(chat.organizationId);
            const conversation = await tx.conversation.create({
                data: {
                    organizationId: chat.organizationId,
                    channelId: chat.id,
                    externalUserId: `visitor_${randomUUID()}`,
                    profileName: dto.name ?? null,
                    phone,
                    email,
                    lastMessageAt: now,
                    lastInboundAt: now,
                    firstUnansweredAt: now,
                },
                select: { id: true },
            });
            // Team routing (WA16, U10): who gets the new chat, and the alert if
            // nobody answers. No away message: that is a WhatsApp send.
            await assignNewConversation(
                tx,
                chat.organizationId,
                conversation.id,
                null,
            );
            await queueUnansweredCheck(
                tx,
                chat.organizationId,
                conversation.id,
                now,
            );
            const first = await tx.conversationMessage.create({
                data: {
                    organizationId: chat.organizationId,
                    conversationId: conversation.id,
                    direction: "IN",
                    kind: "TEXT",
                    body: dto.body,
                    status: "RECEIVED",
                    createdAt: now,
                },
                select: { id: true },
            });
            await emitWebhook(tx, {
                organizationId: chat.organizationId,
                type: "message.received",
                id: first.id,
            });
            return {
                token: signVisitorToken(
                    siteCodeSecret(),
                    siteId,
                    conversation.id,
                ),
                messages: await shown(tx, chat.organizationId, conversation.id),
            };
        });
    }

    /** The visitor writes again in their chat. */
    async send(
        siteId: string,
        token: string | undefined,
        body: string,
        visitor: string | undefined,
        now: Date = new Date(),
    ): Promise<VisitorMessage[]> {
        const id = verifyVisitorToken(siteCodeSecret(), siteId, token);
        if (!id) notFound();
        if (!(await this.perChat.take(`${siteId}:${id}`))) tooMany();
        if (!(await this.perVisitor.take(visitor ?? `site:${siteId}`)))
            tooMany();
        return this.inChat(siteId, async (chat, tx) => {
            await assertNotDemo(chat.organizationId);
            const c = await this.own(tx, chat, id);
            const message = await tx.conversationMessage.create({
                data: {
                    organizationId: chat.organizationId,
                    conversationId: c.id,
                    direction: "IN",
                    kind: "TEXT",
                    body,
                    status: "RECEIVED",
                    createdAt: now,
                },
                select: { id: true },
            });
            await emitWebhook(tx, {
                organizationId: chat.organizationId,
                type: "message.received",
                id: message.id,
            });
            await tx.conversation.update({
                where: { id: c.id },
                data: {
                    lastMessageAt: now,
                    lastInboundAt: now,
                    status: "OPEN",
                    firstUnansweredAt: c.firstUnansweredAt ?? now,
                },
            });
            // Back after Done: a new chat for routing, as WhatsApp's (U10).
            if (c.status === "DONE") {
                await assignNewConversation(
                    tx,
                    chat.organizationId,
                    c.id,
                    c.contactId,
                );
            }
            if (!c.firstUnansweredAt) {
                await queueUnansweredCheck(tx, chat.organizationId, c.id, now);
            }
            return shown(tx, chat.organizationId, c.id);
        });
    }

    /** The chat's messages, after the one the widget last has. */
    async list(
        siteId: string,
        token: string | undefined,
        after: string | undefined,
        visitor: string | undefined,
    ): Promise<VisitorMessage[]> {
        const id = verifyVisitorToken(siteCodeSecret(), siteId, token);
        if (!id) notFound();
        if (!(await this.reads.take(visitor ?? `site:${siteId}`))) tooMany();
        return this.inChat(siteId, async (chat, tx) => {
            const c = await this.own(tx, chat, id);
            return shown(tx, chat.organizationId, c.id, after);
        });
    }

    // ---- Helpers --------------------------------------------------------

    private async own(
        tx: Tx,
        chat: { id: string; organizationId: string },
        id: string,
    ) {
        const c = await tx.conversation.findFirst({
            where: {
                id,
                organizationId: chat.organizationId,
                channelId: chat.id,
            },
            select: {
                id: true,
                status: true,
                contactId: true,
                firstUnansweredAt: true,
            },
        });
        if (!c) notFound();
        return c;
    }

    /**
     * The site, live and online; Messages on for its business; its chat on.
     * Then `fn` in that business's RLS context, on one transaction.
     */
    private async inChat<T>(
        siteId: string,
        fn: (
            chat: {
                id: string;
                organizationId: string;
                settings: Prisma.JsonValue;
                business: string;
            },
            tx: Tx,
        ) => Promise<T>,
    ): Promise<T> {
        const site = await prisma.site.findFirst({
            where: {
                id: siteId,
                deletedAt: null,
                currentPublication: { kind: "LIVE" },
                organization: {
                    ...SITE_ONLINE_ORGANIZATION,
                    usesOwnWebsite: false,
                },
            },
            select: {
                organizationId: true,
                organization: { select: { name: true } },
            },
        });
        if (!site) notFound();
        const organizationId = site.organizationId;
        return runInOrgContext(organizationId, async () => {
            const [module, rolledOut, released, chat] = await Promise.all([
                prisma.organizationModule.findFirst({
                    where: {
                        organizationId,
                        moduleKey: "MESSAGES",
                        status: "ENABLED",
                    },
                    select: { id: true },
                }),
                moduleRolledOut(flags, "MESSAGES", organizationId),
                webchatOn(organizationId),
                prisma.messageChannel.findFirst({
                    where: {
                        organizationId,
                        kind: "WEBCHAT",
                        status: "CONNECTED",
                    },
                    select: { id: true, settings: true },
                }),
            ]);
            if (!module || !rolledOut || !released || !chat) notFound();
            return prisma.$transaction((tx) =>
                fn(
                    {
                        id: chat.id,
                        organizationId,
                        settings: chat.settings,
                        business: site.organization.name,
                    },
                    tx,
                ),
            );
        });
    }
}

/** The newest messages the visitor may see, oldest first, after `after`. */
async function shown(
    tx: Tx,
    organizationId: string,
    conversationId: string,
    after?: string,
): Promise<VisitorMessage[]> {
    const from = after
        ? await tx.conversationMessage.findFirst({
              where: { id: after, organizationId, conversationId },
              select: { createdAt: true, id: true },
          })
        : null;
    const rows = await tx.conversationMessage.findMany({
        where: {
            organizationId,
            conversationId,
            direction: { in: ["IN", "OUT"] },
            kind: "TEXT",
            status: { not: "FAILED" },
            body: { not: null },
            ...(from
                ? {
                      OR: [
                          { createdAt: { gt: from.createdAt } },
                          { createdAt: from.createdAt, id: { gt: from.id } },
                      ],
                  }
                : {}),
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: SHOWN,
        select: { id: true, direction: true, body: true, createdAt: true },
    });
    return rows.reverse().map((m) => ({
        id: m.id,
        from: m.direction === "IN" ? "visitor" : "business",
        body: m.body ?? "",
        at: m.createdAt,
    }));
}

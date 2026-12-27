import {
    BadRequestException,
    ConflictException,
    Inject,
    Injectable,
    Logger,
    NotFoundException,
} from "@nestjs/common";
import type { ConversationMessage } from "@saroh/database";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../../common/types/organization-context";
import { allows, authorize } from "../../organizations/organization-policy";
import { teamHolding } from "../../organizations/team-powers";
import { accountAreaOn } from "../../site-accounts/account-area";
import { personName } from "../../site-accounts/customer-view";
import { isMetaError } from "../../social/meta/social-meta.port";
import type { WaGraphPort } from "../meta/wa-graph.port";
import { WA_GRAPH } from "../meta/wa-graph.port";
import { queueSend } from "../send/send.job";
import { missingVariables, renderedBody } from "../send/template-params";
import {
    connectedWhatsApp,
    requireWhatsApp,
} from "../templates/whatsapp-channel";
import type {
    AddNoteDto,
    InboxChannel,
    ListConversationsQuery,
    SendTemplateDto,
    SendTextDto,
    UpdateConversationDto,
} from "./dto";
import { cursorOf, keyOfCursor, listKeys } from "./inbox-list";
import { windowClosesAt } from "./window";

/** A page of the inbox: enough to fill a phone twice. */
const PAGE = 30;
/** The newest messages a conversation opens with. */
const OPEN_MESSAGES = 200;
/** A template detail's longest value: Meta takes far more, nobody needs it. */
const VARIABLE_MAX = 1024;

export interface Person {
    userId: string;
    name: string;
}

export interface InboxRowView {
    kind: InboxChannel;
    /** The conversation's id; a site thread's own id. */
    id: string;
    /** The customer, when known: a site thread always has one. */
    contactId: string | null;
    name: string;
    phone: string | null;
    preview: { body: string | null; kind: string; mine: boolean } | null;
    lastMessageAt: Date;
    unread: boolean;
    status: "OPEN" | "DONE";
    assignee: Person | null;
    /** WhatsApp: when the 24 hours to reply freely end; null when shut. */
    windowClosesAt: Date | null;
}

export interface InboxPage {
    rows: InboxRowView[];
    /** The next page's cursor; null on the last. */
    next: string | null;
    /** Who a conversation can be given to (`message:write`). */
    team: Person[];
    me: string;
    canWrite: boolean;
    /** A WhatsApp number is connected. */
    connected: boolean;
}

export interface MessageView {
    id: string;
    direction: "IN" | "OUT" | "NOTE";
    kind: string;
    body: string | null;
    /** A file the customer sent: read through `inbox/media/:id`. */
    media: { mimeType: string | null; filename: string | null } | null;
    template: string | null;
    status: string;
    errorCode: number | null;
    source: string;
    by: string | null;
    mine: boolean;
    at: Date;
}

export interface ConversationView {
    id: string;
    /** WEBCHAT: no 24-hour window, no templates; replies go to the site. */
    channel: "WHATSAPP" | "WEBCHAT";
    name: string;
    phone: string | null;
    /** What a website visitor left to be answered on. */
    email: string | null;
    contactId: string | null;
    status: "OPEN" | "DONE";
    assignee: Person | null;
    windowClosesAt: Date | null;
    /** `Consent(WHATSAPP)`: null when never asked or no customer linked. */
    consent: "GRANTED" | "REVOKED" | null;
    messages: MessageView[];
    earlier: boolean;
    canWrite: boolean;
}

type Row = Pick<
    ConversationMessage,
    | "id"
    | "direction"
    | "kind"
    | "body"
    | "media"
    | "status"
    | "errorCode"
    | "source"
    | "authorUserId"
    | "createdAt"
> & { template: { name: string } | null };

const MESSAGE_SELECT = {
    id: true,
    direction: true,
    kind: true,
    body: true,
    media: true,
    status: true,
    errorCode: true,
    source: true,
    authorUserId: true,
    createdAt: true,
    template: { select: { name: true } },
} as const;

const firstName = (name: string | null | undefined): string | null =>
    name?.trim() ? name.trim() : null;

/**
 * Messages › Inbox (WA2, DEC-306): the shared inbox. Reads need
 * `message:read`; replying, notes, assigning and Done need
 * `message:write`. A reply or template is queued in one transaction with
 * its `messages.send` job (the outbox), so a send is never lost nor made
 * twice. Free text only while WhatsApp's 24 hours are open; after that an
 * APPROVED template, and only to a customer who said yes to WhatsApp.
 * Site-account threads are listed here and opened through Customer
 * Detail's thread routes (`ThreadsService`), not copied.
 */
@Injectable()
export class InboxService {
    private readonly logger = new Logger(InboxService.name);

    constructor(@Inject(WA_GRAPH) private readonly graph: WaGraphPort) {}

    async list(
        ctx: OrganizationContext,
        q: ListConversationsQuery,
    ): Promise<InboxPage> {
        authorize(ctx, "message:read");
        const organizationId = ctx.organizationId;
        const after = q.cursor ? keyOfCursor(q.cursor) : null;
        if (q.cursor && !after) {
            throw new BadRequestException("That page link has expired.");
        }
        const [keys, team, channel] = await Promise.all([
            listKeys(prisma, {
                organizationId,
                userId: ctx.userId,
                view: q.view ?? "all",
                status: q.status ?? "OPEN",
                channel: q.channel ?? null,
                siteThreads: accountAreaOn(),
                after,
                limit: PAGE,
            }),
            this.team(organizationId),
            prisma.messageChannel.count({
                where: {
                    organizationId,
                    kind: "WHATSAPP",
                    status: { not: "DISCONNECTED" },
                },
            }),
        ]);
        const page = keys.slice(0, PAGE);
        const rows = await this.rows(organizationId, page, team);
        return {
            rows,
            next: keys.length > PAGE ? cursorOf(page[page.length - 1]) : null,
            team,
            me: ctx.userId,
            canWrite: allows(ctx, "message:write"),
            connected: channel > 0,
        };
    }

    async conversation(
        ctx: OrganizationContext,
        id: string,
        now: Date = new Date(),
    ): Promise<ConversationView> {
        authorize(ctx, "message:read");
        const c = await this.own(ctx, id);
        const [rows, contact, consent, assignee] = await Promise.all([
            prisma.conversationMessage.findMany({
                where: {
                    organizationId: ctx.organizationId,
                    conversationId: id,
                },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                take: OPEN_MESSAGES + 1,
                select: MESSAGE_SELECT,
            }),
            c.contactId
                ? prisma.contact.findFirst({
                      where: {
                          id: c.contactId,
                          organizationId: ctx.organizationId,
                      },
                      select: { firstName: true, lastName: true },
                  })
                : null,
            c.contactId
                ? prisma.consent.findUnique({
                      where: {
                          contactId_channel: {
                              contactId: c.contactId,
                              channel: "WHATSAPP",
                          },
                      },
                      select: { status: true },
                  })
                : null,
            c.assigneeUserId ? this.person(c.assigneeUserId) : null,
        ]);
        const shown = rows.slice(0, OPEN_MESSAGES).reverse();
        const names = await this.names(
            shown.map((m) => m.authorUserId).filter((u): u is string => !!u),
        );
        const webchat = c.channel.kind === "WEBCHAT";
        return {
            id: c.id,
            channel: webchat ? "WEBCHAT" : "WHATSAPP",
            name:
                (contact && personName(contact)) ??
                c.profileName ??
                c.phone ??
                c.email ??
                (webchat ? "Website visitor" : "WhatsApp customer"),
            phone: c.phone,
            email: c.email,
            contactId: c.contactId,
            status: c.status,
            assignee,
            windowClosesAt: webchat
                ? null
                : windowClosesAt(c.lastInboundAt, now),
            consent:
                consent?.status === "GRANTED" || consent?.status === "REVOKED"
                    ? consent.status
                    : null,
            messages: shown.map((m) => this.messageView(m, ctx.userId, names)),
            earlier: rows.length > OPEN_MESSAGES,
            canWrite: allows(ctx, "message:write"),
        };
    }

    /**
     * Free text, only while the customer's 24 hours are open. A website
     * chat has no window and nothing to send through: the reply is SENT as
     * written, and the visitor's widget reads it.
     */
    async sendText(
        ctx: OrganizationContext,
        id: string,
        dto: SendTextDto,
        now: Date = new Date(),
    ): Promise<MessageView> {
        authorize(ctx, "message:write");
        const chat = await this.own(ctx, id);
        if (chat.channel.kind === "WEBCHAT") {
            return this.reply(ctx, id, now, dto.body);
        }
        const c = await this.sendable(ctx, id);
        if (!windowClosesAt(c.lastInboundAt, now)) {
            throw new ConflictException({
                message:
                    "The 24 hours to reply freely have passed. Start again with an approved template.",
                details: { code: "WINDOW_CLOSED" },
            });
        }
        await this.assertNotStopped(c.contactId, null);
        return this.queue(ctx, id, now, {
            kind: "TEXT",
            body: dto.body,
        });
    }

    /**
     * An approved template with its details. Outside the 24 hours it starts
     * the conversation again, which needs the customer's yes to WhatsApp
     * (and an offer, their yes to offers not withdrawn).
     */
    async sendTemplate(
        ctx: OrganizationContext,
        id: string,
        dto: SendTemplateDto,
        now: Date = new Date(),
    ): Promise<MessageView> {
        authorize(ctx, "message:write");
        if ((await this.own(ctx, id)).channel.kind !== "WHATSAPP") {
            throw new ConflictException({
                message: "Templates are for WhatsApp. Write a reply instead.",
                details: { code: "NOT_WHATSAPP" },
            });
        }
        const c = await this.sendable(ctx, id);
        const template = await prisma.whatsAppTemplate.findFirst({
            where: {
                id: dto.templateId,
                organizationId: ctx.organizationId,
                channelId: c.channelId,
            },
            select: {
                id: true,
                status: true,
                category: true,
                components: true,
            },
        });
        if (!template) throw new NotFoundException("That template isn't here.");
        if (template.status !== "APPROVED") {
            throw new ConflictException({
                message: "Only a template Meta approved can be sent.",
                details: { code: "TEMPLATE_NOT_APPROVED" },
            });
        }
        const variables = cleanVariables(dto.variables);
        const missing = missingVariables(template.components, variables);
        if (missing.length > 0) {
            throw new BadRequestException(
                `Fill in ${missing.map((v) => `{{${v}}}`).join(", ")}.`,
            );
        }
        if (!windowClosesAt(c.lastInboundAt, now)) {
            await this.assertConsent(c.contactId, template.category);
        } else {
            await this.assertNotStopped(c.contactId, template.category);
        }
        return this.queue(ctx, id, now, {
            kind: "TEMPLATE",
            body: renderedBody(template.components, variables),
            templateId: template.id,
            variables,
        });
    }

    /** A note for the team; never sent to the customer. */
    async addNote(
        ctx: OrganizationContext,
        id: string,
        dto: AddNoteDto,
    ): Promise<MessageView> {
        authorize(ctx, "message:write");
        await this.own(ctx, id);
        const m = await prisma.conversationMessage.create({
            data: {
                organizationId: ctx.organizationId,
                conversationId: id,
                direction: "NOTE",
                kind: "TEXT",
                body: dto.body,
                // A note goes nowhere: RECEIVED is the status that never moves.
                status: "RECEIVED",
                authorUserId: ctx.userId,
            },
            select: MESSAGE_SELECT,
        });
        return this.messageView(m, ctx.userId, await this.names([ctx.userId]));
    }

    /** Give it to someone who can answer (or nobody), or mark it Done / open again. */
    async update(
        ctx: OrganizationContext,
        id: string,
        dto: UpdateConversationDto,
    ): Promise<{ status: "OPEN" | "DONE"; assignee: Person | null }> {
        authorize(ctx, "message:write");
        await this.own(ctx, id);
        if (typeof dto.assigneeUserId === "string") {
            const team = await this.team(ctx.organizationId);
            if (!team.some((p) => p.userId === dto.assigneeUserId)) {
                throw new BadRequestException(
                    "Pick someone on your team who can answer messages.",
                );
            }
        }
        const c = await prisma.conversation.update({
            where: { id },
            data: {
                ...(dto.assigneeUserId !== undefined
                    ? { assigneeUserId: dto.assigneeUserId }
                    : {}),
                ...(dto.status ? { status: dto.status } : {}),
            },
            select: { status: true, assigneeUserId: true },
        });
        return {
            status: c.status,
            assignee: c.assigneeUserId
                ? await this.person(c.assigneeUserId)
                : null,
        };
    }

    /**
     * The team opened it: read up to now. The customer's newest message is
     * marked read at Meta too (blue ticks), once; a refusal there is logged,
     * never the reader's problem.
     */
    async markRead(
        ctx: OrganizationContext,
        id: string,
        now: Date = new Date(),
    ): Promise<{ unread: false }> {
        authorize(ctx, "message:read");
        const c = await this.own(ctx, id);
        await prisma.conversation.update({
            where: { id },
            data: { staffReadAt: now },
        });
        const fresh =
            c.lastInboundAt &&
            (!c.staffReadAt || c.lastInboundAt > c.staffReadAt);
        if (fresh && c.channel.kind === "WHATSAPP") {
            await this.metaRead(ctx.organizationId, id, c.channelId);
        }
        return { unread: false };
    }

    /** A file the customer sent, fetched from Meta for whoever may read it. */
    async media(
        ctx: OrganizationContext,
        messageId: string,
    ): Promise<{ body: ReadableStream<Uint8Array>; mimeType: string }> {
        authorize(ctx, "message:read");
        const m = await prisma.conversationMessage.findFirst({
            where: { id: messageId, organizationId: ctx.organizationId },
            select: { media: true },
        });
        const mediaId = (m?.media as { id?: unknown } | null)?.id;
        if (typeof mediaId !== "string" || !mediaId) {
            throw new NotFoundException("That file isn't here.");
        }
        const channel = await requireWhatsApp(ctx.organizationId);
        try {
            const { url } = await this.graph.mediaUrl(mediaId, channel.token);
            return await this.graph.fetchMedia(url, channel.token);
        } catch (error) {
            if (!isMetaError(error)) throw error;
            // Meta keeps a file 30 days; after that it is gone for good.
            throw new NotFoundException("WhatsApp no longer has that file.");
        }
    }

    // ---- Helpers --------------------------------------------------------

    private async own(ctx: OrganizationContext, id: string) {
        const c = await prisma.conversation.findFirst({
            where: { id, organizationId: ctx.organizationId },
            include: { channel: { select: { kind: true } } },
        });
        if (!c) throw new NotFoundException("That conversation isn't here.");
        return c;
    }

    /** A website chat's reply: written SENT, no job, no window. */
    private async reply(
        ctx: OrganizationContext,
        conversationId: string,
        now: Date,
        body: string,
    ): Promise<MessageView> {
        const organizationId = ctx.organizationId;
        const m = await prisma.$transaction(async (tx) => {
            const row = await tx.conversationMessage.create({
                data: {
                    organizationId,
                    conversationId,
                    direction: "OUT",
                    kind: "TEXT",
                    body,
                    status: "SENT",
                    source: "INBOX",
                    authorUserId: ctx.userId,
                    createdAt: now,
                },
                select: MESSAGE_SELECT,
            });
            await tx.conversation.update({
                where: { id: conversationId },
                data: {
                    lastMessageAt: now,
                    firstUnansweredAt: null,
                    status: "OPEN",
                },
            });
            return row;
        });
        return this.messageView(m, ctx.userId, await this.names([ctx.userId]));
    }

    /** Its conversation, on the business's connected number. */
    private async sendable(ctx: OrganizationContext, id: string) {
        const c = await this.own(ctx, id);
        const channel = await requireWhatsApp(ctx.organizationId);
        if (channel.id !== c.channelId) {
            throw new ConflictException({
                message:
                    "This conversation was on a number that isn't connected now.",
                details: { code: "CHANNEL_GONE" },
            });
        }
        return c;
    }

    /**
     * A no is honoured even inside the 24 hours (DEC-306): nothing goes to
     * a customer who said no to WhatsApp, and no offer to one who said no
     * to offers. Someone with no answer either way (an unknown number who
     * wrote first) may still be answered.
     */
    private async assertNotStopped(
        contactId: string | null,
        category: string | null,
    ): Promise<void> {
        if (!contactId) return;
        const consents = await prisma.consent.findMany({
            where: {
                contactId,
                channel: { in: ["WHATSAPP", "WHATSAPP_MARKETING"] },
                status: "REVOKED",
            },
            select: { channel: true },
        });
        if (consents.some((x) => x.channel === "WHATSAPP")) {
            throw new ConflictException({
                message:
                    "They asked for no WhatsApp messages from you, so nothing can go to them here. If they change their mind, turn WhatsApp back on in their customer page.",
                details: { code: "WHATSAPP_STOPPED" },
            });
        }
        if (
            category === "MARKETING" &&
            consents.some((x) => x.channel === "WHATSAPP_MARKETING")
        ) {
            throw new ConflictException({
                message: "They asked for no offers on WhatsApp.",
                details: { code: "MARKETING_STOPPED" },
            });
        }
    }

    private async assertConsent(
        contactId: string | null,
        category: string,
    ): Promise<void> {
        const consents = contactId
            ? await prisma.consent.findMany({
                  where: {
                      contactId,
                      channel: { in: ["WHATSAPP", "WHATSAPP_MARKETING"] },
                  },
                  select: { channel: true, status: true },
              })
            : [];
        const of = (ch: string) =>
            consents.find((x) => x.channel === ch)?.status;
        if (of("WHATSAPP") !== "GRANTED") {
            throw new ConflictException({
                message:
                    "They haven't said yes to WhatsApp messages from you, so you can't start the conversation again. Wait for them to write.",
                details: { code: "NO_CONSENT" },
            });
        }
        if (
            category === "MARKETING" &&
            of("WHATSAPP_MARKETING") === "REVOKED"
        ) {
            throw new ConflictException({
                message: "They asked for no offers on WhatsApp.",
                details: { code: "MARKETING_STOPPED" },
            });
        }
    }

    private async queue(
        ctx: OrganizationContext,
        conversationId: string,
        now: Date,
        content: {
            kind: "TEXT" | "TEMPLATE";
            body: string;
            templateId?: string;
            variables?: Record<string, string>;
        },
    ): Promise<MessageView> {
        const organizationId = ctx.organizationId;
        const m = await prisma.$transaction(async (tx) => {
            const row = await tx.conversationMessage.create({
                data: {
                    organizationId,
                    conversationId,
                    direction: "OUT",
                    status: "QUEUED",
                    source: "INBOX",
                    authorUserId: ctx.userId,
                    createdAt: now,
                    ...content,
                },
                select: MESSAGE_SELECT,
            });
            await tx.conversation.update({
                where: { id: conversationId },
                data: {
                    lastMessageAt: now,
                    firstUnansweredAt: null,
                    status: "OPEN",
                },
            });
            await queueSend(tx, {
                organizationId,
                conversationMessageId: row.id,
            });
            return row;
        });
        return this.messageView(m, ctx.userId, await this.names([ctx.userId]));
    }

    private async metaRead(
        organizationId: string,
        conversationId: string,
        channelId: string,
    ): Promise<void> {
        try {
            const [last, channel] = await Promise.all([
                prisma.conversationMessage.findFirst({
                    where: {
                        organizationId,
                        conversationId,
                        direction: "IN",
                        externalId: { not: null },
                    },
                    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                    select: { externalId: true },
                }),
                connectedWhatsApp(organizationId),
            ]);
            if (!last?.externalId || !channel?.externalId) return;
            if (channel.id !== channelId) return;
            await this.graph.markRead(
                channel.externalId,
                channel.token,
                last.externalId,
            );
        } catch (error) {
            this.logger.warn(
                `inbox mark-read at Meta failed for ${organizationId}: ${isMetaError(error) ? error.detail : error instanceof Error ? error.name : "error"}`,
            );
        }
    }

    /** Who may answer, by name, for the assign menu. */
    private async team(organizationId: string): Promise<Person[]> {
        const holders = await teamHolding(organizationId, "message:write");
        const names = await this.names(holders.map((h) => h.userId));
        return holders.map((h) => ({
            userId: h.userId,
            name: names.get(h.userId) ?? (h.email || "A teammate"),
        }));
    }

    private async person(userId: string): Promise<Person> {
        const names = await this.names([userId]);
        return { userId, name: names.get(userId) ?? "A teammate" };
    }

    private async names(userIds: string[]): Promise<Map<string, string>> {
        const ids = [...new Set(userIds)];
        if (ids.length === 0) return new Map();
        const users = await prisma.user.findMany({
            where: { id: { in: ids } },
            select: { id: true, name: true },
        });
        return new Map(
            users.flatMap((u) => {
                const n = firstName(u.name);
                return n ? [[u.id, n] as const] : [];
            }),
        );
    }

    private messageView(
        m: Row,
        viewer: string,
        names: Map<string, string>,
    ): MessageView {
        const media = m.media as {
            mimeType?: unknown;
            filename?: unknown;
        } | null;
        return {
            id: m.id,
            direction: m.direction,
            kind: m.kind,
            body: m.body,
            media: media
                ? {
                      mimeType:
                          typeof media.mimeType === "string" && media.mimeType
                              ? media.mimeType
                              : null,
                      filename:
                          typeof media.filename === "string"
                              ? media.filename
                              : null,
                  }
                : null,
            template: m.template?.name ?? null,
            status: m.status,
            errorCode: m.errorCode,
            source: m.source,
            by: m.authorUserId ? (names.get(m.authorUserId) ?? null) : null,
            mine: m.authorUserId === viewer,
            at: m.createdAt,
        };
    }

    /** The page's rows, read in a handful of queries, in the keys' order. */
    private async rows(
        organizationId: string,
        keys: { kind: InboxChannel; id: string; contactId: string | null }[],
        team: Person[],
        now: Date = new Date(),
    ): Promise<InboxRowView[]> {
        const convIds = keys.filter((k) => k.kind !== "SITE").map((k) => k.id);
        const threadIds = keys
            .filter((k) => k.kind === "SITE")
            .map((k) => k.id);
        const contactIds = [
            ...new Set(
                keys.map((k) => k.contactId).filter((c): c is string => !!c),
            ),
        ];
        const [convs, lastOut, threads, lastThread, lastCustomer, contacts] =
            await Promise.all([
                convIds.length
                    ? prisma.conversation.findMany({
                          where: { organizationId, id: { in: convIds } },
                      })
                    : [],
                convIds.length
                    ? prisma.conversationMessage.findMany({
                          where: {
                              organizationId,
                              conversationId: { in: convIds },
                              direction: { not: "NOTE" },
                          },
                          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                          distinct: ["conversationId"],
                          select: {
                              conversationId: true,
                              body: true,
                              kind: true,
                              direction: true,
                          },
                      })
                    : [],
                threadIds.length
                    ? prisma.customerThread.findMany({
                          where: { organizationId, id: { in: threadIds } },
                          select: {
                              id: true,
                              staffReadAt: true,
                              lastMessageAt: true,
                          },
                      })
                    : [],
                threadIds.length
                    ? prisma.customerThreadMessage.findMany({
                          where: {
                              organizationId,
                              threadId: { in: threadIds },
                          },
                          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                          distinct: ["threadId"],
                          select: { threadId: true, body: true, author: true },
                      })
                    : [],
                threadIds.length
                    ? prisma.customerThreadMessage.findMany({
                          where: {
                              organizationId,
                              threadId: { in: threadIds },
                              author: "CUSTOMER",
                          },
                          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                          distinct: ["threadId"],
                          select: { threadId: true, createdAt: true },
                      })
                    : [],
                contactIds.length
                    ? prisma.contact.findMany({
                          where: { organizationId, id: { in: contactIds } },
                          select: {
                              id: true,
                              firstName: true,
                              lastName: true,
                              phone: true,
                          },
                      })
                    : [],
            ]);
        const conv = new Map(convs.map((c) => [c.id, c]));
        const out = new Map(lastOut.map((m) => [m.conversationId, m]));
        const thread = new Map(threads.map((t) => [t.id, t]));
        const tLast = new Map(lastThread.map((m) => [m.threadId, m]));
        const tCustomer = new Map(lastCustomer.map((m) => [m.threadId, m]));
        const contact = new Map(contacts.map((c) => [c.id, c]));
        const teamName = new Map(team.map((p) => [p.userId, p.name]));
        const assigneeIds = convs
            .map((c) => c.assigneeUserId)
            .filter((u): u is string => !!u && !teamName.has(u));
        const others = await this.names(assigneeIds);

        return keys.flatMap((k): InboxRowView[] => {
            const who = k.contactId ? contact.get(k.contactId) : undefined;
            if (k.kind !== "SITE") {
                const c = conv.get(k.id);
                if (!c) return [];
                const last = out.get(c.id);
                const webchat = k.kind === "WEBCHAT";
                return [
                    {
                        kind: k.kind,
                        id: c.id,
                        contactId: c.contactId,
                        name:
                            (who && personName(who)) ??
                            c.profileName ??
                            c.phone ??
                            c.email ??
                            (webchat ? "Website visitor" : "WhatsApp customer"),
                        phone: c.phone,
                        preview: last
                            ? {
                                  body: last.body,
                                  kind: last.kind,
                                  mine: last.direction === "OUT",
                              }
                            : null,
                        lastMessageAt: c.lastMessageAt,
                        unread:
                            !!c.lastInboundAt &&
                            (!c.staffReadAt || c.lastInboundAt > c.staffReadAt),
                        status: c.status,
                        assignee: c.assigneeUserId
                            ? {
                                  userId: c.assigneeUserId,
                                  name:
                                      teamName.get(c.assigneeUserId) ??
                                      others.get(c.assigneeUserId) ??
                                      "A teammate",
                              }
                            : null,
                        windowClosesAt: webchat
                            ? null
                            : windowClosesAt(c.lastInboundAt, now),
                    },
                ];
            }
            const t = thread.get(k.id);
            if (!t) return [];
            const last = tLast.get(t.id);
            const fromThem = tCustomer.get(t.id);
            return [
                {
                    kind: "SITE",
                    id: t.id,
                    contactId: k.contactId,
                    name: (who && personName(who)) ?? "Customer",
                    phone: who?.phone ?? null,
                    preview: last
                        ? {
                              body: last.body,
                              kind: "TEXT",
                              mine: last.author !== "CUSTOMER",
                          }
                        : null,
                    lastMessageAt: t.lastMessageAt,
                    unread:
                        !!fromThem &&
                        (!t.staffReadAt || fromThem.createdAt > t.staffReadAt),
                    status: "OPEN",
                    assignee: null,
                    windowClosesAt: null,
                },
            ];
        });
    }
}

/** The details as text, trimmed, within bounds; anything else dropped. */
function cleanVariables(
    raw: Record<string, unknown> | undefined,
): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw ?? {}).slice(0, 50)) {
        if (!/^[\w]{1,60}$/.test(k) || typeof v !== "string") continue;
        const value = v.trim();
        if (value.length > VARIABLE_MAX) {
            throw new BadRequestException(`{{${k}}} is too long.`);
        }
        out[k] = value;
    }
    return out;
}

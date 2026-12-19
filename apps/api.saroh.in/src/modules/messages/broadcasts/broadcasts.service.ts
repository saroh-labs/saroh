import {
    BadRequestException,
    ConflictException,
    HttpException,
    HttpStatus,
    Inject,
    Injectable,
    Logger,
    NotFoundException,
} from "@nestjs/common";
import type { Broadcast, Prisma, WhatsAppTemplate } from "@saroh/database";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../../common/types/organization-context";
import { phoneFresh } from "../../account-phone/phone-freshness";
import { allows, authorize } from "../../organizations/organization-policy";
import type { WindowLimiter } from "../../rate-limits/shared-window";
import { SharedRateLimiter } from "../../rate-limits/shared-window";
import { slotKey, templateSlots } from "../automatic/notice-details";
import type { WaGraphPort } from "../meta/wa-graph.port";
import { WA_GRAPH } from "../meta/wa-graph.port";
import { templateSend } from "../send/template-params";
import { connectedWhatsApp } from "../templates/whatsapp-channel";
import type { AudienceKind } from "./audience";
import { AUDIENCE_KINDS, AUDIENCE_LABELS, resolveAudience } from "./audience";
import type { Estimate } from "./cost";
import { dailyLimitOf, estimateCost, startedToday } from "./cost";
import type {
    EstimateBroadcastDto,
    SaveBroadcastDto,
    SendBroadcastDto,
} from "./dto";
import { queueBroadcastRun } from "./fan-out.handler";
import type { BlankValue } from "./fill";
import { cleanBlanks, fillFor, missingBlank } from "./fill";

/** The categories a broadcast may use: offers, or news as an update. */
const BROADCAST_CATEGORIES = ["MARKETING", "UTILITY"];
/** How far ahead a broadcast may be set. */
const MAX_AHEAD_MS = 60 * 86_400_000;
/** "Send me a test": a few an hour for one person in one business. */
const TESTS_PER_HOUR = 5;
const HOUR_MS = 3_600_000;

export interface BroadcastTemplate {
    id: string;
    name: string;
    language: string;
    category: string;
    components: unknown;
    slots: string[];
}

export interface BroadcastStats {
    sent: number;
    delivered: number;
    read: number;
    replied: number;
    failed: number;
    queued: number;
    skipped: number;
    /** Reached them, then they said no to WhatsApp or tapped Stop on offers. */
    stopped: number;
}

export interface BroadcastRow {
    id: string;
    name: string;
    status: Broadcast["status"];
    audience: { kind: AudienceKind; label: string };
    template: { id: string; name: string };
    scheduledAt: string | null;
    createdAt: string;
    stats: BroadcastStats;
}

export interface BroadcastDetail extends BroadcastRow {
    variables: Record<string, BlankValue>;
    estimate: Estimate | null;
    skips: { reason: string; count: number }[];
}

export interface BroadcastsView {
    /** Null: no WhatsApp number connected. */
    channel: { address: string | null; currency: string | null } | null;
    broadcasts: BroadcastRow[];
    audiences: { kind: AudienceKind; label: string; count: number }[];
    templates: BroadcastTemplate[];
    canChange: boolean;
}

export interface EstimateView {
    audience: { kind: AudienceKind; count: number };
    skipped: { noConsent: number; stopped: number; noPhone: number };
    estimate: Estimate;
    /** People the number may still start a conversation with today; null: no cap. */
    limit: { perDay: number | null; leftToday: number | null };
}

export interface CostsView {
    currency: string | null;
    /** False: Meta gave no cost for this account; the screen says so. */
    available: boolean;
    from: string;
    lines: { category: string; volume: number; cost: string }[];
    total: string | null;
}

const EMPTY_STATS: BroadcastStats = {
    sent: 0,
    delivered: 0,
    read: 0,
    replied: 0,
    failed: 0,
    queued: 0,
    skipped: 0,
    stopped: 0,
};

/**
 * Messages › Broadcasts (WA4) and Costs (WA7), U6: one approved template
 * to a list of customers who said yes to WhatsApp, now or later; an
 * estimate of Meta's charge before, Meta's own figures after. Reads ask
 * `message:read`, every change `comms:manage` (DEC-306). Sending is
 * `fan-out.handler.ts`.
 */
@Injectable()
export class BroadcastsService {
    private readonly logger = new Logger(BroadcastsService.name);

    constructor(@Inject(WA_GRAPH) private readonly graph: WaGraphPort) {}

    async list(ctx: OrganizationContext): Promise<BroadcastsView> {
        authorize(ctx, "message:read");
        const org = ctx.organizationId;
        const channel = await channelOf(org);
        const now = new Date();
        const [rows, templates, audiences] = await Promise.all([
            prisma.broadcast.findMany({
                where: { organizationId: org },
                include: { template: { select: { id: true, name: true } } },
                orderBy: { createdAt: "desc" },
                take: 200,
            }),
            channel ? choosable(org, channel.id) : [],
            Promise.all(
                AUDIENCE_KINDS.map(async (kind) => ({
                    kind,
                    label: AUDIENCE_LABELS[kind],
                    count: (await resolveAudience(org, kind, now)).people
                        .length,
                })),
            ),
        ]);
        const stats = await statsOf(
            org,
            rows.map((r) => r.id),
        );
        return {
            channel: channel
                ? { address: channel.address, currency: channel.currency }
                : null,
            broadcasts: rows.map((r) => rowOf(r, stats.get(r.id))),
            audiences,
            templates: templates.map(templateView),
            canChange: allows(ctx, "comms:manage"),
        };
    }

    async get(ctx: OrganizationContext, id: string): Promise<BroadcastDetail> {
        authorize(ctx, "message:read");
        const b = await this.find(ctx.organizationId, id);
        const [stats, skips] = await Promise.all([
            statsOf(ctx.organizationId, [b.id]),
            prisma.broadcastRecipient.groupBy({
                by: ["skipReason"],
                where: {
                    organizationId: ctx.organizationId,
                    broadcastId: b.id,
                    messageId: null,
                    skipReason: { not: null },
                },
                _count: { _all: true },
            }),
        ]);
        return {
            ...rowOf(b, stats.get(b.id)),
            variables: b.variables as Record<string, BlankValue>,
            estimate: (b.estimate as Estimate | null) ?? null,
            skips: skips.map((s) => ({
                reason: s.skipReason ?? "",
                count: s._count._all,
            })),
        };
    }

    async create(
        ctx: OrganizationContext,
        dto: SaveBroadcastDto,
    ): Promise<BroadcastDetail> {
        authorize(ctx, "comms:manage");
        const org = ctx.organizationId;
        const { channel, template, variables } = await this.checked(org, dto);
        const b = await prisma.broadcast.create({
            data: {
                organizationId: org,
                channelId: channel.id,
                templateId: template.id,
                name: dto.name.trim() || template.name,
                variables,
                audience: { kind: dto.audience },
                createdByUserId: ctx.userId,
            },
        });
        return this.get(ctx, b.id);
    }

    async update(
        ctx: OrganizationContext,
        id: string,
        dto: SaveBroadcastDto,
    ): Promise<BroadcastDetail> {
        authorize(ctx, "comms:manage");
        const org = ctx.organizationId;
        await this.find(org, id);
        const { template, variables } = await this.checked(org, dto);
        const { count } = await prisma.broadcast.updateMany({
            where: { id, organizationId: org, status: "DRAFT" },
            data: {
                templateId: template.id,
                name: dto.name.trim() || template.name,
                variables,
                audience: { kind: dto.audience },
            },
        });
        if (count === 0) throw notDraft();
        return this.get(ctx, id);
    }

    async remove(ctx: OrganizationContext, id: string): Promise<void> {
        authorize(ctx, "comms:manage");
        await this.find(ctx.organizationId, id);
        const { count } = await prisma.broadcast.deleteMany({
            where: {
                id,
                organizationId: ctx.organizationId,
                status: { in: ["DRAFT", "CANCELLED"] },
            },
        });
        if (count === 0) {
            throw new ConflictException(
                "A broadcast that is sending or sent stays, with its results.",
            );
        }
    }

    async estimate(
        ctx: OrganizationContext,
        dto: EstimateBroadcastDto,
    ): Promise<EstimateView> {
        authorize(ctx, "message:read");
        const org = ctx.organizationId;
        const channel = await requireChannel(org);
        const template = await prisma.whatsAppTemplate.findFirst({
            where: { id: dto.templateId, organizationId: org },
        });
        if (!template) throw new NotFoundException("Template not found");
        return this.estimateFor(org, channel, template.category, dto.audience);
    }

    /** Send now, or at `at`: the broadcast leaves its draft and its first run is queued. */
    async send(
        ctx: OrganizationContext,
        id: string,
        dto: SendBroadcastDto,
    ): Promise<BroadcastDetail> {
        authorize(ctx, "comms:manage");
        const org = ctx.organizationId;
        const now = new Date();
        const b = await this.find(org, id);
        const at = dto.at ? new Date(dto.at) : now;
        if (at.getTime() > now.getTime() + MAX_AHEAD_MS) {
            throw new BadRequestException("Choose a time in the next 60 days.");
        }
        const when = at < now ? now : at;
        const channel = await requireChannel(org);
        const { template, variables } = await this.checked(org, {
            name: b.name,
            templateId: b.templateId,
            audience: (b.audience as { kind: AudienceKind }).kind,
            variables: b.variables as Record<string, unknown>,
        });
        const missing = missingBlank(
            templateSlots(template.components) ?? [],
            variables,
        );
        if (missing) {
            throw new BadRequestException({
                message: "Fill in every blank of the message first.",
                details: { field: missing },
            });
        }
        const e = await this.estimateFor(
            org,
            channel,
            template.category,
            (b.audience as { kind: AudienceKind }).kind,
        );
        if (e.audience.count === 0) {
            throw new BadRequestException(
                "Nobody on this list has said yes to WhatsApp offers yet.",
            );
        }
        await prisma.$transaction(async (tx) => {
            const { count } = await tx.broadcast.updateMany({
                where: { id, organizationId: org, status: "DRAFT" },
                data: {
                    status: "SCHEDULED",
                    scheduledAt: when,
                    estimate: e.estimate as unknown as Prisma.InputJsonObject,
                },
            });
            if (count === 0) throw notDraft();
            await queueBroadcastRun(tx, {
                organizationId: org,
                broadcastId: id,
                runAt: when,
            });
        });
        this.logger.log(`broadcast_scheduled: org=${org} id=${id}`);
        return this.get(ctx, id);
    }

    /**
     * "Send me a test": the broadcast's template, its blanks filled as for
     * the member, to the signed-in member's own phone, verified and fresh
     * (DEC-198), and nobody else's. Straight to Meta: no recipient, no
     * message, so it never counts as a broadcast send. Rate limited.
     */
    async sendTest(
        ctx: OrganizationContext,
        id: string,
    ): Promise<{ to: string }> {
        authorize(ctx, "comms:manage");
        const org = ctx.organizationId;
        const b = await this.find(org, id);
        const user = await prisma.user.findUnique({
            where: { id: ctx.userId },
            select: { name: true, phoneE164: true, phoneVerifiedAt: true },
        });
        if (
            !user?.phoneE164 ||
            !user.phoneVerifiedAt ||
            !(await phoneFresh(ctx.userId, user.phoneVerifiedAt))
        ) {
            throw new BadRequestException({
                message:
                    "Add and verify your phone number in your account first.",
                details: { code: "NO_VERIFIED_PHONE" },
            });
        }
        const { template, variables } = await this.checked(org, {
            name: b.name,
            templateId: b.templateId,
            audience: (b.audience as { kind: AudienceKind }).kind,
            variables: b.variables as Record<string, unknown>,
        });
        const slots = templateSlots(template.components) ?? [];
        const missing = missingBlank(slots, variables);
        if (missing) {
            throw new BadRequestException({
                message: "Fill in every blank of the message first.",
                details: { field: missing },
            });
        }
        const channel = await connectedWhatsApp(org);
        if (!channel?.externalId) {
            throw new ConflictException({
                message: "Connect your WhatsApp number first.",
                details: { code: "WHATSAPP_NOT_CONNECTED" },
            });
        }
        // Low quality holds broadcasts (fan-out.handler.ts); tests wait with them.
        const held = await prisma.messageChannel.findFirst({
            where: { id: channel.id, organizationId: org },
            select: { health: true },
        });
        if ((held?.health as { quality?: unknown } | null)?.quality === "RED") {
            throw new ConflictException({
                message:
                    "WhatsApp rated your number Low. Tests wait until it rises.",
                details: { code: "WHATSAPP_QUALITY_LOW" },
            });
        }
        if (!(await this.limiter().take(`${org}:${ctx.userId}`))) {
            throw new HttpException(
                "You sent a few tests already. Try again in an hour.",
                HttpStatus.TOO_MANY_REQUESTS,
            );
        }
        // An empty name fills the blank as fillFor does for a nameless customer.
        const firstName = /\S+/.exec(user.name ?? "")?.[0] ?? null;
        try {
            await this.graph.sendTemplate(channel.externalId, channel.token, {
                to: user.phoneE164.replace(/^\+/, ""),
                name: template.name,
                language: template.language,
                components: templateSend(
                    template.components,
                    fillFor(slots, variables, firstName),
                ),
            });
        } catch {
            this.logger.warn(`broadcast_test_failed: org=${org} id=${id}`);
            throw new BadRequestException(
                "WhatsApp didn't send the test. Try again in a minute.",
            );
        }
        return { to: user.phoneE164 };
    }

    /** Replaced in specs. */
    testLimiter: WindowLimiter | null = null;

    private limiter(): WindowLimiter {
        this.testLimiter ??= new SharedRateLimiter(
            "broadcast-tests",
            TESTS_PER_HOUR,
            HOUR_MS,
        );
        return this.testLimiter;
    }

    /**
     * Stops a scheduled or sending broadcast: what is still waiting is not
     * sent (its messages go, the people are marked cancelled); what left
     * stays.
     */
    async cancel(
        ctx: OrganizationContext,
        id: string,
    ): Promise<BroadcastDetail> {
        authorize(ctx, "comms:manage");
        const org = ctx.organizationId;
        await this.find(org, id);
        await prisma.$transaction(async (tx) => {
            const { count } = await tx.broadcast.updateMany({
                where: {
                    id,
                    organizationId: org,
                    status: { in: ["SCHEDULED", "SENDING"] },
                },
                data: { status: "CANCELLED" },
            });
            if (count === 0) {
                throw new ConflictException(
                    "Only a broadcast that hasn't finished can be stopped.",
                );
            }
            const waiting = await tx.broadcastRecipient.findMany({
                where: {
                    organizationId: org,
                    broadcastId: id,
                    message: { status: "QUEUED" },
                },
                select: { id: true, messageId: true },
            });
            await tx.broadcastRecipient.updateMany({
                where: {
                    organizationId: org,
                    broadcastId: id,
                    OR: [
                        { id: { in: waiting.map((w) => w.id) } },
                        { messageId: null, skipReason: null },
                    ],
                },
                data: { skipReason: "cancelled", messageId: null },
            });
            // Their send jobs find no message and do nothing.
            await tx.conversationMessage.deleteMany({
                where: {
                    organizationId: org,
                    status: "QUEUED",
                    id: {
                        in: waiting.flatMap((w) =>
                            w.messageId ? [w.messageId] : [],
                        ),
                    },
                },
            });
        });
        return this.get(ctx, id);
    }

    /** This month so far, as Meta's billing report has it (WA7). */
    async costs(ctx: OrganizationContext): Promise<CostsView> {
        authorize(ctx, "message:read");
        const now = new Date();
        const from = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
        );
        const channel = await connectedWhatsApp(ctx.organizationId);
        const empty = (available: boolean): CostsView => ({
            currency: null,
            available,
            from: from.toISOString(),
            lines: [],
            total: null,
        });
        if (!channel) return empty(false);
        const row = await prisma.messageChannel.findUnique({
            where: { id: channel.id },
            select: { currency: true },
        });
        try {
            const points = await this.graph.pricingAnalytics(
                channel.accountId,
                channel.token,
                { start: from.getTime() / 1000, end: now.getTime() / 1000 },
            );
            const by = new Map<string, { volume: number; cost: number }>();
            for (const p of points) {
                const c = by.get(p.category) ?? { volume: 0, cost: 0 };
                c.volume += p.volume;
                c.cost += p.cost;
                by.set(p.category, c);
            }
            // Meta's figures as given, rounded to the cent only to show.
            const money = (v: number) => v.toFixed(2);
            const total = [...by.values()].reduce((s, c) => s + c.cost, 0);
            return {
                currency: row?.currency ?? null,
                available: true,
                from: from.toISOString(),
                lines: [...by.entries()].map(([category, c]) => ({
                    category,
                    volume: c.volume,
                    cost: money(c.cost),
                })),
                total: money(total),
            };
        } catch {
            this.logger.warn(
                `wa_pricing_unavailable: org=${ctx.organizationId}`,
            );
            return { ...empty(false), currency: row?.currency ?? null };
        }
    }

    private async estimateFor(
        org: string,
        channel: { currency: string | null; health: unknown },
        category: string,
        kind: AudienceKind,
    ): Promise<EstimateView> {
        const now = new Date();
        const a = await resolveAudience(org, kind, now);
        const count = (r: string) =>
            a.skipped.filter((s) => s.reason === r).length;
        const perDay = dailyLimitOf(
            (channel.health as { messagingLimit?: unknown } | null)
                ?.messagingLimit,
        );
        return {
            audience: { kind, count: a.people.length },
            skipped: {
                noConsent: count("no_consent"),
                stopped: count("stopped"),
                noPhone: count("no_phone"),
            },
            estimate: await estimateCost({
                currency: channel.currency,
                category,
                phones: a.people.map((p) => p.phone),
                now,
            }),
            limit: {
                perDay,
                leftToday:
                    perDay === null
                        ? null
                        : Math.max(0, perDay - (await startedToday(org, now))),
            },
        };
    }

    private async find(org: string, id: string) {
        const b = await prisma.broadcast.findFirst({
            where: { id, organizationId: org },
            include: { template: { select: { id: true, name: true } } },
        });
        if (!b) throw new NotFoundException("Broadcast not found");
        return b;
    }

    private async checked(
        org: string,
        dto: SaveBroadcastDto,
    ): Promise<{
        channel: { id: string };
        template: WhatsAppTemplate;
        variables: Record<string, BlankValue>;
    }> {
        const channel = await requireChannel(org);
        const template = await prisma.whatsAppTemplate.findFirst({
            where: { id: dto.templateId, organizationId: org },
        });
        const slots = template ? templateSlots(template.components) : null;
        if (
            !template ||
            !slots ||
            template.channelId !== channel.id ||
            template.status !== "APPROVED" ||
            !BROADCAST_CATEGORIES.includes(template.category) ||
            (template.pausedUntil && template.pausedUntil > new Date())
        ) {
            throw new BadRequestException(
                "Choose an approved offer or update template.",
            );
        }
        return {
            channel,
            template,
            variables: cleanBlanks(slots, dto.variables),
        };
    }
}

const notDraft = () =>
    new ConflictException("Only a draft can be changed or sent.");

async function channelOf(org: string) {
    return prisma.messageChannel.findFirst({
        where: {
            organizationId: org,
            kind: "WHATSAPP",
            status: { in: ["CONNECTED", "ATTENTION"] },
        },
        select: { id: true, address: true, currency: true, health: true },
    });
}

async function requireChannel(org: string) {
    const c = await channelOf(org);
    if (!c) {
        throw new ConflictException({
            message: "Connect your WhatsApp number first.",
            details: { code: "WHATSAPP_NOT_CONNECTED" },
        });
    }
    return c;
}

async function choosable(
    org: string,
    channelId: string,
): Promise<WhatsAppTemplate[]> {
    const now = new Date();
    const all = await prisma.whatsAppTemplate.findMany({
        where: {
            organizationId: org,
            channelId,
            status: "APPROVED",
            category: { in: BROADCAST_CATEGORIES },
        },
        orderBy: { name: "asc" },
    });
    return all.filter(
        (t) =>
            templateSlots(t.components) &&
            !(t.pausedUntil && t.pausedUntil > now),
    );
}

const templateView = (t: WhatsAppTemplate): BroadcastTemplate => ({
    id: t.id,
    name: t.name,
    language: t.language,
    category: t.category,
    components: t.components,
    slots: (templateSlots(t.components) ?? []).map(slotKey),
});

function rowOf(
    b: Broadcast & { template: { id: string; name: string } },
    stats: BroadcastStats | undefined,
): BroadcastRow {
    const kind = (b.audience as { kind?: AudienceKind }).kind ?? "ALL";
    return {
        id: b.id,
        name: b.name,
        status: b.status,
        audience: { kind, label: AUDIENCE_LABELS[kind] },
        template: b.template,
        scheduledAt: b.scheduledAt?.toISOString() ?? null,
        createdAt: b.createdAt.toISOString(),
        stats: stats ?? EMPTY_STATS,
    };
}

/** Results read from the messages' own statuses (WA4 results). */
async function statsOf(
    org: string,
    ids: string[],
): Promise<Map<string, BroadcastStats>> {
    if (ids.length === 0) return new Map();
    const rows = await prisma.$queryRaw<
        ({ broadcastId: string } & BroadcastStats)[]
    >`
        SELECT r."broadcastId",
            count(*) FILTER (WHERE m.status IN ('SENT','DELIVERED','READ'))::int AS sent,
            count(*) FILTER (WHERE m.status IN ('DELIVERED','READ'))::int AS delivered,
            count(*) FILTER (WHERE m.status = 'READ')::int AS read,
            count(*) FILTER (WHERE m.status = 'FAILED')::int AS failed,
            count(*) FILTER (WHERE m.status = 'QUEUED')::int AS queued,
            count(*) FILTER (WHERE r."messageId" IS NULL AND r."skipReason" IS NOT NULL)::int AS skipped,
            count(*) FILTER (WHERE m.status IN ('SENT','DELIVERED','READ') AND EXISTS (
                SELECT 1 FROM "ConversationMessage" i
                WHERE i."conversationId" = m."conversationId"
                  AND i."organizationId" = r."organizationId"
                  AND i.direction = 'IN'
                  AND i."createdAt" > m."createdAt"))::int AS replied,
            count(*) FILTER (WHERE m.status IN ('SENT','DELIVERED','READ') AND EXISTS (
                SELECT 1 FROM "Consent" c
                WHERE c."contactId" = r."contactId"
                  AND c."organizationId" = r."organizationId"
                  AND c.channel IN ('WHATSAPP','WHATSAPP_MARKETING')
                  AND c.status = 'REVOKED'
                  AND c."updatedAt" > m."createdAt"))::int AS stopped
        FROM "BroadcastRecipient" r
        LEFT JOIN "ConversationMessage" m ON m.id = r."messageId"
        WHERE r."organizationId" = ${org} AND r."broadcastId" = ANY(${ids})
        GROUP BY r."broadcastId"`;
    return new Map(rows.map(({ broadcastId, ...s }) => [broadcastId, s]));
}

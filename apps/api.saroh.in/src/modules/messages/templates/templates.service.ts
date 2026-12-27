import {
    BadGatewayException,
    BadRequestException,
    ConflictException,
    Inject,
    Injectable,
    Logger,
    NotFoundException,
    ServiceUnavailableException,
} from "@nestjs/common";
import type { Prisma, WhatsAppTemplate } from "@saroh/database";
import { prisma } from "@saroh/database";

import { prismaErrorCode } from "../../../common/prisma-errors";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { allows, authorize } from "../../organizations/organization-policy";
import { isMetaError } from "../../social/meta/social-meta.port";
import type {
    WaGraphPort,
    WaLibraryTemplate,
    WaTemplate,
} from "../meta/wa-graph.port";
import { WA_GRAPH } from "../meta/wa-graph.port";
import type { CreateTemplateDto, UseLibraryTemplateDto } from "./dto";
import { buildTemplate } from "./template-rules";
import type { OpenWhatsApp } from "./whatsapp-channel";
import { connectedWhatsApp, requireWhatsApp } from "./whatsapp-channel";

/** A template as the app shows it. */
export interface TemplateView {
    id: string;
    name: string;
    language: string;
    category: string;
    /** What Meta had it as before it moved it; set: say so. */
    previousCategory: string | null;
    status: string;
    quality: string | null;
    rejectedReason: string | null;
    pausedUntil: Date | null;
    libraryName: string | null;
    components: unknown;
    updatedAt: Date;
}

export interface TemplateList {
    /** Null: no WhatsApp number connected, so nothing to show or make. */
    channel: { address: string | null } | null;
    templates: TemplateView[];
    /** `comms:manage`: sync, make and delete. */
    canChange: boolean;
}

/** The most pages of 100 one sync reads (Meta's cap is 250 a business, usually far fewer). */
const SYNC_PAGES = 20;

const view = (t: WhatsAppTemplate): TemplateView => ({
    id: t.id,
    name: t.name,
    language: t.language,
    category: t.category,
    previousCategory: t.previousCategory,
    status: t.status,
    quality: t.quality,
    rejectedReason: t.rejectedReason,
    pausedUntil: t.pausedUntil,
    libraryName: t.libraryName,
    components: t.components,
    updatedAt: t.updatedAt,
});

/**
 * WhatsApp templates (WA3, DEC-306): kept in step with Meta both ways.
 * Reads need `message:read`, every change `comms:manage`. Meta is asked
 * first and Saroh keeps what Meta answered; a template made in Meta's own
 * tools arrives with a sync, and status, quality and category changes
 * arrive by webhook (`template-fields.ts`).
 */
@Injectable()
export class TemplatesService {
    private readonly logger = new Logger(TemplatesService.name);

    constructor(@Inject(WA_GRAPH) private readonly graph: WaGraphPort) {}

    async list(ctx: OrganizationContext): Promise<TemplateList> {
        authorize(ctx, "message:read");
        const channel = await connectedWhatsApp(ctx.organizationId);
        const canChange = allows(ctx, "comms:manage");
        if (!channel) return { channel: null, templates: [], canChange };
        const rows = await prisma.whatsAppTemplate.findMany({
            where: {
                organizationId: ctx.organizationId,
                channelId: channel.id,
                status: { not: "DELETED" },
            },
            orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        });
        return {
            channel: { address: channel.address },
            templates: rows.map(view),
            canChange,
        };
    }

    async detail(ctx: OrganizationContext, id: string): Promise<TemplateView> {
        authorize(ctx, "message:read");
        return view(await this.own(ctx, id));
    }

    /** Read every template Meta holds for the account; idempotent. */
    async sync(
        ctx: OrganizationContext,
    ): Promise<{ synced: number; removed: number }> {
        authorize(ctx, "comms:manage");
        const channel = await requireWhatsApp(ctx.organizationId);
        const seen: WaTemplate[] = [];
        let after: string | undefined;
        let complete = false;
        for (let page = 0; page < SYNC_PAGES; page++) {
            const r = await this.meta(() =>
                this.graph.listTemplates(
                    channel.accountId,
                    channel.token,
                    after,
                ),
            );
            seen.push(...r.templates.filter((t) => t.name && t.language));
            if (!r.next) {
                complete = true;
                break;
            }
            after = r.next;
        }
        return syncTemplates(ctx.organizationId, channel.id, seen, complete);
    }

    async create(
        ctx: OrganizationContext,
        dto: CreateTemplateDto,
    ): Promise<TemplateView> {
        authorize(ctx, "comms:manage");
        const built = buildTemplate(dto);
        if (!built.ok) throw new BadRequestException(built.problem);
        const channel = await requireWhatsApp(ctx.organizationId);
        const t = built.template;
        return this.submit(ctx, channel, {
            name: t.name,
            language: t.language,
            category: t.category,
            components: t.components,
            parameterFormat: "NAMED",
        });
    }

    async remove(ctx: OrganizationContext, id: string): Promise<void> {
        authorize(ctx, "comms:manage");
        const t = await this.own(ctx, id);
        const channel = await requireWhatsApp(ctx.organizationId);
        await this.meta(() =>
            this.graph.deleteTemplate(
                channel.accountId,
                channel.token,
                t.name,
                t.metaId ?? undefined,
            ),
        );
        try {
            await prisma.whatsAppTemplate.delete({ where: { id: t.id } });
        } catch (error) {
            // A broadcast still names it: kept as history, gone from the list.
            if (prismaErrorCode(error) !== "P2003") throw error;
            await prisma.whatsAppTemplate.update({
                where: { id: t.id },
                data: { status: "DELETED" },
            });
        }
    }

    /** Meta's ready-made utility templates, for bookings, orders and invoices. */
    async library(
        ctx: OrganizationContext,
        search?: string,
    ): Promise<WaLibraryTemplate[]> {
        authorize(ctx, "message:read");
        const channel = await requireWhatsApp(ctx.organizationId);
        return this.meta(() => this.graph.listLibrary(channel.token, search));
    }

    async useLibrary(
        ctx: OrganizationContext,
        name: string,
        dto: UseLibraryTemplateDto,
    ): Promise<TemplateView> {
        authorize(ctx, "comms:manage");
        const channel = await requireWhatsApp(ctx.organizationId);
        const found = (
            await this.meta(() => this.graph.listLibrary(channel.token, name))
        ).find(
            (t) =>
                t.name === name &&
                (!dto.language || t.language === dto.language),
        );
        if (!found) {
            throw new NotFoundException(
                "Meta's library has no template by that name.",
            );
        }
        const inputs: Record<string, unknown>[] = [];
        const buttons: Record<string, unknown>[] = [];
        for (const b of found.buttons) {
            if (b.type === "URL") {
                const url = dto.url?.trim() ?? "";
                if (
                    !/^https:\/\/[^\s{}]+$/.test(url) ||
                    !URL.canParse(url) ||
                    !new URL(url).hostname.includes(".")
                ) {
                    throw new BadRequestException({
                        message: `"${b.text}" opens your website: give its address, starting https://.`,
                        field: "url",
                    });
                }
                inputs.push({ type: "URL", url: { base_url: url } });
                buttons.push({ type: "URL", text: b.text, url });
            } else if (b.type === "PHONE_NUMBER") {
                const phone = dto.phone?.trim() ?? "";
                if (!/^\+[1-9]\d{6,18}$/.test(phone)) {
                    throw new BadRequestException({
                        message: `"${b.text}" calls you: give a number with its country code.`,
                        field: "phone",
                    });
                }
                inputs.push({ type: "PHONE_NUMBER", phone_number: phone });
                buttons.push({
                    type: "PHONE_NUMBER",
                    text: b.text,
                    phone_number: phone,
                });
            } else {
                buttons.push({ type: b.type, text: b.text });
            }
        }
        return this.submit(ctx, channel, {
            name: found.name,
            language: found.language,
            category: found.category,
            libraryName: found.name,
            libraryButtonInputs: inputs,
            // What Saroh shows; Meta takes the library's own words.
            components: [
                ...(found.header
                    ? [{ type: "HEADER", format: "TEXT", text: found.header }]
                    : []),
                { type: "BODY", text: found.body },
                ...(buttons.length ? [{ type: "BUTTONS", buttons }] : []),
            ],
        });
    }

    /** Ask Meta for the template, then keep it as Meta answered (PENDING, mostly). */
    private async submit(
        ctx: OrganizationContext,
        channel: OpenWhatsApp,
        input: {
            name: string;
            language: string;
            category: string;
            components: Record<string, unknown>[];
            parameterFormat?: "NAMED";
            libraryName?: string;
            libraryButtonInputs?: unknown[];
        },
    ): Promise<TemplateView> {
        const key = {
            channelId: channel.id,
            name: input.name,
            language: input.language,
        };
        const existing = await prisma.whatsAppTemplate.findUnique({
            where: { channelId_name_language: key },
        });
        if (existing && existing.status !== "DELETED") {
            throw new ConflictException({
                message:
                    "You already have a template with that name in that language.",
                field: "label",
            });
        }
        const made = await this.meta(() =>
            this.graph.createTemplate(channel.accountId, channel.token, input),
        );
        const data = {
            metaId: made.id || null,
            category: made.category,
            previousCategory: null,
            status: made.status,
            quality: null,
            rejectedReason: null,
            pausedUntil: null,
            components: input.components as Prisma.InputJsonValue,
            libraryName: input.libraryName ?? null,
        };
        const row = await prisma.whatsAppTemplate.upsert({
            where: { channelId_name_language: key },
            create: { organizationId: ctx.organizationId, ...key, ...data },
            update: data,
        });
        return view(row);
    }

    private async own(
        ctx: OrganizationContext,
        id: string,
    ): Promise<WhatsAppTemplate> {
        const t = await prisma.whatsAppTemplate.findFirst({
            where: {
                id,
                organizationId: ctx.organizationId,
                status: { not: "DELETED" },
            },
        });
        if (!t) throw new NotFoundException("Template not found.");
        return t;
    }

    /** A Meta call, its refusal in words a business can act on (codes stay in the log). */
    private async meta<T>(call: () => Promise<T>): Promise<T> {
        try {
            return await call();
        } catch (error) {
            if (!isMetaError(error)) throw error;
            this.logger.warn(`wa_template_meta_refused: ${error.message}`);
            if (error.kind === "auth") {
                throw new ConflictException({
                    message:
                        "Meta no longer accepts Saroh for your WhatsApp. Connect it again.",
                    details: { code: "WHATSAPP_RECONNECT" },
                });
            }
            if (error.kind === "limit" || error.kind === "retry") {
                throw new ServiceUnavailableException(
                    "Meta is busy. Try again in a minute.",
                );
            }
            throw new BadGatewayException(
                "Meta didn't take that. Check the name and words, and try again.",
            );
        }
    }
}

/**
 * Keep Meta's list: insert or update each by (channel, name, language).
 * When the whole list was read, one Saroh holds that Meta no longer has is
 * marked DELETED (a broadcast may still name it).
 */
export async function syncTemplates(
    organizationId: string,
    channelId: string,
    templates: WaTemplate[],
    complete: boolean,
): Promise<{ synced: number; removed: number }> {
    for (const t of templates) {
        const data = {
            metaId: t.id || null,
            category: t.category,
            status: t.status,
            quality: t.quality,
            rejectedReason:
                t.rejectedReason && t.rejectedReason !== "NONE"
                    ? t.rejectedReason
                    : null,
            components: t.components as Prisma.InputJsonValue,
            ...(t.status === "PAUSED" ? {} : { pausedUntil: null }),
        };
        await prisma.whatsAppTemplate.upsert({
            where: {
                channelId_name_language: {
                    channelId,
                    name: t.name,
                    language: t.language,
                },
            },
            create: {
                organizationId,
                channelId,
                name: t.name,
                language: t.language,
                ...data,
            },
            update: data,
        });
    }
    let removed = 0;
    if (complete) {
        const keep = new Set(
            templates.map((t) => `${t.name}\u0000${t.language}`),
        );
        const gone = (
            await prisma.whatsAppTemplate.findMany({
                where: {
                    organizationId,
                    channelId,
                    status: { not: "DELETED" },
                },
                select: { id: true, name: true, language: true },
            })
        ).filter((t) => !keep.has(`${t.name}\u0000${t.language}`));
        if (gone.length) {
            removed = (
                await prisma.whatsAppTemplate.updateMany({
                    where: {
                        id: { in: gone.map((t) => t.id) },
                        organizationId,
                    },
                    data: { status: "DELETED" },
                })
            ).count;
        }
    }
    return { synced: templates.length, removed };
}

import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import type { Prisma, WhatsAppTemplate } from "@saroh/database";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../../common/types/organization-context";
import { CustomerEmailsService } from "../../communications/customer-emails/customer-emails.service";
import { allows, authorize } from "../../organizations/organization-policy";
import { metaName } from "../templates/template-rules";
import { TemplatesService } from "../templates/templates.service";
import type { SaveAutomaticDto } from "./dto";
import type { DetailKey, Slot } from "./notice-details";
import {
    defaultMap,
    DETAILS,
    isDetailKey,
    ROW_DETAILS,
    slotKey,
    templateSlots,
} from "./notice-details";
import type { SuggestedTemplate } from "./suggested";
import { SUGGESTED, suggestedInput } from "./suggested";

/** A template a row can use: approved, utility, not paused, its blanks fillable. */
export interface ChoosableTemplate {
    id: string;
    name: string;
    language: string;
    components: unknown;
    /** Its blanks: "body.1", "header.first_name". */
    slots: string[];
}

export interface AutomaticRow {
    key: string;
    label: string;
    goesWhen: string;
    /** The email's switch as Emails has it; changed there, not here. */
    email: { alwaysOn: boolean; on: boolean };
    /** Null: not turned on for WhatsApp yet. */
    whatsapp: {
        enabled: boolean;
        template: {
            id: string;
            name: string;
            status: string;
            pausedUntil: Date | null;
        };
        variableMap: Record<string, string>;
    } | null;
    /** What its template's blanks can be filled with. */
    details: { key: DetailKey; label: string; example: string }[];
    /** Saroh's own template for it, ready to send to Meta (DEC-314). */
    suggested: SuggestedTemplate | null;
}

export interface AutomaticView {
    /** Null: no WhatsApp number connected. */
    channel: { address: string | null } | null;
    email: { connected: boolean; provider: string | null };
    groups: { label: string; rows: AutomaticRow[] }[];
    /** Approved utility templates; none: offer Meta's ready-made ones. */
    templates: ChoosableTemplate[];
    canChange: boolean;
}

/**
 * Messages › Automatic messages (WA5, U7): Emails' rows, each with a
 * WhatsApp switch and its template. Reads need `message:read` (Emails'
 * list asks it), the switch `comms:manage`. The email side is read-only
 * here. The sending is `whatsapp-notice.ts`, on `customer.notify`.
 */
@Injectable()
export class AutomaticMessagesService {
    constructor(
        private readonly emails: CustomerEmailsService,
        private readonly templates: TemplatesService,
    ) {}

    /**
     * Turn a row on with Saroh's own template (DEC-314, board FD-VG4-B):
     * it is sent to Meta (or the one sent before is reused), and the row
     * goes once Meta approves it; its blanks fill themselves.
     */
    async useSuggested(
        ctx: OrganizationContext,
        rowKey: string,
    ): Promise<AutomaticRow> {
        authorize(ctx, "comms:manage");
        const input = suggestedInput(rowKey);
        const listed = await this.list(ctx);
        const row = listed.groups
            .flatMap((g) => g.rows)
            .find((x) => x.key === rowKey);
        if (!row || !input) {
            throw new NotFoundException(
                "That message isn't one this business sends.",
            );
        }
        if (!listed.channel) {
            throw new BadRequestException({
                message: "Connect your WhatsApp number first.",
                details: { code: "WHATSAPP_NOT_CONNECTED" },
            });
        }
        const name = metaName(input.label);
        const existing = await prisma.whatsAppTemplate.findFirst({
            where: {
                organizationId: ctx.organizationId,
                name,
                language: input.language,
                status: { notIn: ["DELETED", "REJECTED"] },
            },
            select: { id: true },
        });
        const templateId =
            existing?.id ?? (await this.templates.create(ctx, input)).id;
        const t = await prisma.whatsAppTemplate.findUniqueOrThrow({
            where: { id: templateId },
        });
        const slots = templateSlots(t.components) ?? [];
        const map = defaultMap(slots, ROW_DETAILS[rowKey]);
        const data = {
            enabled: true,
            templateId: t.id,
            variables: map as Prisma.InputJsonObject,
        };
        const saved = await prisma.whatsAppNotice.upsert({
            where: {
                organizationId_rowKey: {
                    organizationId: ctx.organizationId,
                    rowKey,
                },
            },
            create: { organizationId: ctx.organizationId, rowKey, ...data },
            update: data,
            include: { template: true },
        });
        return {
            ...row,
            whatsapp: {
                enabled: saved.enabled,
                template: {
                    id: saved.template.id,
                    name: saved.template.name,
                    status: saved.template.status,
                    pausedUntil: saved.template.pausedUntil,
                },
                variableMap: map,
            },
        };
    }

    async list(ctx: OrganizationContext): Promise<AutomaticView> {
        const list = await this.emails.list(ctx);
        const channel = await whatsAppChannel(ctx.organizationId);
        const [notices, templates] = channel
            ? await Promise.all([
                  prisma.whatsAppNotice.findMany({
                      where: { organizationId: ctx.organizationId },
                      include: { template: true },
                  }),
                  choosable(ctx.organizationId, channel.id),
              ])
            : [[], []];
        const groups: AutomaticView["groups"] = [];
        for (const g of list.groups) {
            const rows: AutomaticRow[] = g.rows
                .filter((r) => r.key in ROW_DETAILS)
                .map((r) => {
                    const n = notices.find((x) => x.rowKey === r.key);
                    return {
                        key: r.key,
                        label: r.label,
                        goesWhen: r.goesWhen,
                        email: {
                            alwaysOn: r.switch === null,
                            on: r.switch?.on ?? true,
                        },
                        whatsapp: n
                            ? {
                                  enabled: n.enabled,
                                  template: {
                                      id: n.template.id,
                                      name: n.template.name,
                                      status: n.template.status,
                                      pausedUntil: n.template.pausedUntil,
                                  },
                                  variableMap: n.variables as Record<
                                      string,
                                      string
                                  >,
                              }
                            : null,
                        details: ROW_DETAILS[r.key].map((key) => ({
                            key,
                            ...DETAILS[key],
                        })),
                        suggested: SUGGESTED[r.key] ?? null,
                    };
                });
            if (rows.length > 0) groups.push({ label: g.label, rows });
        }
        return {
            channel: channel ? { address: channel.address } : null,
            email: {
                connected: list.provider.connected,
                provider: list.provider.key,
            },
            groups,
            templates,
            canChange: allows(ctx, "comms:manage"),
        };
    }

    async save(
        ctx: OrganizationContext,
        rowKey: string,
        dto: SaveAutomaticDto,
    ): Promise<AutomaticRow> {
        authorize(ctx, "comms:manage");
        const listed = await this.list(ctx);
        const row = listed.groups
            .flatMap((g) => g.rows)
            .find((r) => r.key === rowKey);
        if (!row) {
            throw new NotFoundException(
                "That message isn't one this business sends.",
            );
        }
        const where = {
            organizationId_rowKey: {
                organizationId: ctx.organizationId,
                rowKey,
            },
        };
        // Off needs no template: an existing choice is kept for next time.
        if (!dto.enabled && !dto.templateId) {
            if (row.whatsapp) {
                await prisma.whatsAppNotice.update({
                    where,
                    data: { enabled: false },
                });
            }
            return {
                ...row,
                whatsapp: row.whatsapp && { ...row.whatsapp, enabled: false },
            };
        }
        if (!listed.channel) {
            throw new BadRequestException({
                message: "Connect your WhatsApp number first.",
                details: { code: "WHATSAPP_NOT_CONNECTED" },
            });
        }
        const templateId = dto.templateId ?? row.whatsapp?.template.id;
        const t = listed.templates.find((x) => x.id === templateId);
        if (!t) {
            throw new BadRequestException({
                message: "Choose one of your approved utility templates.",
                details: { field: "templateId" },
            });
        }
        const allowed = row.details.map((d) => d.key);
        const map = checkedMap(
            t,
            allowed,
            dto.variableMap ?? row.whatsapp?.variableMap ?? {},
        );
        const data = {
            enabled: dto.enabled,
            templateId: t.id,
            variables: map as Prisma.InputJsonObject,
        };
        const saved = await prisma.whatsAppNotice.upsert({
            where,
            create: { organizationId: ctx.organizationId, rowKey, ...data },
            update: data,
            include: { template: true },
        });
        return {
            ...row,
            whatsapp: {
                enabled: saved.enabled,
                template: {
                    id: saved.template.id,
                    name: saved.template.name,
                    status: saved.template.status,
                    pausedUntil: saved.template.pausedUntil,
                },
                variableMap: map,
            },
        };
    }
}

async function whatsAppChannel(organizationId: string) {
    return prisma.messageChannel.findFirst({
        where: {
            organizationId,
            kind: "WHATSAPP",
            status: { in: ["CONNECTED", "ATTENTION"] },
        },
        select: { id: true, address: true },
    });
}

async function choosable(
    organizationId: string,
    channelId: string,
    now: Date = new Date(),
): Promise<ChoosableTemplate[]> {
    const rows: WhatsAppTemplate[] = await prisma.whatsAppTemplate.findMany({
        where: {
            organizationId,
            channelId,
            status: "APPROVED",
            category: "UTILITY",
            OR: [{ pausedUntil: null }, { pausedUntil: { lte: now } }],
        },
        orderBy: [{ name: "asc" }, { language: "asc" }],
    });
    return rows.flatMap((t) => {
        const slots = templateSlots(t.components);
        return slots
            ? [
                  {
                      id: t.id,
                      name: t.name,
                      language: t.language,
                      components: t.components,
                      slots: slots.map(slotKey),
                  },
              ]
            : [];
    });
}

/**
 * Every blank of the template filled by a detail this row's notices carry:
 * what was sent, else a blank named like a detail fills itself.
 */
function checkedMap(
    t: ChoosableTemplate,
    allowed: DetailKey[],
    given: Record<string, unknown>,
): Record<string, DetailKey> {
    const slots: Slot[] = t.slots.map((k) => {
        const [part, ...name] = k.split(".");
        return { part: part as Slot["part"], name: name.join(".") };
    });
    const map = defaultMap(slots, allowed);
    for (const s of slots) {
        const v = given[slotKey(s)];
        if (isDetailKey(v) && allowed.includes(v)) map[slotKey(s)] = v;
        if (!(slotKey(s) in map)) {
            throw new BadRequestException({
                message: `Choose what fills {{${s.name}}}.`,
                details: { field: `variableMap.${slotKey(s)}` },
            });
        }
    }
    return map;
}

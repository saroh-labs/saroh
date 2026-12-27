import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import { prismaErrorCode } from "../../../common/prisma-errors";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { allows, authorize } from "../../organizations/organization-policy";
import { teamHolding } from "../../organizations/team-powers";
import type {
    AssignMode,
    CreateQuickReplyDto,
    MessagesSettingsDto,
    UpdateQuickReplyDto,
} from "./dto";

/** Enough for any team; stops a script filling the table. */
export const QUICK_REPLY_LIMIT = 200;

export interface QuickReplyView {
    id: string;
    /** Without the slash: the app draws "/trial". */
    shortcut: string;
    body: string;
    updatedAt: string;
}

export interface MessagesSettingsView {
    assignMode: AssignMode;
    alertAfterMinutes: number | null;
    awayOn: boolean;
    awayMessage: string | null;
    /** Everyone who may answer messages, and whether new chats come to them (WA16). */
    people: { userId: string; name: string; inRotation: boolean }[];
    canChange: boolean;
}

export interface OptInView {
    connected: boolean;
    /** The number as people see it. */
    number: string | null;
    /** `https://wa.me/<digits>?text=…`; null without a number. */
    link: string | null;
    text: string;
}

/** What the chat opens with, typed for the customer to send. */
export const OPT_IN_TEXT = "Hi! Please send me updates and offers.";

const TAKEN = "That shortcut is taken. Choose another.";

const view = (r: {
    id: string;
    shortcut: string;
    body: string;
    updatedAt: Date;
}): QuickReplyView => ({
    id: r.id,
    shortcut: r.shortcut,
    body: r.body,
    updatedAt: r.updatedAt.toISOString(),
});

/** The chat link for a number: digits only, as wa.me takes it. */
export function optInLink(address: string | null, text: string): string | null {
    const digits = (address ?? "").replace(/\D/g, "");
    if (digits.length < 6) return null;
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Messages › Settings (DEC-306, WA6, WA8, WA16): quick replies, how the
 * inbox runs, and the opt-in link. Reads need `message:read`; writes
 * `comms:manage`. Kept here; who gets a chat, the alerts and the away
 * message are acted on in `../routing/` (U10).
 */
@Injectable()
export class MessagesSettingsService {
    async listQuickReplies(ctx: OrganizationContext) {
        authorize(ctx, "message:read");
        const rows = await prisma.quickReply.findMany({
            where: { organizationId: ctx.organizationId },
            orderBy: { shortcut: "asc" },
            select: { id: true, shortcut: true, body: true, updatedAt: true },
        });
        return {
            replies: rows.map(view),
            canChange: allows(ctx, "comms:manage"),
        };
    }

    async createQuickReply(
        ctx: OrganizationContext,
        dto: CreateQuickReplyDto,
    ): Promise<QuickReplyView> {
        authorize(ctx, "comms:manage");
        const count = await prisma.quickReply.count({
            where: { organizationId: ctx.organizationId },
        });
        if (count >= QUICK_REPLY_LIMIT) {
            throw new BadRequestException(
                `You have ${QUICK_REPLY_LIMIT} quick replies. Delete one to add another.`,
            );
        }
        try {
            return view(
                await prisma.quickReply.create({
                    data: {
                        organizationId: ctx.organizationId,
                        shortcut: dto.shortcut,
                        body: dto.body,
                    },
                }),
            );
        } catch (err) {
            if (prismaErrorCode(err) === "P2002") {
                throw new ConflictException(TAKEN);
            }
            throw err;
        }
    }

    async updateQuickReply(
        ctx: OrganizationContext,
        id: string,
        dto: UpdateQuickReplyDto,
    ): Promise<QuickReplyView> {
        authorize(ctx, "comms:manage");
        try {
            const { count } = await prisma.quickReply.updateMany({
                where: { id, organizationId: ctx.organizationId },
                data: {
                    ...(dto.shortcut !== undefined
                        ? { shortcut: dto.shortcut }
                        : {}),
                    ...(dto.body !== undefined ? { body: dto.body } : {}),
                },
            });
            if (count === 0)
                throw new NotFoundException("Quick reply not found");
        } catch (err) {
            if (prismaErrorCode(err) === "P2002") {
                throw new ConflictException(TAKEN);
            }
            throw err;
        }
        const row = await prisma.quickReply.findFirstOrThrow({
            where: { id, organizationId: ctx.organizationId },
        });
        return view(row);
    }

    async deleteQuickReply(ctx: OrganizationContext, id: string) {
        authorize(ctx, "comms:manage");
        const { count } = await prisma.quickReply.deleteMany({
            where: { id, organizationId: ctx.organizationId },
        });
        if (count === 0) throw new NotFoundException("Quick reply not found");
    }

    async settings(ctx: OrganizationContext): Promise<MessagesSettingsView> {
        authorize(ctx, "message:read");
        const row = await prisma.messagesSettings.findUnique({
            where: { organizationId: ctx.organizationId },
        });
        return {
            assignMode: row?.assignMode ?? "NONE",
            // No row yet: the schema's default, ten minutes.
            alertAfterMinutes: row ? row.alertAfterMinutes : 10,
            awayOn: row?.awayOn ?? false,
            awayMessage: row?.awayMessage ?? null,
            people: await this.people(
                ctx.organizationId,
                row?.notInRotation ?? [],
            ),
            canChange: allows(ctx, "comms:manage"),
        };
    }

    /** Who may answer messages, by name, in or out of turn. */
    private async people(organizationId: string, notInRotation: string[]) {
        const holders = await teamHolding(organizationId, "message:write");
        const users = await prisma.user.findMany({
            where: { id: { in: holders.map((h) => h.userId) } },
            select: { id: true, name: true },
        });
        const out = new Set(notInRotation);
        return holders
            .map((h) => ({
                userId: h.userId,
                name:
                    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- a blank name falls through
                    users.find((u) => u.id === h.userId)?.name?.trim() ||
                    h.email ||
                    "A teammate",
                inRotation: !out.has(h.userId),
            }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }

    async saveSettings(
        ctx: OrganizationContext,
        dto: MessagesSettingsDto,
    ): Promise<MessagesSettingsView> {
        authorize(ctx, "comms:manage");
        const awayMessage = dto.awayMessage ?? null;
        if (dto.awayOn && !awayMessage) {
            throw new BadRequestException(
                "Write the away message, or turn it off.",
            );
        }
        const data = {
            assignMode: dto.assignMode,
            alertAfterMinutes: dto.alertAfterMinutes,
            awayOn: dto.awayOn,
            awayMessage,
            ...(dto.notInRotation
                ? { notInRotation: [...new Set(dto.notInRotation)] }
                : {}),
        };
        const row = await prisma.messagesSettings.upsert({
            where: { organizationId: ctx.organizationId },
            create: { organizationId: ctx.organizationId, ...data },
            update: data,
            select: { notInRotation: true },
        });
        return {
            assignMode: data.assignMode,
            alertAfterMinutes: data.alertAfterMinutes,
            awayOn: data.awayOn,
            awayMessage,
            people: await this.people(ctx.organizationId, row.notInRotation),
            canChange: true,
        };
    }

    async optIn(ctx: OrganizationContext): Promise<OptInView> {
        authorize(ctx, "message:read");
        const channel = await prisma.messageChannel.findFirst({
            where: {
                organizationId: ctx.organizationId,
                kind: "WHATSAPP",
                status: { in: ["CONNECTED", "ATTENTION"] },
            },
            select: { address: true },
        });
        return {
            connected: Boolean(channel),
            number: channel?.address ?? null,
            link: channel ? optInLink(channel.address, OPT_IN_TEXT) : null,
            text: OPT_IN_TEXT,
        };
    }
}

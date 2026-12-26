import { Injectable } from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../../common/types/organization-context";
import { allows, authorize } from "../../organizations/organization-policy";
import { dailyLimitOf, startedToday } from "../broadcasts/cost";
import { appIdle, healthOf } from "./health";

/** What needs the business, the most urgent first (WA15). */
export type HealthIssue =
    | { kind: "disconnected" }
    | { kind: "inactive"; since: string }
    | { kind: "payment" }
    | { kind: "quality"; quality: string }
    /** A broadcast is waiting: the day's limit of new people is used up. */
    | { kind: "limit-reached"; limit: string }
    | {
          kind: "template-paused";
          templateId: string;
          name: string;
          until: string | null;
      }
    | {
          kind: "template-rejected";
          templateId: string;
          name: string;
          reason: string | null;
      };

export interface WhatsAppHealthView {
    connected: boolean;
    address: string | null;
    name: string | null;
    coexistence: boolean;
    status: "CONNECTED" | "ATTENTION" | null;
    quality: string | null;
    previousQuality: string | null;
    messagingLimit: string | null;
    payment: "OK" | "MISSING" | null;
    appOpenedAt: string | null;
    nameDecision: string | null;
    accountId: string | null;
    issues: HealthIssue[];
    /** `comms:manage`: may edit templates and reconnect. */
    canManage: boolean;
}

/** WA15: the WhatsApp number's health and what needs the business now. */
@Injectable()
export class WhatsAppHealthService {
    async view(ctx: OrganizationContext): Promise<WhatsAppHealthView> {
        authorize(ctx, "message:read");
        const row = await prisma.messageChannel.findUnique({
            where: {
                organizationId_kind: {
                    organizationId: ctx.organizationId,
                    kind: "WHATSAPP",
                },
            },
        });
        const canManage = allows(ctx, "comms:manage");
        if (!row || row.status === "DISCONNECTED") {
            return {
                connected: false,
                address: null,
                name: null,
                coexistence: false,
                status: null,
                quality: null,
                previousQuality: null,
                messagingLimit: null,
                payment: null,
                appOpenedAt: null,
                nameDecision: null,
                accountId: null,
                issues: [],
                canManage,
            };
        }
        const h = healthOf(row.health);
        const templates = await prisma.whatsAppTemplate.findMany({
            where: {
                organizationId: ctx.organizationId,
                channelId: row.id,
                status: { in: ["PAUSED", "REJECTED"] },
            },
            select: {
                id: true,
                name: true,
                status: true,
                pausedUntil: true,
                rejectedReason: true,
            },
            orderBy: { updatedAt: "desc" },
            take: 10,
        });
        const issues: HealthIssue[] = [];
        if (h.removed && row.status === "ATTENTION") {
            issues.push({ kind: "disconnected" });
        }
        if (appIdle(h, row.coexistence) && h.appOpenedAt) {
            issues.push({ kind: "inactive", since: h.appOpenedAt });
        }
        if (h.payment === "MISSING") issues.push({ kind: "payment" });
        if (h.quality === "RED") {
            issues.push({ kind: "quality", quality: h.quality });
        }
        const perDay = dailyLimitOf(h.messagingLimit);
        if (perDay !== null && h.quality !== "RED") {
            const waiting = await prisma.broadcast.count({
                where: {
                    organizationId: ctx.organizationId,
                    status: "SENDING",
                },
            });
            if (
                waiting > 0 &&
                (await startedToday(ctx.organizationId, new Date())) >= perDay
            ) {
                issues.push({
                    kind: "limit-reached",
                    limit: h.messagingLimit ?? "TIER_250",
                });
            }
        }
        const paused = templates.find((t) => t.status === "PAUSED");
        if (paused) {
            issues.push({
                kind: "template-paused",
                templateId: paused.id,
                name: paused.name,
                until: paused.pausedUntil?.toISOString() ?? null,
            });
        }
        const rejected = templates.find((t) => t.status === "REJECTED");
        if (rejected) {
            issues.push({
                kind: "template-rejected",
                templateId: rejected.id,
                name: rejected.name,
                reason: rejected.rejectedReason,
            });
        }
        return {
            connected: true,
            address: row.address,
            name: row.name,
            coexistence: row.coexistence,
            status: row.status === "ATTENTION" ? "ATTENTION" : "CONNECTED",
            quality: h.quality ?? null,
            previousQuality: h.previousQuality ?? null,
            messagingLimit: h.messagingLimit ?? null,
            payment: h.payment ?? null,
            appOpenedAt: h.appOpenedAt ?? null,
            nameDecision: h.nameDecision ?? null,
            accountId: row.accountId,
            issues,
            canManage,
        };
    }
}

import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Job } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import { SocialMetaError } from "../../social/meta/social-meta.port";
import type { WaGraphPort } from "../meta/wa-graph.port";
import { WA_GRAPH } from "../meta/wa-graph.port";
import { connectedWhatsApp } from "../templates/whatsapp-channel";
import { updateHealth } from "./health";

/** The daily read of every connected WhatsApp's health (WA15, DEC-306). */
export const HEALTH_REFRESH_TYPE = "messages.health-refresh";

export const HEALTH_REFRESH_EVERY_MS = 24 * 60 * 60 * 1000;

const CHAIN_LOCK = `job-chain:${HEALTH_REFRESH_TYPE}`;

/**
 * `messages.health-refresh`: once a day, each connected WhatsApp number's
 * quality, daily limit, payment method and Business app activity read from
 * Meta into `MessageChannel.health`; what got worse tells the team once
 * (`health.ts`). One number's failure is logged by kind and the rest go on.
 * Reschedules itself (ADR-007) under the advisory lock
 * `job-chain:messages.health-refresh`; throws only when the next run can't
 * be enqueued.
 */
@Injectable()
export class HealthRefreshJob {
    private readonly logger = new Logger(HealthRefreshJob.name);

    constructor(@Inject(WA_GRAPH) private readonly graph: WaGraphPort) {}

    readonly handle = async (_job: Job): Promise<void> => {
        const now = new Date();
        try {
            await this.refreshAll(now);
        } catch (error) {
            this.logger.error(
                `messages_health_refresh failed before it finished: ${errorName(error)}`,
            );
        }
        const next = new Date(now.getTime() + HEALTH_REFRESH_EVERY_MS);
        if (!(await this.schedule(next))) {
            throw new Error(
                "Could not schedule the next WhatsApp health refresh; retrying this one",
            );
        }
    };

    /** Every connected number; returns how many were read. */
    async refreshAll(now: Date = new Date()): Promise<number> {
        const channels = await prisma.messageChannel.findMany({
            where: {
                kind: "WHATSAPP",
                status: { not: "DISCONNECTED" },
                tokenCiphertext: { not: null },
            },
            select: { id: true, organizationId: true },
        });
        let read = 0;
        for (const c of channels) {
            try {
                await runInOrgContext(c.organizationId, () =>
                    this.refresh(c.organizationId, now),
                );
                read += 1;
            } catch (error) {
                const kind =
                    error instanceof SocialMetaError
                        ? `${error.kind} ${error.detail}`
                        : errorName(error);
                this.logger.warn(`messages_health_refresh_failed ${kind}`);
            }
        }
        return read;
    }

    async refresh(organizationId: string, now: Date): Promise<void> {
        const c = await connectedWhatsApp(organizationId);
        if (!c?.externalId) return;
        const h = await this.graph.readHealth(
            c.externalId,
            c.accountId,
            c.token,
        );
        await updateHealth(
            organizationId,
            c.id,
            {
                ...(h.qualityRating ? { quality: h.qualityRating } : {}),
                ...(h.messagingLimit
                    ? { messagingLimit: h.messagingLimit }
                    : {}),
                ...(h.payment ? { payment: h.payment } : {}),
                ...(h.appOpenedAt
                    ? {
                          appOpenedAt: new Date(
                              h.appOpenedAt * 1000,
                          ).toISOString(),
                      }
                    : {}),
                refreshedAt: now.toISOString(),
            },
            undefined,
            now,
        );
    }

    /** Leave one run waiting at `runAt`, unless one is. False when none could be. */
    async schedule(runAt: Date): Promise<boolean> {
        try {
            await prisma.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${CHAIN_LOCK}))`;
                const waiting = await tx.job.count({
                    where: { type: HEALTH_REFRESH_TYPE, status: "PENDING" },
                });
                if (waiting > 0) return;
                await tx.job.create({
                    data: { type: HEALTH_REFRESH_TYPE, payload: {}, runAt },
                });
            });
            return true;
        } catch (error) {
            this.logger.error(
                `Could not schedule the next WhatsApp health refresh: ${errorName(error)}`,
            );
            return false;
        }
    }

    /** Restart the chain when nothing is waiting or running. */
    async ensureScheduled(now: Date = new Date()): Promise<void> {
        try {
            const live = await prisma.job.count({
                where: {
                    type: HEALTH_REFRESH_TYPE,
                    status: { in: ["PENDING", "PROCESSING"] },
                },
            });
            if (live > 0) return;
            await this.schedule(now);
        } catch (error) {
            this.logger.error(
                `Could not check the WhatsApp health refresh chain: ${errorName(error)}`,
            );
        }
    }
}

function errorName(error: unknown): string {
    return error instanceof Error ? error.name : "unknown error";
}

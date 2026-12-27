import { Injectable, Logger } from "@nestjs/common";
import type { Job } from "@saroh/database";
import { prisma } from "@saroh/database";

import { heldOrganizationIds } from "../../organizations/legal-hold";

/** The daily sweep of stored webhook changes past their 7 days (DEC-306). */
export const INBOX_RETENTION_TYPE = "messages.inbox-retention";

export const INBOX_RETENTION_EVERY_MS = 24 * 60 * 60 * 1000;

/** A change is kept 7 days: its job's retries end within a day. */
export const INBOX_KEEP_MS = 7 * 24 * 60 * 60 * 1000;

const CHAIN_LOCK = `job-chain:${INBOX_RETENTION_TYPE}`;

/**
 * `messages.inbox-retention`: deletes `MessagingWebhookInbox` rows older
 * than 7 days — copies of Meta's payloads; what they changed stays in the
 * conversation. A business on legal hold keeps them (DEC-122). It
 * reschedules itself (ADR-007), one waiting run at a time under the
 * advisory lock `job-chain:messages.inbox-retention`; it throws only when
 * the next run can't be enqueued.
 */
@Injectable()
export class InboxRetentionJob {
    private readonly logger = new Logger(InboxRetentionJob.name);

    readonly handle = async (_job: Job): Promise<void> => {
        const now = new Date();
        try {
            const deleted = await this.sweep(now);
            if (deleted > 0) {
                this.logger.log(`messages_inbox_retention deleted=${deleted}`);
            }
        } catch (error) {
            this.logger.error(
                `messages_inbox_retention failed before it finished: ${errorName(error)}`,
            );
        }
        const next = new Date(now.getTime() + INBOX_RETENTION_EVERY_MS);
        if (!(await this.schedule(next))) {
            throw new Error(
                "Could not schedule the next webhook inbox sweep; retrying this one",
            );
        }
    };

    async sweep(now: Date): Promise<number> {
        const held = await heldOrganizationIds(prisma);
        const { count } = await prisma.messagingWebhookInbox.deleteMany({
            where: {
                createdAt: { lt: new Date(now.getTime() - INBOX_KEEP_MS) },
                organizationId: { notIn: held },
            },
        });
        return count;
    }

    /** Leave one run waiting at `runAt`, unless one is. False when none could be. */
    async schedule(runAt: Date): Promise<boolean> {
        try {
            await prisma.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${CHAIN_LOCK}))`;
                const waiting = await tx.job.count({
                    where: { type: INBOX_RETENTION_TYPE, status: "PENDING" },
                });
                if (waiting > 0) return;
                await tx.job.create({
                    data: { type: INBOX_RETENTION_TYPE, payload: {}, runAt },
                });
            });
            return true;
        } catch (error) {
            this.logger.error(
                `Could not schedule the next webhook inbox sweep: ${errorName(error)}`,
            );
            return false;
        }
    }

    /** Restart the chain when nothing is waiting or running. */
    async ensureScheduled(now: Date = new Date()): Promise<void> {
        try {
            const live = await prisma.job.count({
                where: {
                    type: INBOX_RETENTION_TYPE,
                    status: { in: ["PENDING", "PROCESSING"] },
                },
            });
            if (live > 0) return;
            await this.schedule(now);
        } catch (error) {
            this.logger.error(
                `Could not check the webhook inbox sweep chain: ${errorName(error)}`,
            );
        }
    }
}

function errorName(error: unknown): string {
    return error instanceof Error ? error.name : "unknown error";
}

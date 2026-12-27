import { Injectable, Logger } from "@nestjs/common";
import type { Job, Prisma } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import { enqueueTeamAlert } from "../../notifications/team-alerts";
import { templateSlots } from "../automatic/notice-details";
import { conversationFor } from "../automatic/whatsapp-notice";
import { queueSend } from "../send/queue";
import type { AudienceKind } from "./audience";
import { resolveAudience } from "./audience";
import { dailyLimitOf, startedToday } from "./cost";
import type { BlankValue } from "./fill";
import { fillFor } from "./fill";

/**
 * `messages.broadcast` (WA4, U6): one run of a broadcast's fan-out, in the
 * `messages` lane. The first run fixes who gets it (consent read now, at
 * send time) as `BroadcastRecipient` rows, the skipped ones with their
 * reason. Every run then writes up to a batch of QUEUED messages, each
 * with its `messages.send` job, on one transaction per person, paced so
 * sends leave at the number's speed (20 a second for a coexistence
 * number), and never past the number's daily limit of new people (the
 * team told once a day while held) nor while its quality is Low. What is
 * left goes in the next run; the last run marks the broadcast DONE.
 * Once-only: one recipient row per broadcast and contact, one message per
 * row.
 */
export const MESSAGES_BROADCAST_TYPE = "messages.broadcast";

/** People written per run. */
export const BATCH = 200;
/** Sends a second: Meta's floor for a coexistence number, and a calm pace otherwise. */
export const COEXISTENCE_PER_SECOND = 20;
export const CLOUD_PER_SECOND = 60;
/** When the day's limit is reached, look again in an hour (the window rolls). */
const LIMIT_RECHECK_MS = 60 * 60 * 1000;

/** Rolls back one person's transaction when their row was taken meanwhile. */
const TAKEN = new Error("broadcast recipient taken");

interface Payload {
    broadcastId: string;
}

/** Queue a broadcast's next run on the caller's transaction. */
export async function queueBroadcastRun(
    tx: Pick<Prisma.TransactionClient, "job">,
    p: { organizationId: string; broadcastId: string; runAt: Date },
): Promise<void> {
    const payload: Payload = { broadcastId: p.broadcastId };
    await tx.job.create({
        data: {
            organizationId: p.organizationId,
            type: MESSAGES_BROADCAST_TYPE,
            payload: payload as unknown as Prisma.InputJsonObject,
            runAt: p.runAt,
        },
        select: { id: true },
    });
}

@Injectable()
export class BroadcastFanOutHandler {
    private readonly logger = new Logger(BroadcastFanOutHandler.name);

    readonly handle = async (job: Job): Promise<void> => {
        const id = (job.payload as Partial<Payload> | null)?.broadcastId;
        if (typeof id !== "string" || !job.organizationId) {
            this.logger.warn(
                `${MESSAGES_BROADCAST_TYPE} job ${job.id} names no broadcast`,
            );
            return;
        }
        const org = job.organizationId;
        await runInOrgContext(org, () => this.run(org, id, new Date()));
    };

    /** One run; exported through the class for the specs, which pass `now`. */
    async run(org: string, id: string, now: Date): Promise<void> {
        const b = await prisma.broadcast.findFirst({
            where: { id, organizationId: org },
            include: { template: true, channel: true },
        });
        // Cancelled, finished or gone: nothing more.
        if (!b || (b.status !== "SCHEDULED" && b.status !== "SENDING")) return;

        if (b.status === "SCHEDULED") {
            const kind = (b.audience as { kind?: AudienceKind }).kind ?? "ALL";
            const a = await resolveAudience(org, kind, now);
            await prisma.$transaction(async (tx) => {
                await tx.broadcastRecipient.createMany({
                    data: [
                        ...a.people.map((p) => ({
                            organizationId: org,
                            broadcastId: id,
                            contactId: p.contactId,
                        })),
                        ...a.skipped.map((s) => ({
                            organizationId: org,
                            broadcastId: id,
                            contactId: s.contactId,
                            skipReason: s.reason,
                        })),
                    ],
                    skipDuplicates: true,
                });
                await tx.broadcast.updateMany({
                    where: { id, status: "SCHEDULED" },
                    data: { status: "SENDING" },
                });
            });
        }

        const t = b.template;
        const slots = templateSlots(t.components);
        const usable =
            b.channel.status !== "DISCONNECTED" &&
            t.status === "APPROVED" &&
            !(t.pausedUntil && t.pausedUntil > now) &&
            slots;
        if (!usable) {
            // The number went or the template stopped: the rest can't go.
            await prisma.broadcastRecipient.updateMany({
                where: {
                    organizationId: org,
                    broadcastId: id,
                    messageId: null,
                    skipReason: null,
                },
                data: { skipReason: "template_unavailable" },
            });
            await done(org, id);
            this.logger.warn(`broadcast_stopped: org=${org} id=${id}`);
            return;
        }

        const health = (b.channel.health ?? {}) as {
            messagingLimit?: unknown;
            quality?: unknown;
        };
        const perDay = dailyLimitOf(health.messagingLimit);
        // Low quality holds offers until it rises (the quality alert says so).
        const lowQuality = health.quality === "RED";
        const room = lowQuality
            ? 0
            : perDay === null
              ? BATCH
              : Math.min(BATCH, perDay - (await startedToday(org, now)));
        const pending = await prisma.broadcastRecipient.findMany({
            where: {
                organizationId: org,
                broadcastId: id,
                messageId: null,
                skipReason: null,
            },
            include: {
                contact: { select: { phone: true, firstName: true } },
            },
            orderBy: { id: "asc" },
            take: Math.max(0, room),
        });
        const perSecond = b.channel.coexistence
            ? COEXISTENCE_PER_SECOND
            : CLOUD_PER_SECOND;
        const blanks = b.variables as Record<string, BlankValue>;
        let i = 0;
        for (const r of pending) {
            const phone = r.contact.phone ?? "";
            const runAt = new Date(
                now.getTime() + Math.floor((i * 1000) / perSecond),
            );
            const wrote = await prisma
                .$transaction(async (tx) => {
                    const conversationId = await conversationFor(tx, {
                        organizationId: org,
                        channelId: b.channelId,
                        contactId: r.contactId,
                        phone,
                        now,
                    });
                    const m = await tx.conversationMessage.create({
                        data: {
                            organizationId: org,
                            conversationId,
                            direction: "OUT",
                            kind: "TEMPLATE",
                            templateId: t.id,
                            variables: fillFor(
                                slots,
                                blanks,
                                r.contact.firstName,
                            ) as Prisma.InputJsonArray,
                            status: "QUEUED",
                            source: "BROADCAST",
                            createdAt: now,
                        },
                        select: { id: true },
                    });
                    const { count } = await tx.broadcastRecipient.updateMany({
                        where: { id: r.id, messageId: null, skipReason: null },
                        data: { messageId: m.id },
                    });
                    // Taken by another run, or cancelled meanwhile: undo the message.
                    if (count === 0) throw TAKEN;
                    await queueSend(tx, {
                        organizationId: org,
                        conversationMessageId: m.id,
                        runAt,
                    });
                    return true;
                })
                .catch((e: unknown) => {
                    if (e === TAKEN) return false;
                    throw e;
                });
            if (wrote) i++;
        }

        const left = await prisma.broadcastRecipient.count({
            where: {
                organizationId: org,
                broadcastId: id,
                messageId: null,
                skipReason: null,
            },
        });
        if (left === 0) {
            await done(org, id);
            return;
        }
        // More to go: after this batch has left, or when the day's room opens.
        const limitReached = perDay !== null && room <= 0 && !lowQuality;
        const next =
            pending.length === 0
                ? new Date(now.getTime() + LIMIT_RECHECK_MS)
                : new Date(
                      now.getTime() + Math.ceil((i * 1000) / perSecond) + 1000,
                  );
        await prisma.$transaction(async (tx) => {
            await queueBroadcastRun(tx, {
                organizationId: org,
                broadcastId: id,
                runAt: next,
            });
            // Held by the day's limit: the team is told once a day (claimed by key).
            if (limitReached) {
                await enqueueTeamAlert(tx, org, {
                    event: "whatsapp",
                    about: "limit-reached",
                    channelId: b.channelId,
                    value: id,
                    since: now.toISOString().slice(0, 10),
                });
            }
        });
    }
}

async function done(org: string, id: string): Promise<void> {
    await prisma.broadcast.updateMany({
        where: { id, organizationId: org, status: "SENDING" },
        data: { status: "DONE" },
    });
}

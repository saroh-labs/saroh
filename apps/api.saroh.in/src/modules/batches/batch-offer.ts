import { ConflictException, Injectable, Logger } from "@nestjs/common";
import type { Job, Prisma } from "@saroh/database";
import { prisma, runInOrgContext } from "@saroh/database";

import { enqueueTeamAlert } from "../notifications/team-alerts";
import { enqueueCustomerNotice } from "../site-accounts/customer-notify-queue";
import { bookEnrollment } from "./batch-book";
import { batchRules, loadBatchRules, OFFER_HOLD_HOURS } from "./batch-rules";

/*
 * A place in a batch frees up (someone left, a join was turned down, the
 * batch got more places, an offer ran out). What happens is the business's
 * "When a place frees up" (Batch settings, a batch may set its own):
 *
 * - OFFER (Recommended): the first in line is emailed (BATCH_PLACE_OFFER)
 *   and the place is held for them for 12 hours (OFFERED, `offeredUntil`).
 *   They take it from their account. A `batches.offer` job is queued for
 *   when the hold ends: it ends the offer (ENDED) and offers the place to
 *   the next person, who queues the next job. A self-requeuing chain per
 *   batch, no cron (`backend-jobs.md`).
 * - AUTO: the first in line is added straight away and their classes booked.
 *
 * Either way a batch that asks for the business's yes still asks for it: the
 * place waits PENDING and the team is told.
 *
 * Idempotent: everything is counted again under the batch's row lock, so a
 * job run twice, or a run racing a join, never offers one place twice.
 */

export const BATCH_OFFER_TYPE = "batches.offer";

type Tx = Prisma.TransactionClient;

/** What holds a place in a batch now: joined, waiting for a yes, or held. */
export function holdsBatchPlace(now: Date): Prisma.BatchEnrollmentWhereInput {
    return {
        OR: [
            { status: { in: ["ACTIVE", "PENDING"] } },
            { status: "OFFERED", offeredUntil: { gt: now } },
        ],
    };
}

/** An offer's notice key: once per enrollment offered. */
export function batchOfferNoticeKey(enrollmentId: string): string {
    return `batch-offer:${enrollmentId}`;
}

/** Queue a freed place for the next in line, once the caller commits. */
export async function queueFreedPlaceInTx(
    tx: Tx,
    organizationId: string,
    batchId: string,
): Promise<void> {
    await tx.job.create({
        data: { organizationId, type: BATCH_OFFER_TYPE, payload: { batchId } },
        select: { id: true },
    });
}

/**
 * Someone the business removes gives up every batch place, and each one
 * they held is offered to the next in line. Their classes are the caller's.
 */
export async function endPlacesInTx(
    tx: Tx,
    who: { organizationId: string; contactId: string },
    now: Date,
): Promise<void> {
    const where = { ...who, status: { not: "ENDED" } };
    const live = await tx.batchEnrollment.findMany({
        where,
        select: { batchId: true, status: true },
    });
    await tx.batchEnrollment.updateMany({
        where,
        data: { status: "ENDED", endedAt: now, position: null },
    });
    for (const e of live) {
        if (e.status === "WAITING") continue;
        await queueFreedPlaceInTx(tx, who.organizationId, e.batchId);
    }
}

/**
 * Where someone waiting stands: how many wait ahead of them, plus one.
 * `position` only orders the line; it keeps its gaps when people leave.
 */
export async function placeInLine(
    db: Pick<Tx, "batchEnrollment">,
    e: { batchId: string; position: number | null; createdAt: Date },
): Promise<number> {
    const position = e.position ?? 0;
    const ahead = await db.batchEnrollment.count({
        where: {
            batchId: e.batchId,
            status: "WAITING",
            OR: [
                { position: { lt: position } },
                { position, createdAt: { lt: e.createdAt } },
            ],
        },
    });
    return ahead + 1;
}

/** Tell the team someone waits for their yes, on the join's transaction. */
export function askTeamInTx(
    tx: Tx,
    organizationId: string,
    enrollmentId: string,
): Promise<void> {
    return enqueueTeamAlert(tx, organizationId, {
        event: "batch-join",
        enrollmentId,
    });
}

/** The hold's end for an offer made at `now`. */
export function batchOfferUntil(now: Date): Date {
    return new Date(now.getTime() + OFFER_HOLD_HOURS * 60 * 60_000);
}

/**
 * On the caller's transaction (which holds the batch's row lock): end
 * offers that ran out, then fill what is free from the line. Returns the
 * enrollments added straight away (AUTO), whose classes the caller books
 * once the transaction commits.
 */
export async function fillFreedPlacesInTx(
    tx: Tx,
    batchId: string,
    now: Date,
): Promise<string[]> {
    const batch = await tx.classBatch.findUnique({ where: { id: batchId } });
    if (!batch) return [];
    await tx.batchEnrollment.updateMany({
        where: { batchId, status: "OFFERED", offeredUntil: { lte: now } },
        data: { status: "ENDED", endedAt: now, position: null },
    });
    if (batch.status !== "ACTIVE") return [];
    const rules = batchRules(
        await loadBatchRules(tx, batch.organizationId),
        batch,
    );
    const taken = await tx.batchEnrollment.count({
        where: { batchId, ...holdsBatchPlace(now) },
    });
    let free = batch.places - taken;
    if (free <= 0) return [];
    const line = await tx.batchEnrollment.findMany({
        where: { batchId, status: "WAITING" },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true },
    });
    const added: string[] = [];
    const until = batchOfferUntil(now);
    let offered = 0;
    for (const e of line) {
        if (free <= 0) break;
        if (rules.freedPlace === "AUTO") {
            // Still waiting: they may have left, or been removed, since.
            const { count } = await tx.batchEnrollment.updateMany({
                where: { id: e.id, status: "WAITING" },
                data: {
                    status: rules.approval ? "PENDING" : "ACTIVE",
                    position: null,
                },
            });
            if (count === 0) continue;
            free -= 1;
            if (rules.approval) {
                await askTeamInTx(tx, batch.organizationId, e.id);
            } else {
                added.push(e.id);
            }
            continue;
        }
        const { count } = await tx.batchEnrollment.updateMany({
            where: { id: e.id, status: "WAITING" },
            data: { status: "OFFERED", offeredUntil: until },
        });
        if (count === 0) continue;
        free -= 1;
        offered += 1;
        await enqueueCustomerNotice(tx, batch.organizationId, {
            kind: "BATCH_PLACE_OFFER",
            eventKey: batchOfferNoticeKey(e.id),
            batchEnrollmentId: e.id,
        });
    }
    if (offered > 0) {
        // When the hold ends unanswered, the next in line is offered it.
        await tx.job.create({
            data: {
                organizationId: batch.organizationId,
                type: BATCH_OFFER_TYPE,
                payload: { batchId },
                runAt: until,
            },
            select: { id: true },
        });
    }
    return added;
}

/** A place may have freed: fill it, under the batch's lock. */
export async function placeFreed(
    batchId: string,
    now: Date = new Date(),
): Promise<void> {
    const added = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "ClassBatch" WHERE id = ${batchId} FOR UPDATE`;
        return fillFreedPlacesInTx(tx, batchId, now);
    });
    for (const id of added) await bookEnrollment(id, now);
}

/**
 * The member takes the place held for them, or asks for it when the batch
 * needs the business's yes. Safe to press twice: the second finds the place
 * already theirs and books nothing more.
 */
export async function takeHeldPlace(
    who: { organizationId: string; contactId: string },
    batchId: string,
    now: Date = new Date(),
): Promise<{ booked: number; status: "ACTIVE" | "PENDING" }> {
    const taken = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "ClassBatch" WHERE id = ${batchId} FOR UPDATE`;
        const e = await tx.batchEnrollment.findFirst({
            where: {
                batchId,
                organizationId: who.organizationId,
                contactId: who.contactId,
                status: { in: ["OFFERED", "ACTIVE", "PENDING"] },
            },
            select: {
                id: true,
                status: true,
                offeredUntil: true,
                batch: true,
            },
        });
        if (e?.status === "ACTIVE")
            return { id: null, status: "ACTIVE" as const };
        if (e?.status === "PENDING")
            return { id: null, status: "PENDING" as const };
        if (!e?.offeredUntil || e.offeredUntil <= now) {
            throw new ConflictException(
                "The hold on this place has ended, so it went to the next person.",
            );
        }
        const { approval } = batchRules(
            await loadBatchRules(tx, who.organizationId),
            e.batch,
        );
        const status = approval ? ("PENDING" as const) : ("ACTIVE" as const);
        const { count } = await tx.batchEnrollment.updateMany({
            where: { id: e.id, status: "OFFERED" },
            data: { status, position: null, offeredUntil: null },
        });
        if (count === 0) {
            throw new ConflictException("You're no longer in this batch.");
        }
        if (approval) await askTeamInTx(tx, who.organizationId, e.id);
        return { id: e.id, status };
    });
    if (!taken.id || taken.status === "PENDING") {
        return { booked: 0, status: taken.status };
    }
    const run = await bookEnrollment(taken.id, now);
    return { booked: run.booked, status: "ACTIVE" };
}

/** `batches.offer`: a hold ended; offer the place to the next in line. */
@Injectable()
export class BatchOfferHandler {
    private readonly logger = new Logger(BatchOfferHandler.name);

    readonly handle = async (job: Job): Promise<void> => {
        const p = job.payload as { batchId?: unknown } | null;
        if (!job.organizationId || typeof p?.batchId !== "string") {
            this.logger.warn(
                `${BATCH_OFFER_TYPE} job ${job.id} names no batch`,
            );
            return;
        }
        const batchId = p.batchId;
        await runInOrgContext(job.organizationId, () => placeFreed(batchId));
    };
}

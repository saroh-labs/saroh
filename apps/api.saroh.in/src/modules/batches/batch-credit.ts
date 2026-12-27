import type { Prisma } from "@saroh/database";

import type { PublicCredit } from "../bookings/booking-credit";
import { membershipCredit, packCredit } from "../bookings/booking-credit";
import type { CreditChoice } from "../bookings/reservation";
import { classPacksOn } from "../class-packs/class-packs-on";
import {
    CLASS_ACCESS_SELECT,
    membershipPays,
} from "../subscriptions/class-access";
import {
    ALLOWANCE_SELECT,
    classesAllowance,
} from "../subscriptions/classes-allowance";
import type { BatchRules } from "./batch-rules";
import { classesAMonth } from "./batch-rules";

/*
 * What pays for a place in a batch (DEC-315): the membership or pack chosen
 * at joining, and, once that one is gone or ended, whatever the member could
 * join with now. A renewed membership is a new one (DEC-316), so without
 * this a member who renews would stop being booked.
 */

type Db = Prisma.TransactionClient;

interface BatchClass {
    id: string;
    serviceId: string;
    service: { id: string; capacity: number; timezone: string; visits: number };
}

interface Place {
    organizationId: string;
    contactId: string;
    days: number[];
    payWith: string;
    subscriptionId: string | null;
    packPurchaseId: string | null;
}

/** Whether packs book this business's batches, not single classes only. */
export async function packsJoin(
    db: Db,
    organizationId: string,
    rules: Pick<BatchRules, "packs">,
): Promise<boolean> {
    return rules.packs === "NEXT" && (await classPacksOn(db, organizationId));
}

/** What the member could pay this batch with, their membership first. */
export async function batchPays(
    db: Db,
    who: { organizationId: string; contactId: string },
    batch: BatchClass,
    startAt: Date,
    packs: boolean,
): Promise<PublicCredit[]> {
    const membership = await membershipCredit(
        db,
        who,
        batch.serviceId,
        startAt,
        batch.id,
    );
    const pack = packs
        ? await packCredit(db, who, batch.service, startAt)
        : null;
    return [membership, pack].filter((p) => p !== null);
}

/** A membership with fewer classes a month than these days need. */
export function tooFewClasses(credit: PublicCredit, days: number): boolean {
    return (
        credit.kind === "MEMBERSHIP" &&
        credit.allowance !== null &&
        classesAMonth(days) > credit.allowance
    );
}

/** The credit a place was joined with, when it still names one. */
function joinedWith(e: Place): CreditChoice | null {
    if (e.payWith === "PACK" && e.packPurchaseId) {
        return { kind: "PACK", packPurchaseId: e.packPurchaseId };
    }
    if (e.payWith === "MEMBERSHIP" && e.subscriptionId) {
        return { kind: "MEMBERSHIP", subscriptionId: e.subscriptionId };
    }
    return null;
}

/**
 * Gone for good: ended, no longer including this batch, used up or past its
 * last day. A paused membership, or one with its month's classes used, is
 * neither, so a pack is never spent in its place unasked.
 */
async function isGone(
    db: Db,
    who: { organizationId: string },
    credit: CreditChoice,
    batch: BatchClass,
    startAt: Date,
): Promise<boolean> {
    const { organizationId } = who;
    if (credit.kind === "PACK") {
        const pack = await db.packPurchase.findFirst({
            where: { id: credit.packPurchaseId, organizationId },
            select: {
                credits: true,
                expiresAt: true,
                _count: {
                    select: { redemptions: { where: { reversedAt: null } } },
                },
            },
        });
        return (
            !pack ||
            pack.expiresAt <= startAt ||
            pack.credits <= pack._count.redemptions
        );
    }
    const sub = await db.customerSubscription.findFirst({
        where: { id: credit.subscriptionId, organizationId },
        select: {
            id: true,
            status: true,
            ...ALLOWANCE_SELECT,
            plan: { select: { classesPerMonth: true, ...CLASS_ACCESS_SELECT } },
        },
    });
    return (
        !sub ||
        sub.status === "CANCELLED" ||
        !membershipPays(
            sub.plan,
            classesAllowance(sub),
            batch.serviceId,
            batch.id,
        )
    );
}

/**
 * The credit a class of theirs at `startAt` comes out of: the one they
 * joined with, else what they could join with now; null when they have none.
 */
export async function creditFor(
    db: Db,
    e: Place,
    batch: BatchClass,
    startAt: Date,
    rules: BatchRules,
): Promise<CreditChoice | null> {
    const own = joinedWith(e);
    if (own && !(await isGone(db, e, own, batch, startAt))) return own;
    const pays = await batchPays(
        db,
        { organizationId: e.organizationId, contactId: e.contactId },
        batch,
        startAt,
        await packsJoin(db, e.organizationId, rules),
    );
    const next = pays.find((p) => !tooFewClasses(p, e.days.length));
    if (!next) return null;
    return next.kind === "PACK"
        ? { kind: "PACK", packPurchaseId: next.id }
        : { kind: "MEMBERSHIP", subscriptionId: next.id };
}

/** A credit as a place keeps it. */
export function keptCredit(credit: CreditChoice) {
    return {
        payWith: credit.kind,
        subscriptionId:
            credit.kind === "MEMBERSHIP" ? credit.subscriptionId : null,
        packPurchaseId: credit.kind === "PACK" ? credit.packPurchaseId : null,
    };
}

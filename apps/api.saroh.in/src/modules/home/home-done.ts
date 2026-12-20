import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { prisma } from "@saroh/database";
import { DateTime } from "luxon";

import type { OrganizationContext } from "../../common/types/organization-context";
import type { OrgAction } from "../organizations/organization-policy";
import { allows } from "../organizations/organization-policy";
import type { HomeRankedNeed } from "./home-cards-model";
import { HOME_DAILY_CAP, homeWorker, tooManyToday } from "./home-snooze";

/*
 * Done today (DEC-307): "N of M done today", and the list under it. Each
 * Home action calls its record's own endpoint; once that succeeds the app
 * records it here, which re-checks that the person may do that action at
 * all. A person sees only their own: what someone else did may be past
 * their access. Undone (Undo until midnight), the app takes it off again.
 */

type Db = typeof prisma;

/** Each action Home records, and the write it needs (the action's own). */
export const DONE_ACTIONS = {
    MARK_SENT: ["order:stage"],
    RETRY: ["subscription:write"],
    SEND_REMINDER: ["invoice:write"],
    REPLY: ["message:write"],
    REVIEW_REPLY: ["product-review:write"],
    REFUND: ["order:refund"],
    SEND_PAY_LINK: ["invoice:write"],
    TURN_DOWN: ["booking:write"],
    CONFIRM: ["booking:write"],
    OUTCOME: ["booking:write"],
    MOVE: ["booking:write"],
    REORDER: ["inventory:write", "store:write"],
    SEND_PRICES: ["message:write"],
} as const satisfies Record<string, readonly OrgAction[]>;

export type DoneAction = keyof typeof DONE_ACTIONS;
export const DONE_ACTION_KEYS = Object.keys(DONE_ACTIONS) as DoneAction[];

/** How many of today's it lists at most. */
export const DONE_LIST_LIMIT = 100;

export interface HomeDoneItem {
    id: string;
    action: string;
    needId: string;
    recordId: string;
    /** What the row said once done: "Reminder sent to Farah". */
    label: string;
    doneAt: string;
}

/**
 * "N of M done today": N done, M done and the rows still due today, and
 * the list. Advice, and rows for this week or later, are not today's.
 */
export interface HomeDoneToday {
    count: number;
    total: number;
    items: HomeDoneItem[];
}

/** The urgent rows due today, each counting what it stands for. */
export function stillDueToday(
    rows: readonly Pick<HomeRankedNeed, "notUrgent" | "when" | "things">[],
): number {
    return rows
        .filter((r) => !r.notUrgent && r.when === "today")
        .reduce((n, r) => n + r.things, 0);
}

const DONE_SELECT = {
    id: true,
    action: true,
    needId: true,
    recordId: true,
    label: true,
    doneAt: true,
} as const;

/** The business's date of `now`, as stored on each row. */
export function businessDay(now: Date, zone: string): string {
    return DateTime.fromJSDate(now, { zone }).toISODate() ?? "";
}

function itemOf(row: {
    id: string;
    action: string;
    needId: string;
    recordId: string;
    label: string;
    doneAt: Date;
}): HomeDoneItem {
    return { ...row, doneAt: row.doneAt.toISOString() };
}

/** Record a finished action; pressed twice the same day, the same row. */
export async function recordDone(
    ctx: OrganizationContext,
    input: {
        action: DoneAction;
        needId: string;
        recordId: string;
        label: string;
    },
    clock: { now: Date; zone: string },
): Promise<HomeDoneItem> {
    const userId = homeWorker(ctx);
    const needs: readonly OrgAction[] = DONE_ACTIONS[input.action];
    if (!needs.some((a) => allows(ctx, a))) {
        throw new ForbiddenException("Your role can't do this.");
    }
    const day = businessDay(clock.now, clock.zone);
    const key = {
        organizationId: ctx.organizationId,
        userId,
        needId: input.needId,
        action: input.action,
        day,
    };
    const where = { organizationId_userId_needId_action_day: key };
    const today = await prisma.homeDone.count({
        where: { organizationId: ctx.organizationId, userId, day },
    });
    if (
        today >= HOME_DAILY_CAP &&
        !(await prisma.homeDone.findUnique({ where, select: { id: true } }))
    ) {
        throw tooManyToday();
    }
    const row = await prisma.homeDone.upsert({
        where,
        create: { ...key, recordId: input.recordId, label: input.label },
        update: {},
        select: DONE_SELECT,
    });
    return itemOf(row);
}

/** Take one of your own off again (it was undone). Another's is a 404. */
export async function removeDone(
    ctx: OrganizationContext,
    id: string,
): Promise<void> {
    const userId = homeWorker(ctx);
    const { count } = await prisma.homeDone.deleteMany({
        where: { id, organizationId: ctx.organizationId, userId },
    });
    if (count === 0) throw new NotFoundException("Not found");
}

/** This person's done today, newest first. */
export async function readDoneToday(
    db: Db,
    organizationId: string,
    userId: string,
    clock: { now: Date; zone: string },
): Promise<HomeDoneItem[]> {
    const rows = await db.homeDone.findMany({
        where: {
            organizationId,
            userId,
            day: businessDay(clock.now, clock.zone),
        },
        orderBy: [{ doneAt: "desc" }, { id: "desc" }],
        take: DONE_LIST_LIMIT,
        select: DONE_SELECT,
    });
    return rows.map(itemOf);
}

"use client";

import { Button } from "@saroh/ui/button";
import type { ReactNode } from "react";

import { count } from "@/lib/format/plural";
import { REMIND_ALL_KEY } from "@/lib/home/remind-all";
import type {
    HomeGoingOwed,
    HomeMoneyWeek,
    HomeNeedGroup,
} from "@/lib/home/service";

import { remindAllOf } from "@/components/home/needs-you/need-groups";
import type { InlineActions } from "@/components/home/needs-you/use-inline-actions";

import { MoneyWeekCard, OwedCard, PaidCard } from "./money-cards";

/**
 * Home's money row at a desk (DEC-306, board Home desk): Money in this
 * week, and beside it Owed to you over How you were paid. Each card only
 * with what the API sent: no `money` (no `payment:read`, or a staff or
 * Reviewer view) draws no money card; `null` draws its couldn't-load.
 */
export function MoneyRow({
    money,
    owed,
    remindAll = null,
    footnote = null,
    only,
}: {
    money: HomeMoneyWeek | null | undefined;
    owed: HomeGoingOwed | null;
    remindAll?: ReactNode;
    footnote?: string | null;
    /** Draw one column only, so each stacks in the desk's own columns and a
     *  short Money card leaves no gap above Needs you. */
    only?: "main" | "side";
}) {
    const paid = !!money && money.currencies.length > 0;
    const side = owed !== null || paid;
    if (money === undefined && !owed) return null;
    const sideCards = side ? (
        <div className="grid min-w-0 content-start gap-[22px]">
            {owed ? (
                <OwedCard
                    owed={owed}
                    remindAll={remindAll}
                    footnote={footnote}
                />
            ) : null}
            {paid ? <PaidCard money={money} /> : null}
        </div>
    ) : null;
    if (only === "main")
        return money !== undefined ? <MoneyWeekCard money={money} /> : null;
    if (only === "side") return sideCards;
    return (
        <div
            data-home-row="money"
            className={
                money !== undefined && side
                    ? "grid items-start gap-[22px] min-[1100px]:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]"
                    : "grid items-start gap-[22px] min-[1100px]:grid-cols-2"
            }
        >
            {money !== undefined ? <MoneyWeekCard money={money} /> : null}
            {side ? (
                <div className="grid min-w-0 content-start gap-[22px]">
                    {owed ? (
                        <OwedCard
                            owed={owed}
                            remindAll={remindAll}
                            footnote={footnote}
                        />
                    ) : null}
                    {paid ? <PaidCard money={money} /> : null}
                </div>
            ) : null}
        </div>
    );
}

/**
 * The bills group's Remind all, wherever it is drawn: the button while
 * nothing is under way, then what it is doing, with Undo while held.
 * Nothing for someone the API sent no bills to remind (`invoice:write`).
 */
export function OwedRemindAll({
    group,
    actions,
}: {
    group: HomeNeedGroup;
    actions: InlineActions;
}) {
    const row =
        REMIND_ALL_KEY in actions.done ? actions.done[REMIND_ALL_KEY] : null;
    const remind = row?.remind;
    if (!row || !remind) return remindAllOf(group, actions);
    return (
        <span
            data-remind-all-state={remind.phase}
            className="inline-flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
        >
            {remind.phase === "held"
                ? `Reminders going to ${count(remind.people, "person", "people")}`
                : `${count(remind.sent ?? 0, "reminder")} sent today`}
            {row.undo ? (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={row.undo}
                    className="coarse:min-h-11"
                >
                    Undo
                </Button>
            ) : null}
        </span>
    );
}

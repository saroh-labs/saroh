"use client";

import { Button } from "@saroh/ui/button";
import { ChipGroup } from "@saroh/ui/choice-group";
import { EmptyState } from "@saroh/ui/data-state";
import { TextLink } from "@saroh/ui/text-link";
import { AlarmClock, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { useId, useState } from "react";

import { useArrivals } from "@/components/shared/live-refresh/use-arrivals";
import { count } from "@/lib/format/plural";
import { totalWithCheques } from "@/lib/home/cheques";
import { groupsCountLabel, onItsWayLabel } from "@/lib/home/group-words";
import { openTotal } from "@/lib/home/inline-actions";
import { formatList, IN_PROGRESS_HREF } from "@/lib/home/needs";
import {
    foldLabel,
    foldSections,
    KIND_ROW,
    kindChips,
    rankedCounts,
    rankedSections,
    SHOWN_ROWS,
    telHref,
} from "@/lib/home/ranked";
import type {
    HomeChequesWaiting,
    HomeDoneToday,
    HomeNeedGroup,
    HomeNeedKind,
    HomeRankedNeed,
    HomeUnavailable,
} from "@/lib/home/service";

import { DeskChequesLine } from "./cheques-line";
import { DoneToday } from "./done-today";
import { GroupRow } from "./need-group-body";
import { GroupActions } from "./need-groups";
import type { InlineActions } from "./use-inline-actions";

/**
 * Needs you as one ranked list (DEC-310, boards Home desk and Home phone):
 * the API's order (late money first, then people waiting on you), split
 * into Today, This week and Later, with the advice folded under "Show N
 * more · not urgent". At a desk, a chip per kind narrows it; a chosen
 * kind brings back its group's own buttons (Open orders, Remind all, See
 * bills). Each row is Needs you's own row (`GroupRow`) with the screen's
 * inline actions, so every action, hold and Undo works as in the groups;
 * Call is offered only where the API sent a phone (`contact:read`).
 *
 * The grouped view (`need-groups.tsx`) stays for an API that sends no
 * ranked list.
 */
export function RankedNeeds({
    rows: all,
    groups,
    actions,
    doneToday,
    unavailable,
    next,
    fresh = false,
    inProgress = 0,
    cheques = null,
    remindAll,
    layout = "desk",
    after = null,
}: {
    rows: readonly HomeRankedNeed[];
    /** "N of M done today" (DEC-307); absent from an older API or a Reviewer. */
    doneToday?: HomeDoneToday;
    /** The groups, for a chosen kind's own buttons. */
    groups: readonly HomeNeedGroup[] | null;
    actions: InlineActions;
    unavailable: readonly HomeUnavailable[];
    /** After "Nothing needs you.": the next booking, or the quiet. */
    next: string;
    fresh?: boolean;
    /** Open orders due later: "and 1 order on its way". */
    inProgress?: number;
    /** Cheques not in the bank (U18); null while none waits. */
    cheques?: HomeChequesWaiting | null;
    /** The bills group's Remind all, when it isn't on Owed to you. */
    remindAll?: (group: HomeNeedGroup) => ReactNode;
    layout?: "desk" | "phone";
    /** Under the list: setup's one line. */
    after?: ReactNode;
}) {
    const headingId = useId();
    // Snoozed here (DEC-307): gone from this person's Home till tomorrow.
    const rows = all.filter((r) => !actions.snoozed.has(r.id));
    const [kind, setKind] = useState<HomeNeedKind | "ALL">("ALL");
    const [unfolded, setUnfolded] = useState(false);
    const arrivals = useArrivals(rows.map((r) => r.id));
    const chips = kindChips(rows);
    // A kind whose rows were all done keeps "All" honest.
    const chosen = chips.some((c) => c.kind === kind) ? kind : "ALL";
    const { sections, notUrgent } = rankedSections(rows, chosen);
    const partial = unavailable.length > 0;
    const doneHere = rows
        .filter((r) => !r.notUrgent && r.id in actions.done)
        .reduce((n, r) => n + r.things, 0);
    const said = groupsCountLabel(
        openTotal(
            totalWithCheques(rankedCounts(rows).total, cheques),
            doneHere,
        ),
        partial,
    );
    const onItsWay = onItsWayLabel(inProgress);
    const desk = layout === "desk";
    // With one kind there are no chips to choose it by: at a desk its own
    // buttons (Open orders, Remind all, See bills) show as if chosen.
    const only = desk && chips.length === 2 ? chips[1].kind : null;
    const actionsKind = chosen === "ALL" ? only : chosen;
    const group =
        actionsKind === null || actionsKind === "ALL"
            ? null
            : (groups?.find((g) => g.kind === actionsKind) ?? null);
    const showsCheques =
        chosen === "ALL" || chosen === "BILLS" || chosen === "PAYMENTS";
    // The cheques line and setup's line are rows too: twelve in all before
    // the fold.
    const folded = foldSections(
        sections,
        SHOWN_ROWS - (cheques && showsCheques ? 1 : 0) - (after ? 1 : 0),
    );
    const shownSections = unfolded ? sections : folded.shown;
    const hidden = unfolded ? 0 : folded.hidden;
    const any = rows.length > 0 || cheques !== null;

    const drawRow = (need: HomeRankedNeed) => (
        <GroupRow
            key={need.id}
            need={need}
            actions={actions}
            done={actions.done[need.id] ?? null}
            arrived={arrivals.isNew(need.id)}
            onTouch={() => arrivals.touch(need.id)}
            lead={
                <span
                    data-ph-unmask=""
                    className="label w-[68px] flex-none max-sm:basis-full"
                >
                    {KIND_ROW[need.kind]}
                </span>
            }
            extra={
                <>
                    {need.phone ? (
                        <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="coarse:min-h-11"
                        >
                            <a href={telHref(need.phone)} data-call="">
                                <Phone aria-hidden className="size-3.5" />
                                Call
                            </a>
                        </Button>
                    ) : null}
                    {need.snoozable ? (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            data-snooze=""
                            aria-label="Snooze till tomorrow"
                            title="Snooze till tomorrow"
                            disabled={actions.busy === need.id}
                            onClick={() => actions.snooze(need)}
                            className="coarse:min-h-11"
                        >
                            <AlarmClock aria-hidden className="size-3.5" />
                            Snooze
                        </Button>
                    ) : null}
                </>
            }
        />
    );

    return (
        <section
            aria-labelledby={headingId}
            data-ranked-needs={layout}
            className="grid min-w-0 gap-2.5"
        >
            <div className="grid gap-1">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <h2
                        id={headingId}
                        data-ph-unmask=""
                        className={
                            desk
                                ? "font-display text-[19px] font-semibold leading-[1.25] tracking-[-0.02em]"
                                : "font-display text-[17px] font-semibold tracking-[-0.02em]"
                        }
                    >
                        Needs you
                    </h2>
                    {said ? (
                        <span className="text-[12.5px] text-muted-foreground">
                            {said}
                        </span>
                    ) : null}
                    {onItsWay ? (
                        <TextLink
                            href={IN_PROGRESS_HREF}
                            tone="muted"
                            className="text-[12.5px] coarse:min-h-11"
                        >
                            {any
                                ? onItsWay
                                : `${count(inProgress, "order")} in progress`}
                        </TextLink>
                    ) : null}
                </div>
                {any ? (
                    <p
                        data-ph-unmask=""
                        className="text-[12.5px] text-muted-foreground"
                    >
                        Most urgent first: money that&apos;s late, then people
                        waiting on you
                    </p>
                ) : null}
            </div>

            {doneToday ? (
                <DoneToday server={doneToday} local={actions.doneItems} />
            ) : null}

            {desk && chips.length > 2 ? (
                <ChipGroup
                    label="Show"
                    choices={chips.map((c) => ({
                        value: c.kind,
                        label: (
                            <>
                                {c.label}
                                <span className="tabular-nums opacity-70">
                                    {c.count}
                                </span>
                            </>
                        ),
                        data: { "data-kind": c.kind },
                    }))}
                    value={chosen}
                    onChange={setKind}
                />
            ) : null}

            {group && (group.kind === "ORDERS" || group.kind === "BILLS") ? (
                <div
                    data-kind-actions={group.kind}
                    className="flex flex-wrap items-center gap-2"
                >
                    <GroupActions
                        group={group}
                        open
                        one={null}
                        onStart={() => undefined}
                        remindAll={remindAll}
                    />
                </div>
            ) : null}

            {!any && !partial ? (
                <EmptyState
                    size="inline"
                    className="rounded-xl border border-border bg-card px-4 py-3.5"
                    title={
                        fresh ? "Nothing needs you yet." : "Nothing needs you."
                    }
                    description={
                        fresh
                            ? "New orders, bookings and enquiries show here."
                            : next
                    }
                />
            ) : null}

            {!any && partial ? (
                <p className="rounded-xl border border-border bg-card px-4 py-3.5 text-sm text-neutral-700 dark:text-muted-foreground">
                    <strong
                        data-ph-unmask=""
                        className="font-semibold text-foreground"
                    >
                        Nothing else we could check needs you.
                    </strong>{" "}
                    {formatList(unavailable.map((u) => u.label))} couldn&apos;t
                    be checked, so there may be more.
                </p>
            ) : null}

            {any ? (
                <div className="grid overflow-hidden rounded-xl border border-border bg-card">
                    {shownSections.map((s) => (
                        <div
                            key={s.when}
                            data-when={s.when}
                            className="px-3.5 pt-2.5 first:pt-3"
                        >
                            <h3 data-ph-unmask="" className="label">
                                {s.title} · {s.things}
                            </h3>
                            <ul>{s.rows.map(drawRow)}</ul>
                        </div>
                    ))}
                    {notUrgent.length > 0 && unfolded ? (
                        <div data-when="notUrgent" className="px-3.5 pt-2.5">
                            <h3 data-ph-unmask="" className="label">
                                Not urgent · {notUrgent.length}
                            </h3>
                            <ul>{notUrgent.map(drawRow)}</ul>
                        </div>
                    ) : null}
                    {cheques && showsCheques ? (
                        <ul>
                            <DeskChequesLine cheques={cheques} />
                        </ul>
                    ) : null}
                    {(notUrgent.length > 0 || hidden > 0) && !unfolded ? (
                        <Button
                            type="button"
                            variant="ghost"
                            data-fold=""
                            onClick={() => setUnfolded(true)}
                            className="min-h-11 w-full rounded-none border-t border-border text-[13px] font-semibold text-neutral-700 dark:text-muted-foreground"
                        >
                            {foldLabel(notUrgent.length, hidden)}
                        </Button>
                    ) : null}
                    {sections.length === 0 &&
                    !(cheques && showsCheques) &&
                    notUrgent.length === 0 ? (
                        <div data-ph-unmask="" className="px-4 py-3.5">
                            <EmptyState
                                size="inline"
                                title="Nothing of this kind needs you"
                            />
                        </div>
                    ) : null}
                </div>
            ) : null}
            {after}
        </section>
    );
}

"use client";

import { Button } from "@saroh/ui/button";
import { ChipGroup } from "@saroh/ui/choice-group";
import { FailedState } from "@saroh/ui/data-state";
import { EmptyState } from "@saroh/ui/empty-state";
import { IconButton } from "@saroh/ui/icon-button";
import { IntentLink as Link } from "@saroh/ui/intent-link";
import { PageHeader } from "@saroh/ui/page-header";
import { showError, showUndo } from "@saroh/ui/toast";
import { AlertTriangle, Check, QrCode, RotateCcw, Search } from "lucide-react";
import { useState } from "react";

import { BookingsModeSwitch } from "@/components/bookings/all-bookings/bookings-view-switch";
import { PageLoading } from "@/components/shared/page/page-loading";
import { failed } from "@/lib/api/run-action";
import type { TodayFilter } from "@/lib/check-in/today-words";
import {
    classMeta,
    clockIn,
    dayIn,
    initials,
    keep,
    rowSub,
} from "@/lib/check-in/today-words";
import type { TodayClass, TodayRow } from "@/lib/check-in/types";
import {
    useCheckInToday,
    useMarkPresent,
    useUndoVisit,
} from "@/lib/check-in/use-check-in";

import { CheckSomeoneIn } from "./check-someone-in";

type Outcome = "ATTENDED" | "NO_SHOW" | null;

function errorOf(result: unknown): string {
    return result &&
        typeof result === "object" &&
        "error" in result &&
        typeof result.error === "string"
        ? result.error
        : "Didn't save. Try again.";
}

/**
 * Bookings › Today (FD-VG2-3-Today-Flow, DEC-313): who is in, class by
 * class, and the gym visits; Came / Didn't come with Undo; check someone in
 * by hand; and the notice when an ended membership checks in. Read again
 * every 30 seconds, so new scans arrive on their own.
 */
export function TodayScreen() {
    const query = useCheckInToday();
    const mark = useMarkPresent();
    const undoVisit = useUndoVisit();
    const [filter, setFilter] = useState<TodayFilter>("all");
    const [later, setLater] = useState<string[]>([]);
    const [searching, setSearching] = useState(false);

    const header = (
        <PageHeader
            title="Bookings"
            meta={<BookingsModeSwitch current="today" />}
            actions={
                <IconButton
                    label="Check-in poster"
                    icon={<QrCode />}
                    href="/bookings/check-in/members"
                />
            }
        />
    );
    if (query.isError) {
        return (
            <div className="space-y-4">
                {header}
                <FailedState
                    title="Today didn’t load. Check the connection."
                    onRetry={() => void query.refetch()}
                />
            </div>
        );
    }
    const today = query.data;
    if (!today) {
        return (
            <div className="space-y-4">
                {header}
                <PageLoading
                    bare
                    width="full"
                    shape="rows"
                    rows={6}
                    label="Loading today"
                />
            </div>
        );
    }
    const zone = today.timezone;
    const now = new Date(today.now);
    const canMark = today.can?.mark ?? false;
    const all = [...today.classes.flatMap((c) => c.rows), ...today.visits];
    const inN = all.filter((r) => r.state === "in").length;
    const notN = all.filter((r) => r.state === "none").length;

    async function setOutcome(row: TodayRow, outcome: Outcome, said: string) {
        if (!row.bookingId) return;
        const before: Outcome =
            row.state === "in"
                ? "ATTENDED"
                : row.state === "no"
                  ? "NO_SHOW"
                  : null;
        const result = await mark.mutateAsync({
            bookingId: row.bookingId,
            outcome,
        });
        if (result === undefined) return;
        if (failed(result)) {
            showError(
                `Didn’t save ${row.name.split(" ")[0]}’s mark. Try again.`,
                errorOf(result),
            );
            return;
        }
        showUndo(said, async () => {
            const back = await mark.mutateAsync({
                bookingId: row.bookingId ?? "",
                outcome: before,
            });
            return back !== undefined && !failed(back);
        });
    }

    async function markAll(c: TodayClass) {
        const rows = c.rows.filter((r) => r.state === "none" && r.bookingId);
        const done: TodayRow[] = [];
        for (const r of rows) {
            const result = await mark.mutateAsync({
                bookingId: r.bookingId ?? "",
                outcome: "ATTENDED",
            });
            if (result === undefined || failed(result)) {
                showError(
                    `Didn’t save ${r.name.split(" ")[0]}’s mark. Try again.`,
                    errorOf(result),
                );
                break;
            }
            done.push(r);
        }
        if (done.length === 0) return;
        showUndo(`${done.length} marked arrived in ${c.name}`, async () => {
            for (const r of done) {
                const back = await mark.mutateAsync({
                    bookingId: r.bookingId ?? "",
                    outcome: null,
                });
                if (back === undefined || failed(back)) return false;
            }
            return true;
        });
    }

    async function removeWalkIn(row: TodayRow) {
        if (!row.visitId) return;
        const result = await undoVisit.mutateAsync({ visitId: row.visitId });
        if (result === undefined) return;
        if (failed(result))
            showError("Didn’t save. Try again.", errorOf(result));
    }

    const notice = today.notices.find((n) => !later.includes(n.contactId));
    const empty = today.classes.length === 0 && today.visits.length === 0;

    return (
        <div className="min-w-0 space-y-4">
            {header}
            <p className="text-sm text-muted-foreground">
                <span className="text-xl font-semibold text-foreground">
                    {inN} in
                </span>
                {" · "}
                {notN} still to come · {dayIn(today.now, zone)},{" "}
                {clockIn(today.now, zone)}
            </p>
            {notice ? (
                <div
                    role="status"
                    className="space-y-3 rounded-xl border border-warning bg-warning-subtle p-4 text-warning-subtle-foreground"
                >
                    <p className="flex gap-2 font-medium">
                        <AlertTriangle
                            aria-hidden
                            className="mt-0.5 size-4 shrink-0"
                        />
                        <span>
                            {notice.name} checked in at{" "}
                            {clockIn(notice.at, zone)}.{" "}
                            {notice.plan
                                ? `Their ${notice.plan} `
                                : "Their membership "}
                            ended
                            {notice.endedOn
                                ? ` on ${dayIn(notice.endedOn, zone)}`
                                : ""}
                            . Ask them to renew or pay at the desk.
                        </span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <Button size="sm" asChild>
                            <Link href={`/contacts/${notice.contactId}`}>
                                {today.can?.takePayment
                                    ? "Take payment"
                                    : "Open their page"}
                            </Link>
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                                setLater([...later, notice.contactId])
                            }
                        >
                            Later
                        </Button>
                    </div>
                </div>
            ) : null}
            {today.can?.byHand ? (
                <button
                    type="button"
                    onClick={() => setSearching(true)}
                    className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <Search aria-hidden className="size-4" />
                    Check someone in: name or phone
                </button>
            ) : null}
            {empty ? (
                <EmptyState
                    title="Nothing booked today"
                    description="Check-ins will show here as members scan."
                    action={
                        <Button variant="outline" asChild>
                            <Link href="/bookings/check-in/members">
                                Check-in poster
                            </Link>
                        </Button>
                    }
                />
            ) : (
                <>
                    <ChipGroup
                        label="Show"
                        value={filter}
                        onChange={setFilter}
                        choices={[
                            { value: "all", label: `All ${all.length}` },
                            {
                                value: "notin",
                                label: `Not in ${all.length - inN}`,
                            },
                            { value: "in", label: `In ${inN}` },
                        ]}
                    />
                    {today.classes.map((c) => (
                        <ClassCard
                            key={c.key}
                            title={`${c.name} · ${clockIn(c.startAt, zone)} to ${clockIn(c.endAt, zone)}`}
                            meta={classMeta(c, now, zone)}
                            count={`${c.rows.filter((r) => r.state === "in").length} of ${c.rows.length} in`}
                            onMarkAll={
                                canMark &&
                                c.rows.some((r) => r.state === "none")
                                    ? () => void markAll(c)
                                    : undefined
                            }
                        >
                            <Rows
                                rows={c.rows.filter((r) => keep(r, filter))}
                                empty={
                                    filter === "in"
                                        ? "Nobody in yet."
                                        : "Everyone booked is in."
                                }
                                render={(r) => (
                                    <PersonRow
                                        key={r.bookingId}
                                        row={r}
                                        sub={rowSub(r, zone)}
                                        actions={
                                            canMark ? (
                                                r.state === "none" ? (
                                                    <>
                                                        {now >=
                                                        new Date(c.startAt) ? (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                aria-label={`${r.name} didn't come`}
                                                                onClick={() =>
                                                                    void setOutcome(
                                                                        r,
                                                                        "NO_SHOW",
                                                                        `${r.name.split(" ")[0]} marked as didn’t come`,
                                                                    )
                                                                }
                                                            >
                                                                Didn’t come
                                                            </Button>
                                                        ) : null}
                                                        <Button
                                                            size="sm"
                                                            aria-label={`${r.name} came`}
                                                            onClick={() =>
                                                                void setOutcome(
                                                                    r,
                                                                    "ATTENDED",
                                                                    `${r.name.split(" ")[0]} marked arrived`,
                                                                )
                                                            }
                                                        >
                                                            Came
                                                        </Button>
                                                    </>
                                                ) : (
                                                    <UndoMark
                                                        row={r}
                                                        onUndo={() =>
                                                            void setOutcome(
                                                                r,
                                                                null,
                                                                `${r.name.split(" ")[0]} set back to not in`,
                                                            )
                                                        }
                                                    />
                                                )
                                            ) : (
                                                <StatePill row={r} />
                                            )
                                        }
                                    />
                                )}
                            />
                        </ClassCard>
                    ))}
                    {today.visits.length > 0 ? (
                        <ClassCard
                            title="Gym visits and walk-ins"
                            meta="No booking needed · uses no class credit"
                        >
                            <Rows
                                rows={today.visits.filter((r) =>
                                    keep(r, filter),
                                )}
                                empty="Nobody in yet."
                                render={(r) => (
                                    <PersonRow
                                        key={r.visitId}
                                        row={r}
                                        sub={rowSub(r, zone, true)}
                                        actions={
                                            canMark ? (
                                                <UndoMark
                                                    row={r}
                                                    onUndo={() =>
                                                        void removeWalkIn(r)
                                                    }
                                                />
                                            ) : (
                                                <StatePill row={r} />
                                            )
                                        }
                                    />
                                )}
                            />
                        </ClassCard>
                    ) : null}
                </>
            )}
            <CheckSomeoneIn
                open={searching}
                onClose={() => setSearching(false)}
                zone={zone}
            />
        </div>
    );
}

function ClassCard({
    title,
    meta,
    count,
    onMarkAll,
    children,
}: {
    title: string;
    meta: string;
    count?: string;
    onMarkAll?: () => void;
    children: React.ReactNode;
}) {
    return (
        <section className="space-y-3 rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h2 className="font-semibold">{title}</h2>
                    <p className="text-sm text-muted-foreground">{meta}</p>
                </div>
                {count ? (
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold tabular-nums">
                        {count}
                    </span>
                ) : null}
            </div>
            {onMarkAll ? (
                <Button variant="outline" size="sm" onClick={onMarkAll}>
                    <Check aria-hidden />
                    Mark everyone arrived
                </Button>
            ) : null}
            {children}
        </section>
    );
}

function Rows({
    rows,
    empty,
    render,
}: {
    rows: TodayRow[];
    empty: string;
    render: (r: TodayRow) => React.ReactNode;
}) {
    if (rows.length === 0) {
        return <p className="text-sm text-muted-foreground">{empty}</p>;
    }
    return <ul className="divide-y divide-border">{rows.map(render)}</ul>;
}

function PersonRow({
    row,
    sub,
    actions,
}: {
    row: TodayRow;
    sub: string;
    actions: React.ReactNode;
}) {
    return (
        <li className="flex min-h-14 flex-wrap items-center gap-3 py-2 transition-colors hover:bg-muted/40">
            <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold"
            >
                {initials(row.name)}
            </span>
            <span className="min-w-0 flex-1">
                {row.contactId ? (
                    <Link
                        href={`/contacts/${row.contactId}`}
                        className="block font-medium hover:underline"
                    >
                        {row.name}
                    </Link>
                ) : (
                    <span className="block font-medium">{row.name}</span>
                )}
                <span className="block text-sm text-muted-foreground">
                    {sub}
                </span>
                {row.flagged ||
                (row.state === "none" && row.standing?.kind === "ENDED") ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-destructive-subtle px-2 py-0.5 text-xs font-semibold text-destructive-subtle-foreground">
                        <AlertTriangle aria-hidden className="size-3" />
                        Membership ended
                    </span>
                ) : null}
            </span>
            <span className="flex shrink-0 items-center gap-2">{actions}</span>
        </li>
    );
}

function StatePill({ row }: { row: TodayRow }) {
    if (row.state === "none") return null;
    return (
        <span
            className={
                row.state === "in"
                    ? "inline-flex items-center gap-1 rounded-full bg-success-subtle px-2.5 py-1 text-xs font-semibold text-success-subtle-foreground"
                    : "rounded-full bg-muted px-2.5 py-1 text-xs font-semibold"
            }
        >
            {row.state === "in" ? (
                <Check aria-hidden className="size-3" />
            ) : null}
            {row.state === "in" ? "In" : "Didn’t come"}
        </span>
    );
}

function UndoMark({ row, onUndo }: { row: TodayRow; onUndo: () => void }) {
    return (
        <>
            <StatePill row={row} />
            <IconButton
                label={`Undo for ${row.name}`}
                icon={<RotateCcw />}
                variant="ghost"
                onClick={onUndo}
            />
        </>
    );
}

"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { IntentLink as Link } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Notice } from "@saroh/ui/notice";
import { useState } from "react";

import type { BatchesView, BatchRow } from "@/lib/batches/types";
import { useBatches } from "@/lib/batches/use-batches";
import { daysText, fillText, timeText } from "@/lib/batches/words";

import { PageLoading } from "@/components/shared/page/page-loading";
import { ReadOnlyNote } from "@/components/shared/read-only/read-only-note";

import { BatchSheet } from "./batch-sheet";
import { BatchesFrame } from "./batches-frame";
import type { MakeDraft } from "./make-batch-sheet";
import { MakeBatchSheet } from "./make-batch-sheet";

const DESCRIPTION =
    "Classes at the same time on set days. Members join once and keep their place.";

/**
 * Bookings › Batches (FD-VG6-3B, DEC-315): one row per batch with its
 * days, time, coach and how full it is; a class that repeats at one time
 * is offered as a batch; Make a batch and a batch's sheet. Owner and Admin
 * make and change; Staff see batches and who joined.
 */
export function BatchesScreen() {
    const query = useBatches();
    const [make, setMake] = useState<MakeDraft | null>(null);
    const [edit, setEdit] = useState<BatchRow | null>(null);
    const [open, setOpen] = useState<string | null>(null);
    const data = query.data;

    const frame = (body: React.ReactNode, canEdit = false) => (
        <BatchesFrame
            tab="batches"
            description={DESCRIPTION}
            actions={
                canEdit && data && data.classes.length > 0 ? (
                    <Button type="button" onClick={() => setMake(blank(data))}>
                        New batch
                    </Button>
                ) : null
            }
        >
            {body}
        </BatchesFrame>
    );
    if (query.isError) {
        return frame(
            <FailedState
                title={couldntLoad("batches")}
                onRetry={() => void query.refetch()}
            />,
        );
    }
    if (!data) {
        return frame(
            <PageLoading
                bare
                width="full"
                shape="rows"
                rows={4}
                label="Loading batches"
            />,
        );
    }
    const { canEdit } = data;

    if (data.classes.length === 0 && data.batches.length === 0) {
        return frame(
            <EmptyState
                title="Batches start with a class"
                description="Add a class with weekly times. Then group the times members come to every week into a batch."
                action={
                    canEdit ? (
                        <Button asChild>
                            <Link href="/services">Add a class</Link>
                        </Button>
                    ) : null
                }
            />,
        );
    }

    const classCount = new Set(data.batches.map((b) => b.serviceId)).size;
    const s = data.suggestion;
    return frame(
        <div className="min-w-0 space-y-4">
            {canEdit ? null : (
                <ReadOnlyNote
                    why="Only the owner or an admin can make or change batches. You can see who joined."
                    ask="to make or change one."
                />
            )}
            {s && canEdit ? (
                <Notice
                    tone="info"
                    action={
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                setMake({
                                    ...blank(data),
                                    serviceId: s.serviceId,
                                    name: "",
                                    days: s.days,
                                    startMinute: s.startMinute,
                                })
                            }
                        >
                            Make a batch
                        </Button>
                    }
                >
                    {s.serviceName} runs at {timeText(s.startMinute)} on{" "}
                    {s.days.length} {weekdaysWord(s.days)}. Make it one batch so
                    members join once and keep their place.
                </Notice>
            ) : null}
            <p data-ph-unmask="" className="text-sm text-muted-foreground">
                {data.batches.length}{" "}
                {data.batches.length === 1 ? "batch" : "batches"} · {classCount}{" "}
                {classCount === 1 ? "class" : "classes"}
            </p>
            {data.batches.length === 0 ? (
                <EmptyState
                    title="No batches yet"
                    description="Make one from a class that runs at the same time on set days."
                    action={
                        canEdit ? (
                            <Button
                                type="button"
                                onClick={() => setMake(blank(data))}
                            >
                                Make a batch
                            </Button>
                        ) : null
                    }
                />
            ) : (
                <BatchList batches={data.batches} onOpen={setOpen} />
            )}
            <p data-ph-unmask="" className="text-sm text-muted-foreground">
                A batch is a class at the same time on set days. Members join it
                once and keep their place. You choose which batches also take
                single classes.
            </p>
            {make ? (
                <MakeBatchSheet
                    view={data}
                    draft={make}
                    onClose={() => setMake(null)}
                    onMade={(id) => {
                        setMake(null);
                        setOpen(id);
                    }}
                />
            ) : null}
            {edit ? (
                <MakeBatchSheet
                    view={data}
                    draft={draftOf(edit)}
                    batchId={edit.id}
                    onClose={() => setEdit(null)}
                    onMade={() => setEdit(null)}
                />
            ) : null}
            <BatchSheet
                batchId={open}
                onClose={() => setOpen(null)}
                onEdit={(b) => {
                    setOpen(null);
                    setEdit(b);
                }}
            />
        </div>,
        canEdit,
    );
}

function weekdaysWord(days: number[]): string {
    return days.every((d) => d >= 1 && d <= 5) ? "weekdays" : "days";
}

function blank(view: BatchesView): MakeDraft {
    const cls = view.classes.at(0);
    return {
        serviceId: cls?.id ?? "",
        name: "",
        description: "",
        days: [1, 2, 3, 4, 5],
        startMinute: 390,
        staffId: null,
        places: cls?.capacity ?? 12,
        planIds: view.plans.filter((p) => p.everyClass).map((p) => p.id),
        openForSingles: true,
    };
}

function draftOf(b: BatchRow): MakeDraft {
    return {
        serviceId: b.serviceId,
        name: b.name,
        description: b.description ?? "",
        days: b.days,
        startMinute: b.startMinute,
        staffId: b.staffId,
        places: b.places,
        planIds: b.plans.map((p) => p.id),
        openForSingles: b.openForSingles,
    };
}

/** Rows on the phone, a table at the desk; sorted by time of day. */
function BatchList({
    batches,
    onOpen,
}: {
    batches: BatchRow[];
    onOpen: (id: string) => void;
}) {
    return (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div
                role="row"
                className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_9rem_8rem] gap-4 border-b border-border px-4 py-2 text-[12.5px] font-medium text-muted-foreground md:grid"
            >
                <span data-ph-unmask="">Batch</span>
                <span data-ph-unmask="">Days and time</span>
                <span data-ph-unmask="">Joined</span>
                <span data-ph-unmask="">Single this week</span>
            </div>
            <ul className="divide-y divide-border">
                {batches.map((b) => (
                    <li key={b.id}>
                        <button
                            type="button"
                            onClick={() => onOpen(b.id)}
                            className="grid min-h-16 w-full gap-1 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-muted md:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_9rem_8rem] md:items-center md:gap-4"
                        >
                            <span className="min-w-0">
                                <span className="flex items-center gap-2 font-medium">
                                    <span data-ph-mask="">{b.name}</span>
                                    {b.status === "STOPPED" ? (
                                        <Badge variant="neutral" size="sm">
                                            Stopped
                                        </Badge>
                                    ) : null}
                                </span>
                                {b.plans.length > 0 ? (
                                    <span
                                        data-ph-mask=""
                                        className="hidden text-sm text-muted-foreground md:block"
                                    >
                                        Included in{" "}
                                        {b.plans.map((p) => p.name).join(", ")}
                                    </span>
                                ) : null}
                            </span>
                            <span
                                data-ph-mask=""
                                className="text-sm text-muted-foreground md:text-foreground"
                            >
                                {daysText(b.days)} · {timeText(b.startMinute)}
                                {b.staffName ? (
                                    <>
                                        <span className="md:hidden">
                                            {" "}
                                            · {b.staffName}
                                        </span>
                                        <span className="hidden text-muted-foreground md:block">
                                            {b.staffName}
                                        </span>
                                    </>
                                ) : null}
                            </span>
                            <span className="grid gap-1">
                                <span className="text-sm tabular-nums">
                                    {fillText(b)}
                                </span>
                                <span
                                    aria-hidden
                                    className="h-1.5 w-full max-w-40 overflow-hidden rounded-full bg-muted"
                                >
                                    <span
                                        className="block h-full rounded-full bg-primary"
                                        style={{
                                            width: `${Math.min(100, Math.round(((b.joined + b.pending) / Math.max(1, b.places)) * 100))}%`,
                                        }}
                                    />
                                </span>
                            </span>
                            <span className="text-sm tabular-nums text-muted-foreground md:text-foreground">
                                <span className="md:hidden">
                                    {b.singlesThisWeek > 0
                                        ? `${b.singlesThisWeek} single ${b.singlesThisWeek === 1 ? "booking" : "bookings"}`
                                        : null}
                                </span>
                                <span className="hidden md:inline">
                                    {b.singlesThisWeek}
                                </span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}

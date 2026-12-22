"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { ConfirmDialog } from "@saroh/ui/confirm-dialog";
import { FailedState } from "@saroh/ui/data-state";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@saroh/ui/sheet";
import { Skeleton } from "@saroh/ui/skeleton";
import { TabStrip } from "@saroh/ui/tabs";
import { showError, showUndo } from "@saroh/ui/toast";
import { useState } from "react";

import { failed } from "@/lib/api/run-action";
import type { BatchDetail, BatchRow } from "@/lib/batches/types";
import {
    useBatch,
    useDecideJoin,
    useStopBatch,
} from "@/lib/batches/use-batches";
import { daysText, timeText } from "@/lib/batches/words";
import { formatDate, formatDateTime, formatDay } from "@/lib/format/datetime";

type Tab = "joined" | "singles" | "waitlist";

/** "Mon 22 Dec" and "2 Dec", in the class's zone. */
const shortDate = (at: string, zone: string) =>
    formatDate(at, zone, { weekday: "short" });
const dayMonth = (at: string, zone: string) => formatDate(at, zone);

function initials(name: string): string {
    return name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w.charAt(0).toUpperCase())
        .join("");
}

const PAID: Record<string, string> = {
    MEMBERSHIP: "Membership",
    PACK: "Class pack",
    PAID: "Paid",
    DESK: "At the desk",
};

/**
 * One batch (FD-VG6-3B): its days, time, coach and places, the memberships
 * that include it, places taken over the last 8 weeks (desk), and Joined /
 * Single classes / Waitlist. Edit opens the batch's sheet; Stop asks once
 * and gives Undo. "Ask them to join" writes to the single-class bookers.
 */
export function BatchSheet({
    batchId,
    onClose,
    onEdit,
}: {
    batchId: string | null;
    onClose: () => void;
    onEdit: (b: BatchRow) => void;
}) {
    const query = useBatch(batchId);
    const [tab, setTab] = useState<Tab>("joined");
    const [stopping, setStopping] = useState(false);
    const stop = useStopBatch();
    const decide = useDecideJoin();
    const d = query.data;
    const b = d?.batch;

    async function resume(id: string) {
        const r = await stop.mutateAsync({ id, to: "resume" });
        return r !== undefined && !failed(r);
    }

    return (
        <Sheet open={batchId !== null} onOpenChange={(o) => !o && onClose()}>
            <SheetContent side="right" className="w-full sm:max-w-xl">
                {query.isError ? (
                    <>
                        <SheetHeader>
                            <SheetTitle>Batch</SheetTitle>
                            <SheetDescription>
                                {couldntLoad("this batch")}
                            </SheetDescription>
                        </SheetHeader>
                        <FailedState
                            title={couldntLoad("this batch")}
                            onRetry={() => void query.refetch()}
                        />
                    </>
                ) : !d || !b ? (
                    <>
                        <SheetHeader>
                            <SheetTitle>Batch</SheetTitle>
                            <SheetDescription>
                                Loading the batch
                            </SheetDescription>
                        </SheetHeader>
                        <div className="space-y-3">
                            <Skeleton className="h-6 w-1/2" />
                            <Skeleton className="h-24 w-full" />
                            <Skeleton className="h-40 w-full" />
                        </div>
                    </>
                ) : (
                    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                        <SheetHeader>
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <SheetTitle data-ph-mask="">
                                        {b.name}
                                    </SheetTitle>
                                    <SheetDescription data-ph-mask="">
                                        {daysText(b.days)} ·{" "}
                                        {timeText(b.startMinute)}
                                        {b.staffName
                                            ? ` · ${b.staffName}`
                                            : ""}{" "}
                                        · {b.places}{" "}
                                        {b.places === 1 ? "place" : "places"}
                                    </SheetDescription>
                                </div>
                                {d.canEdit ? (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => onEdit(b)}
                                    >
                                        Edit
                                    </Button>
                                ) : null}
                            </div>
                        </SheetHeader>
                        <div className="space-y-4 pb-6">
                            <div className="flex flex-wrap gap-2 text-sm">
                                {b.plans.length > 0 ? (
                                    <span data-ph-mask="">
                                        Included in{" "}
                                        <strong>
                                            {b.plans
                                                .map((p) => p.name)
                                                .join(", ")}
                                        </strong>
                                    </span>
                                ) : (
                                    <span data-ph-unmask="">
                                        No membership includes it yet
                                    </span>
                                )}
                                <Badge variant="neutral" size="sm">
                                    {b.openForSingles
                                        ? "Open for single classes"
                                        : "Members only"}
                                </Badge>
                                {b.status === "STOPPED" ? (
                                    <Badge variant="warning" size="sm">
                                        Stopped
                                    </Badge>
                                ) : null}
                            </div>
                            <Weeks weeks={d.weeks} />
                            <TabStrip<Tab>
                                label="Who"
                                value={tab}
                                onValueChange={setTab}
                                tabs={[
                                    {
                                        value: "joined",
                                        label: "Joined",
                                        count: d.joined.length,
                                    },
                                    {
                                        value: "singles",
                                        label: "Single classes",
                                        count: d.singles.length,
                                    },
                                    {
                                        value: "waitlist",
                                        label: "Waitlist",
                                        count: d.waiting.length,
                                    },
                                ]}
                            />
                            {tab === "joined" ? (
                                <Joined
                                    d={d}
                                    onDecide={async (enrollmentId, approve) => {
                                        const r = await decide.mutateAsync({
                                            id: b.id,
                                            enrollmentId,
                                            approve,
                                        });
                                        if (!r || failed(r)) {
                                            showError(
                                                "Couldn't save. Check your connection and try again.",
                                            );
                                        }
                                    }}
                                />
                            ) : tab === "singles" ? (
                                <Singles d={d} />
                            ) : d.waiting.length === 0 ? (
                                <Empty
                                    title="No one waiting"
                                    text="When the batch is full, members can join its waitlist from your site."
                                />
                            ) : (
                                <ul className="divide-y divide-border rounded-lg border border-border">
                                    {d.waiting.map((w, i) => (
                                        <Person
                                            key={w.id}
                                            name={w.name}
                                            line={
                                                w.heldUntil
                                                    ? `Emailed a place · held until ${formatDateTime(w.heldUntil, d.timezone)}`
                                                    : `${i + 1} in line · since ${dayMonth(w.since, d.timezone)}`
                                            }
                                        />
                                    ))}
                                </ul>
                            )}
                            {d.canEdit ? (
                                b.status === "ACTIVE" ? (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setStopping(true)}
                                    >
                                        Stop the batch
                                    </Button>
                                ) : (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => void resume(b.id)}
                                    >
                                        Start the batch again
                                    </Button>
                                )
                            ) : null}
                        </div>
                        <ConfirmDialog
                            open={stopping}
                            onOpenChange={setStopping}
                            title={`Stop ${b.name}?`}
                            description={`${b.joined} ${b.joined === 1 ? "member" : "members"} joined. Their classes already booked stay booked. No new dates are made after that.`}
                            confirmLabel="Stop the batch"
                            keepLabel="Keep it"
                            tone="neutral"
                            onConfirm={async () => {
                                const r = await stop.mutateAsync({
                                    id: b.id,
                                    to: "stop",
                                });
                                if (!r || failed(r)) {
                                    return {
                                        ok: false,
                                        error: "Couldn't stop the batch. Check your connection and try again.",
                                    };
                                }
                                showUndo(`You stopped ${b.name}.`, () =>
                                    resume(b.id),
                                );
                                return true;
                            }}
                        />
                    </div>
                )}
            </SheetContent>
        </Sheet>
    );
}

function Weeks({ weeks }: { weeks: BatchDetail["weeks"] }) {
    const top = Math.max(1, ...weeks.map((w) => w.average));
    return (
        <figure className="hidden rounded-lg border border-border p-3 md:block">
            <figcaption data-ph-unmask="" className="mb-2 text-sm font-medium">
                Places taken, last 8 weeks
            </figcaption>
            <div className="flex h-20 items-end gap-1.5" role="list">
                {weeks.map((w) => (
                    <div
                        key={w.week}
                        role="listitem"
                        aria-label={`Week of ${formatDay(w.week)}: ${w.average} a day`}
                        className="flex-1 rounded-t bg-primary/70"
                        style={{
                            height: `${Math.max(4, (w.average / top) * 100)}%`,
                        }}
                    />
                ))}
            </div>
            <p
                data-ph-unmask=""
                className="mt-2 text-[12.5px] text-muted-foreground"
            >
                Single classes at this time, average a day. Joined members will
                add to it from this week.
            </p>
        </figure>
    );
}

function Person({
    name,
    line,
    end,
}: {
    name: string;
    line: string;
    end?: React.ReactNode;
}) {
    return (
        <li className="flex min-h-14 items-center gap-3 px-3 py-2">
            <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-[12px] font-semibold"
            >
                {initials(name)}
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate font-medium" data-ph-mask="">
                    {name}
                </span>
                <span
                    className="block text-sm text-muted-foreground"
                    data-ph-mask=""
                >
                    {line}
                </span>
            </span>
            {end}
        </li>
    );
}

function Empty({
    title,
    text,
    action,
}: {
    title: string;
    text: string;
    action?: React.ReactNode;
}) {
    return (
        <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center">
            <p className="font-medium">{title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            {action ? <div className="mt-3">{action}</div> : null}
        </div>
    );
}

function Joined({
    d,
    onDecide,
}: {
    d: BatchDetail;
    onDecide: (enrollmentId: string, approve: boolean) => void;
}) {
    if (d.joined.length === 0) {
        const n = d.singles.length;
        return (
            <Empty
                title="No one has joined yet"
                text={
                    n > 0
                        ? `${n} ${n === 1 ? "person" : "people"} booked single classes at these times. Send them a Join link by email.`
                        : "Members join from your site's Classes page."
                }
                action={n > 0 && d.canEdit ? <AskToJoin d={d} /> : null}
            />
        );
    }
    return (
        <ul className="divide-y divide-border rounded-lg border border-border">
            {d.joined.map((j) => (
                <Person
                    key={j.id}
                    name={j.name}
                    line={`Joined ${dayMonth(j.joinedOn, d.timezone)} · ${daysText(j.days)}`}
                    end={
                        j.status === "PENDING" && d.canEdit ? (
                            <span className="flex gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => onDecide(j.id, true)}
                                >
                                    Approve
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => onDecide(j.id, false)}
                                >
                                    Decline
                                </Button>
                            </span>
                        ) : (
                            <span
                                className="text-sm text-muted-foreground"
                                data-ph-mask=""
                            >
                                {j.status === "PENDING"
                                    ? "Waiting for you"
                                    : j.pays}
                            </span>
                        )
                    }
                />
            ))}
        </ul>
    );
}

function Singles({ d }: { d: BatchDetail }) {
    if (d.singles.length === 0) {
        return (
            <Empty
                title="No single classes booked"
                text="Drop-ins and pack holders who book these times show here."
            />
        );
    }
    const shown = d.singles.slice(0, 4);
    const more = d.singles.length - shown.length;
    return (
        <ul className="divide-y divide-border rounded-lg border border-border">
            {shown.map((s) => (
                <Person
                    key={s.bookingId}
                    name={s.name}
                    line={shortDate(s.startAt, d.timezone)}
                    end={
                        <span className="text-sm text-muted-foreground">
                            {PAID[s.paidWith ?? ""] ?? "Booked"}
                        </span>
                    }
                />
            ))}
            {more > 0 ? (
                <li className="px-3 py-2 text-sm text-muted-foreground">
                    and {more} more
                </li>
            ) : null}
        </ul>
    );
}

/** A Join link by email: the business's own mail app, addressed to them. */
function AskToJoin({ d }: { d: BatchDetail }) {
    const emails = Array.from(
        new Set(d.singles.flatMap((s) => (s.email ? [s.email] : []))),
    );
    const subject = `Join ${d.batch.name}`;
    const body = `Keep your place every week: join ${d.batch.name}, ${daysText(d.batch.days)} at ${timeText(d.batch.startMinute)}, on our Classes page.`;
    const href = `mailto:?bcc=${encodeURIComponent(emails.join(","))}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return (
        <Button asChild variant="outline">
            <a href={href}>Ask them to join</a>
        </Button>
    );
}

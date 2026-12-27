"use client";

import { Button } from "@saroh/ui/button";
import { ProgressBar } from "@saroh/ui/progress-bar";
import { showError, showSuccess } from "@saroh/ui/toast";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import { formatTime, viewerTimeZone } from "@/lib/format/datetime";
import { removeDone } from "@/lib/home/actions";
import { doneTodayLabel, doneTodayView } from "@/lib/home/done-today";
import { undoesUntilMidnight } from "@/lib/home/inline-actions";
import type { HomeDoneItem, HomeDoneToday } from "@/lib/home/service";
import { useHomeSave } from "@/lib/home/use-home";
import { undoBooking } from "@/lib/services/actions";

function timeOf(at: string): string {
    try {
        return formatTime(at, viewerTimeZone());
    } catch {
        return "";
    }
}

/**
 * "N of M done today" over Needs you (DEC-307), with what was done in a
 * list under it. Came / Didn't come and Move can be undone from the list
 * until midnight (the API says when it can't, and why); a message sent or
 * a request confirmed stays done. Only the viewer's own; absent for an
 * API that sends none, and for a Reviewer.
 */
export function DoneToday({
    server,
    local,
}: {
    server: HomeDoneToday;
    /** Done here since Home was read. */
    local: readonly HomeDoneItem[];
}) {
    const save = useHomeSave();
    const listId = useId();
    const [open, setOpen] = useState(false);
    const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
    const [busy, setBusy] = useState<string | null>(null);
    const view = doneTodayView(server, local, gone);
    if (view.total === 0) return null;
    const label = doneTodayLabel(view.count, view.total);

    async function undo(item: HomeDoneItem) {
        const action = item.action === "MOVE" ? "MOVE" : "OUTCOME";
        const res = await save(
            (...org) => undoBooking(item.recordId, action, ...org),
            { reread: true, setBusy: (on) => setBusy(on ? item.id : null) },
        );
        if (!res) return;
        if (!res.ok) {
            showError("That couldn't be undone.", res.error);
            return;
        }
        setGone((all) => new Set(all).add(item.id));
        await save((...org) => removeDone(item.id, ...org), {
            reread: true,
            quiet: true,
        });
        showSuccess(
            "Undone.",
            action === "MOVE"
                ? "It's back at its old time, and they're told."
                : "It's no longer marked.",
        );
    }

    return (
        <div data-done-today="" className="grid gap-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span
                    data-ph-unmask=""
                    className="text-[12.5px] font-semibold tabular-nums text-foreground"
                >
                    {label}
                </span>
                <ProgressBar
                    value={view.count}
                    max={view.total}
                    tone="success"
                    label={label}
                    className="max-w-[160px] flex-1"
                />
                {view.items.length > 0 ? (
                    <Button
                        type="button"
                        variant="link"
                        size="inline"
                        aria-expanded={open}
                        aria-controls={listId}
                        onClick={() => setOpen((o) => !o)}
                        className="ml-auto text-[12.5px] coarse:min-h-11"
                    >
                        {open ? "Hide what's done" : "See what's done"}
                        <ChevronDown
                            aria-hidden
                            className={`size-3.5 transition-transform duration-fast ${open ? "rotate-180" : ""}`}
                        />
                    </Button>
                ) : null}
            </div>
            {open ? (
                <ul
                    id={listId}
                    aria-label="Done today"
                    className="grid rounded-xl border border-border bg-card px-3.5"
                >
                    {view.items.map((item) => (
                        <li
                            key={item.id}
                            data-done-item={item.action}
                            className="flex min-h-11 flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-border py-2 last:border-b-0"
                        >
                            <span className="min-w-0 flex-[1_1_200px] text-[13px] text-foreground [overflow-wrap:anywhere]">
                                {item.label}
                            </span>
                            <span className="text-xs tabular-nums text-muted-foreground">
                                {timeOf(item.doneAt)}
                            </span>
                            {undoesUntilMidnight(item) ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={busy === item.id}
                                    onClick={() => void undo(item)}
                                    className="coarse:min-h-11"
                                >
                                    Undo
                                </Button>
                            ) : null}
                        </li>
                    ))}
                </ul>
            ) : null}
        </div>
    );
}

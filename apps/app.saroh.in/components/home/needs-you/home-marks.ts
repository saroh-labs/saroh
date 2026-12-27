"use client";

import { createContext, useState } from "react";

import type { NeedMarks } from "@/lib/home/ranked";
import type { RemindAllState } from "@/lib/home/remind-all";
import { REMIND_ALL_KEY } from "@/lib/home/remind-all";
import type { HomeModel } from "@/lib/home/service";

/** A row once its action has run here. */
export interface DoneRow {
    text: string;
    /** Undo, while it can still be undone. */
    undo?: () => void;
    /** Retry by payment link, Send payment link: the new link, to copy. */
    link?: string;
    /** When it was done here, "2:14 pm": "Marked sent 2:14 pm". */
    at?: string;
    /** Remind all on the bills group (U8): waiting, or sent. */
    remind?: RemindAllState;
}

export interface HomeMarks extends NeedMarks {
    done: Readonly<Record<string, DoneRow>>;
    snoozed: ReadonlySet<string>;
    /** Null takes the mark off. */
    setDone: (id: string, row: DoneRow | null) => void;
    /** Snoozed until then; null brings it back. */
    setSnoozed: (id: string, until: string | null) => void;
}

/** Home's marks, held by the container so its header counts as the list does. */
export const HomeMarksContext = createContext<HomeMarks | null>(null);

function without<T>(all: Record<string, T>, gone: (id: string) => boolean) {
    return Object.fromEntries(Object.entries(all).filter(([id]) => !gone(id)));
}

/**
 * What was done or snoozed on Home since it was read. A mark goes with its
 * row: once Home no longer has the row, the same one coming back is new
 * work. A snooze ends when the API said it would. Without `home` (a part
 * rendered on its own) marks stay as written.
 */
export function useHomeMarks(home?: HomeModel): HomeMarks {
    const [done, setDoneMap] = useState<Record<string, DoneRow>>({});
    const [until, setUntil] = useState<Record<string, string>>({});
    if (home) {
        const ids = new Set(
            [
                ...(home.needsRanked ?? []),
                ...home.needs,
                ...(home.needGroups ?? []).flatMap((g) => g.rows),
            ].map((n) => n.id),
        );
        const gone = (id: string) => id !== REMIND_ALL_KEY && !ids.has(id);
        if (Object.keys(done).some(gone)) setDoneMap(without(done, gone));
        if (Object.keys(until).some(gone)) setUntil(without(until, gone));
    }
    const now = new Date().getTime();
    return {
        done,
        snoozed: new Set(
            Object.keys(until).filter((id) => Date.parse(until[id]) > now),
        ),
        setDone: (id, row) =>
            setDoneMap((all) =>
                row ? { ...all, [id]: row } : without(all, (k) => k === id),
            ),
        setSnoozed: (id, at) =>
            setUntil((all) =>
                at ? { ...all, [id]: at } : without(all, (k) => k === id),
            ),
    };
}

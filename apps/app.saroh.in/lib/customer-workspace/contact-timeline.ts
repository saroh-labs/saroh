/**
 * One customer page's timeline (DEC-316, FD-VG9-2A-Feed): the API's rows and
 * the pure rules the feed draws them by. Client-safe; the API words each row
 * (`customers/:contactId/timeline`) and decides what is in it.
 */

import { formatDate, localDateKey } from "@/lib/format/datetime";

export const TIMELINE_KINDS = [
    "visits",
    "bookings",
    "memberships",
    "orders",
    "invoices",
    "notes",
] as const;
export type TimelineKind = (typeof TIMELINE_KINDS)[number];

export interface TimelineRow {
    id: string;
    at: string;
    kind: TimelineKind;
    title: string;
    how: string;
    result: string | null;
    tone: "good" | "bad" | "due" | "plain";
    ref: {
        type:
            | "visit"
            | "booking"
            | "waitlist"
            | "subscription"
            | "pack"
            | "order"
            | "invoice"
            | "note";
        id: string;
    };
    mine?: boolean;
}

export interface ContactTimeline {
    timezone: string;
    kinds: { kind: TimelineKind; count: number }[] | null;
    comingUp: TimelineRow[] | null;
    rows: TimelineRow[];
    failed: TimelineKind[];
    next: string | null;
}

/** The chips' words, as the board says them. */
export const KIND_LABELS: Record<TimelineKind, string> = {
    visits: "Visits",
    bookings: "Bookings",
    memberships: "Memberships and packs",
    orders: "Orders",
    invoices: "Invoices",
    notes: "Notes",
};

/** "Today · Mon 21 Dec", "Sat 19 Dec": the day heading in the business's zone. */
export function dayHeading(iso: string, zone: string, now: Date): string {
    const day = formatDate(iso, zone, { now, weekday: "short" });
    return localDateKey(iso, zone) === localDateKey(now, zone)
        ? `Today · ${day}`
        : day;
}

/** Rows grouped under their day, in the order they came. */
export function byDay(
    rows: readonly TimelineRow[],
    zone: string,
    now: Date,
): { key: string; label: string; rows: TimelineRow[] }[] {
    const groups: { key: string; label: string; rows: TimelineRow[] }[] = [];
    for (const row of rows) {
        const key = localDateKey(row.at, zone);
        const last = groups.at(-1);
        if (last?.key === key) last.rows.push(row);
        else
            groups.push({
                key,
                label: dayHeading(row.at, zone, now),
                rows: [row],
            });
    }
    return groups;
}

/** "Orders didn't load. Everything else is here." for the failed sources. */
export function failedLine(failed: readonly TimelineKind[]): string | null {
    if (failed.length === 0) return null;
    const names = failed.map((k) => KIND_LABELS[k]);
    const list =
        names.length === 1
            ? names[0]
            : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
    return `${list} didn't load. Everything else is here.`;
}

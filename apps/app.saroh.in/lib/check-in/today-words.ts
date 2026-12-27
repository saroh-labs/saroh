import { formatDate, formatTime } from "@/lib/format/datetime";

import { BOOKING_WORDS } from "@/lib/services/booking-words";

import type {
    CheckInToday,
    Standing,
    TodayClass,
    TodayRow,
    VisitHow,
} from "./types";

/*
 * Today at the desk's words (FD-VG2-3-Today-Flow), in the business's zone.
 */

export function clockIn(iso: string, zone: string): string {
    return formatTime(iso, zone);
}

/** "6:24", the board's short time on a row. */
export function shortClock(iso: string, zone: string): string {
    return clockIn(iso, zone).replace(/\s?[ap]m$/, "");
}

export function dayIn(iso: string, zone: string): string {
    return formatDate(iso, zone, { year: "never" });
}

export function standingWords(s: Standing | null): string {
    if (!s || s.kind === "NONE") return "No membership";
    if (s.kind === "MEMBERSHIP") return s.name;
    if (s.kind === "PACK") return `Pack · ${s.left} left`;
    return `${s.name} ${s.kind === "PAUSED" ? "paused" : "ended"}`;
}

/** What the desk is told when a member with no running plan checks in. */
export function noticeWords(
    n: CheckInToday["notices"][number],
    zone: string,
): string {
    const plan = `Their ${n.plan ?? "membership"}`;
    const why = n.paused
        ? `${plan} is paused${n.paused.until ? ` until ${dayIn(n.paused.until, zone)}` : ""}. Ask them to resume or pay at the desk.`
        : `${plan} ended${n.endedOn ? ` on ${dayIn(n.endedOn, zone)}` : ""}. Ask them to renew or pay at the desk.`;
    return `${n.name} checked in at ${clockIn(n.at, zone)}. ${why}`;
}

function howWords(how: VisitHow | null, by: string | null): string {
    if (how === "QR") return "QR";
    if (how === "KIOSK") return "tablet";
    return by ? `marked by ${by}` : "marked by hand";
}

/** What the desk still has to do for a place: take money, or answer it. */
function dueWords(row: TodayRow): string | null {
    if (row.pay === "AWAITING_PAYMENT") return BOOKING_WORDS.awaitingPayment;
    if (row.waiting) return "Waiting for your answer";
    return row.pay === "PAYS_AT_VISIT" ? BOOKING_WORDS.paysAtVisit : null;
}

/**
 * The row's second line: what they are, or how and when they came in, and
 * what is still to pay (never for someone who didn't come).
 */
export function rowSub(row: TodayRow, zone: string, walkIn = false): string {
    const due = row.state === "no" ? null : dueWords(row);
    return [cameWords(row, zone, walkIn), due].filter(Boolean).join(" · ");
}

function cameWords(row: TodayRow, zone: string, walkIn: boolean): string {
    if (row.state === "none" || !row.at) return standingWords(row.standing);
    const t = shortClock(row.at, zone);
    if (row.state === "no") {
        return row.markedBy
            ? `marked by ${row.markedBy} at ${t}`
            : `marked at ${t}`;
    }
    const line = `${t} · ${howWords(row.how, row.markedBy)}`;
    return walkIn ? `Gym visit · ${line}` : line;
}

/** The class line: who takes it, and when it starts or started. */
export function classMeta(c: TodayClass, now: Date, zone: string): string {
    const start = new Date(c.startAt).getTime();
    const end = new Date(c.endAt).getTime();
    const mins = Math.round((start - now.getTime()) / 60_000);
    const who = c.staffName ? `${c.staffName} · ` : "";
    if (now.getTime() >= end) return `${who}finished`;
    if (mins <= 0) return `${who}started ${-mins} min ago`;
    return `${who}starts in ${mins} min · Didn’t come opens at ${clockIn(c.startAt, zone)}`;
}

export function initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return (
        (
            (parts[0]?.[0] ?? "") +
            (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")
        ).toUpperCase() || "?"
    );
}

export type TodayFilter = "all" | "notin" | "in";

export function keep(row: TodayRow, filter: TodayFilter): boolean {
    if (filter === "all") return true;
    return filter === "in" ? row.state === "in" : row.state !== "in";
}

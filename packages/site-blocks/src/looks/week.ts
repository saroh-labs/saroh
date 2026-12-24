"use client";

import type { RenderedTimetable } from "@saroh/block-contract";
import { useState } from "react";

import {
    placesLine,
    usePaidWith,
    waitlistHref,
} from "../blocks/timetable-look";
import type { CreditFor } from "../booking-flow/api";
import type { PublicTimetable, TimetableSession } from "../lib/timetable-read";
import {
    disciplinesOf,
    isPublicTimetable,
    placesFromOf,
    sessionHref,
    timetableQuery,
} from "../lib/timetable-read";
import { showsCount } from "../live/live-state";
import { refreshLiveRead, useLiveRead } from "../live/use-live-read";
import { said } from "./ironworks/parts";
import { useKit } from "./kit-scope";
import { clock12 } from "./words";

/**
 * A gym look's week of classes, less its drawing (DEC-317): the read, the
 * day and the filter a visitor picked, and what a class's row may say.
 * Every look that draws its own timetable draws from these, so the looks
 * share the behaviour and never the markup.
 */

/** What a week says where there is none to draw yet. */
export const WEEK_NOTES = {
    /** The editor, with no live site. */
    none: "Your week of classes shows here on your live site, with places left and Book on each.",
    failed: "We couldn't load this week's classes right now.",
    retry: "Try again",
    loading: "Loading this week's classes",
} as const;

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** "Tue" and "13" for a date. */
export function dayParts(date: string): { dn: string; num: string } {
    const d = new Date(`${date}T12:00:00Z`);
    return { dn: WEEKDAY[d.getUTCDay()] ?? "", num: String(d.getUTCDate()) };
}

/** Today's date where the week is kept, as the week's days are written. */
export function todayIn(week: PublicTimetable, now: Date = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: week.timezone,
    }).format(now);
}

function parse(body: unknown): PublicTimetable | undefined {
    return isPublicTimetable(body) ? body : undefined;
}

/** The week, given (a render) or read live; places only while it is fresh. */
export function useWeekRead({
    content,
    timetable,
    siteId,
    apiUrl,
}: {
    content: RenderedTimetable;
    timetable?: PublicTimetable;
    siteId?: string | null;
    apiUrl: string;
}) {
    const url =
        !timetable && typeof siteId === "string"
            ? `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/timetable${timetableQuery(content.serviceIds)}`
            : null;
    const read = useLiveRead(url, parse);
    return {
        week: timetable ?? read.data,
        failed: read.status === "failed",
        counts: timetable ? true : showsCount(read.status),
        retry: () => refreshLiveRead(url),
    };
}

/** What a class's row shows, by the section's own switches. */
export interface WeekShow {
    trainer: boolean;
    places: boolean;
    placesFrom?: number;
    waitlist: boolean;
}

/** The day and the filter picked, and the classes they leave. */
export type WeekView = ReturnType<typeof useWeekView>;

export function useWeekView({
    content,
    week,
    counts,
    credit,
}: {
    content: RenderedTimetable;
    week: PublicTimetable;
    counts: boolean;
    credit?: CreditFor;
}) {
    const days =
        week.days.length > 0
            ? week.days
            : Array.from(new Set(week.sessions.map((s) => s.date)));
    const firstWithClass = Math.max(
        0,
        days.findIndex((d) => week.sessions.some((s) => s.date === d)),
    );
    const kit = useKit();
    const [day, setDay] = useState(firstWithClass);
    const [only, setOnly] = useState<string | null>(null);
    const paidWith = usePaidWith(credit, week.sessions, kit.words.paidWith);
    // The chips are the disciplines where a class names one (DEC-318),
    // else the classes' own names.
    const disciplines = disciplinesOf(week.sessions);
    const chipOf = (s: TimetableSession) =>
        disciplines.length > 0 ? (s.category?.trim() ?? "") : s.serviceName;
    const names =
        disciplines.length > 0
            ? disciplines
            : Array.from(new Set(week.sessions.map((s) => s.serviceName)));
    const date = days[Math.min(day, days.length - 1)] ?? "";
    const rows = week.sessions.filter(
        (s) =>
            s.date === date &&
            (only === null || chipOf(s).toLowerCase() === only.toLowerCase()),
    );
    const show: WeekShow = {
        trainer: content.showTrainer !== false,
        places: content.showPlacesLeft !== false && counts,
        placesFrom: placesFromOf(content),
        waitlist: content.showWaitlist !== false,
    };
    // What the visitor picked, and the buttons' words.
    const picked = { day, setDay, only, setOnly };
    const labels = {
        bookWord: said(content.bookLabel) ?? "Book",
        waitWord: said(content.waitlistLabel) ?? "Join waitlist",
    };
    return { days, date, names, rows, show, paidWith, ...picked, ...labels };
}

/** A class's state in its row: full, its waitlist, its places, its coach. */
export function sessionState(s: TimetableSession, show: WeekShow) {
    const full = s.placesLeft <= 0;
    return {
        full,
        canWait: full && show.waitlist && s.capacity > 1,
        places: placesLine(s, show.places, show.placesFrom),
        coach: show.trainer ? said(s.staffName) : null,
    };
}

/** What one class's row is drawn from. */
export interface WeekRowProps {
    s: TimetableSession;
    show: WeekShow;
    bookHref?: string;
    bookWord: string;
    waitWord: string;
    /** What a signed-in member's booking is paid with, where it is. */
    paidWith?: string;
}

/**
 * A row's one action: Book on the class, its waitlist when it is full and
 * keeps one, or nothing (no booking page, or full with no waitlist). The
 * label names the class and its time for a screen reader.
 */
export function rowAction(row: WeekRowProps) {
    const { s, bookHref } = row;
    const { full, canWait } = sessionState(s, row.show);
    if (!bookHref || (full && !canWait)) return null;
    const word = full ? row.waitWord : row.bookWord;
    return {
        wait: full,
        word,
        href: full ? waitlistHref(bookHref, s) : sessionHref(bookHref, s),
        label: `${word}: ${s.serviceName}, ${clock12(s.time)}`,
    };
}

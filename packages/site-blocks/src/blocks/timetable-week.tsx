"use client";

import { dateIn } from "../booking-flow/model";
import { clockWords, timeWords } from "../lib/clock";
import type {
    PlacesWord,
    PublicTimetable,
    TimetableSession,
} from "../lib/timetable-read";
import { dayLabel, fills, placesWord } from "../lib/timetable-read";
import { cn } from "../lib/utils";
import { layoutButton } from "./layout-kit";
import { sessionAct } from "./timetable-by-class";
import type { TimetableShow } from "./timetable-look";

/**
 * The week's layouts in Classic (boards FTB-Timetable A, B and D, DEC-295):
 * `grid` and `accent` lay the days side by side, each a column with its
 * day and date over its classes, a day with none hatched and "Closed";
 * `list` gives each day a row, its classes beside it. Every class says
 * its time, its name, who takes it, its places in words, and Book or
 * Join waitlist. Under `accent` a class that fills is drawn on the
 * accent, its words saying so too. A class that has started (the
 * browser's clock, never the cached page) says Done and is no link.
 */

export interface WeekShow extends TimetableShow {
    accent?: boolean;
    now?: number | null;
}

/** The business's `YYYY-MM-DD` at `at`; null for a zone this browser can't read. */
export function dateOn(at: number, timeZone: string): string | null {
    try {
        return dateIn(new Date(at).toISOString(), timeZone);
    } catch {
        return null;
    }
}

/** "Now 4:10 pm" on the business's clock. */
export function nowWords(at: number, timeZone: string): string {
    try {
        return `Now ${timeWords(at, timeZone)}`;
    } catch {
        return `Now ${timeWords(at, undefined)}`;
    }
}

/** "7 to 13 December", or "28 September to 4 October": the days shown. */
export function weekRange(days: readonly string[]): string | null {
    const first = days.at(0);
    const last = days.at(-1);
    if (!first || !last) return null;
    const read = (date: string) => {
        const d = new Date(`${date}T12:00:00Z`);
        return {
            day: d.getUTCDate(),
            month: d.toLocaleString("en-GB", {
                month: "long",
                timeZone: "UTC",
            }),
        };
    };
    const a = read(first);
    const b = read(last);
    if (first === last) return `${a.day} ${a.month}`;
    return a.month === b.month
        ? `${a.day} to ${b.day} ${b.month}`
        : `${a.day} ${a.month} to ${b.day} ${b.month}`;
}

const TONE: Record<PlacesWord["tone"], string> = {
    full: "border-site-border text-site-muted border",
    filling:
        "bg-[color-mix(in_srgb,hsl(var(--site-accent))_16%,hsl(var(--site-surface)))] text-site-fg",
    open: "bg-[color-mix(in_srgb,hsl(var(--site-fg))_7%,hsl(var(--site-surface)))] text-site-fg",
};

/** A class's places as a small tag: Open, Fills fast, Full, or Done. */
function PlacesTag({ word, lit }: { word: PlacesWord; lit: boolean }) {
    return (
        <span
            className={cn(
                "inline-block w-fit whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold",
                lit ? "bg-site-accent-fg text-site-accent" : TONE[word.tone],
            )}
        >
            {word.text}
        </span>
    );
}

/** What a class shows and where it goes, with the browser's Done. */
function sessionView(session: TimetableSession, show: WeekShow) {
    const done =
        show.now !== null &&
        show.now !== undefined &&
        Date.parse(session.startAt) <= show.now;
    const act = sessionAct(session, show);
    const lit =
        !done && show.accent === true && fills(session, show.placesFrom);
    const said = placesWord(session, show.places || lit, show.placesFrom);
    // A class with room says Open (the boards); a count only when few.
    const word: PlacesWord = done
        ? { text: "Done", tone: "full" }
        : said && said.tone !== "open"
          ? said
          : { text: "Open", tone: "open" };
    const named = session.staffName?.trim();
    const trainer = show.trainer && named ? named : null;
    return {
        ...act,
        // "Join waitlist" on the week's boards; By class says "Waitlist".
        action:
            act.full && act.action && !show.waitlistWord
                ? "Join waitlist"
                : act.action,
        href: done ? undefined : act.href,
        done,
        lit,
        word,
        trainer,
    };
}

/** Book or Join waitlist, drawn inside the class's own link. */
function Action({
    view,
    small = false,
}: {
    view: ReturnType<typeof sessionView>;
    small?: boolean;
}) {
    if (!view.href || !view.action) return null;
    return (
        <span
            aria-hidden="true"
            className={cn(
                layoutButton(
                    undefined,
                    view.full ? "outline" : "fill",
                    "pointer-events-none",
                ),
                small && "min-h-10 px-4 text-[14px]",
                view.lit &&
                    "bg-site-accent-fg text-site-accent border-site-accent-fg",
            )}
        >
            {view.action}
        </span>
    );
}

/** The class as its link when it can be booked; else as words. */
function SessionLink({
    view,
    className,
    children,
}: {
    view: ReturnType<typeof sessionView>;
    className: string;
    children: React.ReactNode;
}) {
    return view.href ? (
        <a
            href={view.href}
            aria-label={view.name}
            className={cn(
                className,
                "focus-visible:ring-site-fg focus-visible:ring-offset-site-bg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
            )}
        >
            {children}
        </a>
    ) : (
        <div
            className={className}
            data-timetable-done={view.done ? "" : undefined}
        >
            {children}
        </div>
    );
}

/** A day's name over its date: "Monday" / "7 Oct". */
function DayHead({ date, big = false }: { date: string; big?: boolean }) {
    const [name, ...rest] = dayLabel(date, true).split(" ");
    return (
        <h3 className="grid gap-0.5">
            <span
                className={
                    big
                        ? "font-site-heading text-[calc(1.25rem*var(--site-heading-scale))] font-semibold leading-tight md:text-[calc(1.375rem*var(--site-heading-scale))]"
                        : "text-[15px] font-semibold"
                }
            >
                {name}
            </span>
            <span className="text-site-muted text-[14px] font-normal">
                {rest.join(" ")}
            </span>
        </h3>
    );
}

/**
 * Days side by side (boards A, D): each day a column of its classes, a
 * day with none hatched and "Closed". From the desk width; a phone takes
 * the rows.
 */
export function WeekColumns({
    days,
    week,
    show,
    closedWord = "Closed",
}: {
    days: string[];
    week: PublicTimetable;
    show: WeekShow;
    closedWord?: string;
}) {
    return (
        <div className="border-site-border bg-site-surface grid auto-cols-fr grid-flow-col overflow-hidden rounded-[var(--site-radius)] border">
            {days.map((date, i) => {
                const sessions = week.sessions.filter((s) => s.date === date);
                return (
                    <section
                        key={date}
                        aria-label={dayLabel(date, true)}
                        className={cn(
                            "border-site-border grid min-w-0 content-start",
                            i > 0 && "border-l",
                        )}
                    >
                        <div className="border-site-border border-b px-3 py-3">
                            <DayHead date={date} />
                        </div>
                        {sessions.length > 0 ? (
                            <ul className="grid content-start gap-2 p-2">
                                {sessions.map((s) => {
                                    const view = sessionView(s, show);
                                    return (
                                        <li key={`${s.serviceId}:${s.startAt}`}>
                                            <SessionLink
                                                view={view}
                                                className={cn(
                                                    "grid justify-items-start gap-1.5 rounded-[var(--site-radius)] border p-3",
                                                    view.lit
                                                        ? "bg-site-accent text-site-accent-fg border-transparent"
                                                        : "border-site-border bg-site-bg text-site-fg",
                                                    view.done &&
                                                        "text-site-muted",
                                                )}
                                            >
                                                <span className="text-[14px] font-semibold tabular-nums">
                                                    {clockWords(s.time)}
                                                </span>
                                                <span className="font-site-heading text-[calc(1.0625rem*var(--site-heading-scale))] font-semibold leading-tight [overflow-wrap:anywhere]">
                                                    {s.serviceName}
                                                </span>
                                                {view.trainer ? (
                                                    <span
                                                        className={cn(
                                                            "text-[13px] leading-snug",
                                                            view.lit
                                                                ? "text-site-accent-fg"
                                                                : "text-site-muted",
                                                        )}
                                                    >
                                                        with {view.trainer}
                                                    </span>
                                                ) : null}
                                                <PlacesTag
                                                    word={view.word}
                                                    lit={view.lit}
                                                />
                                                <Action view={view} small />
                                            </SessionLink>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <p className="text-site-muted min-h-40 bg-[repeating-linear-gradient(135deg,transparent_0_8px,hsl(var(--site-border))_8px_9px)] px-3 py-4 text-center text-[14px]">
                                {closedWord}
                            </p>
                        )}
                    </section>
                );
            })}
        </div>
    );
}

/**
 * One class as a row (boards B and C): its time (or `when`, "Tomorrow,
 * 4:00 pm"), its name and who takes it, its places and Book or Join
 * waitlist; the whole row is its link when it can be booked.
 */
export function SessionRow({
    session: s,
    show,
    when,
}: {
    session: TimetableSession;
    show: WeekShow;
    /** Said instead of the time, for a row that is not on a day's row. */
    when?: string;
}) {
    const view = sessionView(s, show);
    return (
        <SessionLink
            view={view}
            className={cn(
                "-mx-2 grid min-h-14 items-center gap-x-4 gap-y-2 rounded-[var(--site-radius)] px-2 py-1.5",
                when
                    ? "grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[11rem_minmax(0,1fr)_auto_auto]"
                    : "grid-cols-[5.5rem_minmax(0,1fr)_auto] sm:grid-cols-[6rem_minmax(0,1fr)_auto_auto]",
                view.lit && "bg-site-accent text-site-accent-fg",
                view.done && "text-site-muted",
            )}
        >
            <span
                className={cn(
                    "text-[16px] font-semibold tabular-nums",
                    when && "max-sm:col-span-2",
                )}
            >
                {when ?? clockWords(s.time)}
            </span>
            <span className="grid min-w-0 gap-0.5">
                <span
                    className={cn(
                        "font-site-heading text-[calc(1.125rem*var(--site-heading-scale))] font-semibold leading-tight [overflow-wrap:anywhere]",
                        view.done && "line-through",
                    )}
                >
                    {s.serviceName}
                </span>
                {view.trainer ? (
                    <span
                        className={cn(
                            "text-[14px]",
                            view.lit
                                ? "text-site-accent-fg"
                                : "text-site-muted",
                        )}
                    >
                        with {view.trainer}
                    </span>
                ) : null}
            </span>
            <span className={when ? undefined : "max-sm:col-start-2"}>
                <PlacesTag word={view.word} lit={view.lit} />
            </span>
            <span
                className={
                    when
                        ? "max-sm:col-span-2"
                        : "max-sm:col-start-3 max-sm:row-start-1"
                }
            >
                <Action view={view} small />
            </span>
        </SessionLink>
    );
}

/** "Now 4:10 pm" on a rule, drawn only once the browser has read its clock. */
export function NowLine({ at, timeZone }: { at: number; timeZone: string }) {
    return (
        <span
            aria-hidden="true"
            data-timetable-now=""
            className="relative flex h-[30px] items-center"
        >
            <span className="bg-site-accent absolute inset-x-0 top-1/2 h-0.5" />
            <span className="bg-site-accent text-site-accent-fg relative rounded-[var(--site-tag-radius,4px)] px-2 py-1 text-[12px] font-bold tabular-nums">
                {nowWords(at, timeZone)}
            </span>
        </span>
    );
}

/**
 * Day by day (board B): each day a row, its name and date on the left,
 * its classes beside it, a day with none "Closed". On today, once the
 * browser knows the time, a line marks now between the classes.
 */
export function WeekRows({
    days,
    week,
    show,
    closedWord = "Closed",
}: {
    days: string[];
    week: PublicTimetable;
    show: WeekShow;
    closedWord?: string;
}) {
    const now = show.now ?? null;
    const today = now === null ? null : dateOn(now, week.timezone);
    return (
        <div className="border-site-border border-t">
            {days.map((date) => {
                const sessions = week.sessions.filter((s) => s.date === date);
                const started =
                    now === null || date !== today
                        ? 0
                        : sessions.filter((s) => Date.parse(s.startAt) <= now)
                              .length;
                return (
                    <section
                        key={date}
                        aria-label={dayLabel(date, true)}
                        className="border-site-border grid gap-x-8 gap-y-3 border-b py-5 md:grid-cols-[180px_minmax(0,1fr)] md:py-6"
                    >
                        <DayHead date={date} big />
                        {sessions.length > 0 ? (
                            <ul className="grid gap-2">
                                {sessions.map((s, i) => (
                                    <li key={`${s.serviceId}:${s.startAt}`}>
                                        {now !== null &&
                                        started > 0 &&
                                        i === started ? (
                                            <NowLine
                                                at={now}
                                                timeZone={week.timezone}
                                            />
                                        ) : null}
                                        <SessionRow session={s} show={show} />
                                    </li>
                                ))}
                                {now !== null &&
                                started > 0 &&
                                started === sessions.length ? (
                                    <li>
                                        <NowLine
                                            at={now}
                                            timeZone={week.timezone}
                                        />
                                    </li>
                                ) : null}
                            </ul>
                        ) : (
                            <p className="text-site-muted self-center text-[15px]">
                                {closedWord}
                            </p>
                        )}
                    </section>
                );
            })}
        </div>
    );
}

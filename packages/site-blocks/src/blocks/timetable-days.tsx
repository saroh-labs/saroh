"use client";

import type { LookId } from "@saroh/block-contract";
import type { KeyboardEvent } from "react";
import { useId, useRef, useState } from "react";

import type { CreditFor } from "../booking-flow/api";
import { clockWords } from "../lib/clock";
import { Emphasised } from "../lib/emphasis";
import type { PublicTimetable, TimetableSession } from "../lib/timetable-read";
import { dayLabel, sessionHref } from "../lib/timetable-read";
import { cn } from "../lib/utils";
import {
    FRONT_RING,
    FRONT_TYPE,
    FRONT_WRAP,
    frontButton,
    LookEyebrow,
} from "./look-front";
import { formatDuration } from "./service-words";
import type { TimetableShow } from "./timetable-look";
import {
    actionName,
    BigTime,
    offersWaitlist,
    Places,
    usePaidWith,
    waitlistHref,
    wordsOf,
} from "./timetable-look";

/**
 * The `days` look (DEC-317, the gym boards' "This week on the floor"): the
 * week's days as a strip of tabs, the week's classes as chips that narrow
 * it, and the chosen day's classes in rows: the time set large, the class
 * and how long, who takes it (their initial in a circle), the places left,
 * and Book, or Join the waitlist for a full class. The same read and the
 * same words as every timetable look (`timetable-look.tsx`).
 *
 * The strip is a real tablist (the arrow keys move along it) and the
 * chips are toggle buttons. It opens on the first day with a class.
 * One layout on a desk and a phone: the row's columns fold on a phone.
 */
export function TimetableDays({
    content,
    look,
    title,
    lede,
    week,
    days,
    show,
    credit,
    checked = null,
}: {
    content?: unknown;
    look: LookId;
    title: string;
    lede: string | null;
    checked?: string | null;
    week: PublicTimetable;
    days: string[];
    show: TimetableShow;
    credit?: CreditFor;
}) {
    const type = FRONT_TYPE[look];
    const paidWith = usePaidWith(credit, week.sessions);
    const id = useId();
    const tabs = useRef<(HTMLButtonElement | null)[]>([]);
    const firstWithClass = Math.max(
        0,
        days.findIndex((d) => week.sessions.some((s) => s.date === d)),
    );
    const [chosen, setChosen] = useState(firstWithClass);
    const [only, setOnly] = useState<string | null>(null);
    const at = Math.min(chosen, Math.max(0, days.length - 1));
    const date = days[at];
    const classes = Array.from(
        new Map(week.sessions.map((s) => [s.serviceId, s.serviceName])),
    );
    const sessions = week.sessions.filter(
        (s) => s.date === date && (only === null || s.serviceId === only),
    );

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        const step =
            event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        const to =
            event.key === "Home"
                ? 0
                : event.key === "End"
                  ? days.length - 1
                  : step !== 0
                    ? (at + step + days.length) % days.length
                    : null;
        if (to === null) return;
        event.preventDefault();
        setChosen(to);
        tabs.current[to]?.focus();
    }

    const chip = (on: boolean) =>
        cn(
            "rounded-site-s inline-flex min-h-9 cursor-pointer items-center border px-3.5 text-[12px] font-bold uppercase tracking-[0.06em] transition-colors duration-[var(--site-motion-base,140ms)] coarse:min-h-11",
            on
                ? "border-site-fg bg-site-fg text-site-bg"
                : "border-site-fg/40 text-site-fg hover:border-site-fg",
            FRONT_RING,
        );

    return (
        <section
            data-site-look-timetable={look}
            data-timetable-days=""
            className="text-site-fg w-full py-[var(--site-section-padding)]"
        >
            <div className={FRONT_WRAP}>
                <div className="grid gap-x-16 gap-y-3 pb-8 min-[1000px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] min-[1000px]:items-end">
                    <div className="grid gap-3">
                        <LookEyebrow content={content} look={look} />
                        <h2 data-site-title="" className={type.h2}>
                            <Emphasised text={title} />
                        </h2>
                    </div>
                    <div className="grid gap-1">
                        {lede ? (
                            <p className="text-site-body max-w-[60ch] text-[16px] leading-relaxed">
                                {lede}
                            </p>
                        ) : null}
                        <p
                            data-timetable-checked=""
                            className="text-site-muted min-h-[20px] text-[13px] tabular-nums"
                        >
                            {checked ?? ""}
                        </p>
                    </div>
                </div>

                <div
                    role="tablist"
                    aria-label="Day"
                    onKeyDown={onKeyDown}
                    className="grid grid-cols-7 gap-1.5 min-[700px]:gap-2"
                >
                    {days.map((d, i) => {
                        const [name = d, day = ""] = dayLabel(d).split(" ");
                        const on = i === at;
                        return (
                            <button
                                key={d}
                                ref={(el) => {
                                    tabs.current[i] = el;
                                }}
                                type="button"
                                role="tab"
                                id={`${id}-tab-${i}`}
                                aria-selected={on}
                                aria-controls={`${id}-panel`}
                                aria-label={dayLabel(d, true)}
                                tabIndex={on ? 0 : -1}
                                onClick={() => setChosen(i)}
                                data-day-tab=""
                                className={cn(
                                    "rounded-site-s grid min-h-[56px] min-w-0 cursor-pointer content-center justify-items-center gap-0.5 border px-1 py-2 transition-colors duration-[var(--site-motion-base,140ms)] min-[700px]:flex min-[700px]:min-h-[52px] min-[700px]:items-center min-[700px]:justify-center min-[700px]:gap-2.5",
                                    on
                                        ? "border-site-fg bg-site-fg text-site-bg"
                                        : "border-site-fg/40 text-site-fg hover:border-site-fg",
                                    FRONT_RING,
                                )}
                            >
                                <span className="text-[12px] font-bold uppercase tracking-[0.06em]">
                                    {name}
                                </span>
                                <span className="font-site-heading text-[22px] tabular-nums leading-none min-[700px]:text-[26px]">
                                    {day}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {classes.length > 1 ? (
                    <div
                        role="group"
                        aria-label="Classes to show"
                        className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 py-1 min-[700px]:flex-wrap min-[700px]:overflow-visible [&>*]:shrink-0"
                    >
                        <button
                            type="button"
                            aria-pressed={only === null}
                            onClick={() => setOnly(null)}
                            className={chip(only === null)}
                        >
                            All
                        </button>
                        {classes.map(([serviceId, name]) => (
                            <button
                                key={serviceId}
                                type="button"
                                aria-pressed={only === serviceId}
                                onClick={() =>
                                    setOnly(
                                        only === serviceId ? null : serviceId,
                                    )
                                }
                                className={chip(only === serviceId)}
                            >
                                {name}
                            </button>
                        ))}
                    </div>
                ) : null}

                <div
                    role="tabpanel"
                    id={`${id}-panel`}
                    aria-labelledby={`${id}-tab-${at}`}
                    className="mt-6"
                >
                    {sessions.length > 0 ? (
                        <ul className="border-site-fg/30 border-t">
                            {sessions.map((s) => (
                                <li key={`${s.serviceId}:${s.startAt}`}>
                                    <DayRow
                                        look={look}
                                        session={s}
                                        show={show}
                                        paidWith={paidWith[s.serviceId]}
                                    />
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="border-site-fg/30 text-site-muted border-t py-6 text-[15px]">
                            {only === null
                                ? "No classes on this day."
                                : "None of that class on this day."}
                        </p>
                    )}
                </div>
            </div>
        </section>
    );
}

/** One class: the time large, the class, the coach, the places, Book. */
function DayRow({
    look,
    session,
    show,
    paidWith,
}: {
    look: LookId;
    session: TimetableSession;
    show: TimetableShow;
    paidWith?: string;
}) {
    const words = wordsOf(session, show, paidWith);
    return (
        <div
            data-timetable-row=""
            className="border-site-fg/30 grid grid-cols-[88px_minmax(0,1fr)] items-center gap-x-4 gap-y-2 border-b py-4 min-[700px]:grid-cols-[150px_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] min-[700px]:gap-x-6 min-[700px]:py-5"
        >
            <BigTime
                look={look}
                time={session.time}
                className="row-span-3 self-start text-[34px] min-[700px]:row-span-1 min-[700px]:self-center min-[700px]:text-[48px]"
            />
            <span className="grid min-w-0 gap-0.5">
                <span
                    data-row-class=""
                    className="font-site-heading text-site-fg text-[19px] leading-tight [overflow-wrap:anywhere] min-[700px]:text-[22px]"
                >
                    {session.serviceName}
                </span>
                <span className="text-site-muted text-[13px]">
                    {[formatDuration(session.durationMinutes), words.price]
                        .filter(Boolean)
                        .join(" · ")}
                </span>
            </span>
            {words.who ? (
                <span className="text-site-body flex min-w-0 items-center gap-2 text-[14px]">
                    <span
                        aria-hidden
                        className="bg-site-fg text-site-bg grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold"
                    >
                        {words.who.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 truncate">{words.who}</span>
                </span>
            ) : (
                <span className="max-[699px]:hidden" />
            )}
            <Places line={words.places} look={look} />
            <DayAction look={look} session={session} show={show} />
        </div>
    );
}

/** Book filled, as the boards draw it; a full class's waitlist outlined. */
function DayAction({
    look,
    session,
    show,
}: {
    look: LookId;
    session: TimetableSession;
    show: TimetableShow;
}) {
    if (!show.bookHref) return null;
    const when = `${dayLabel(session.date, true)} at ${clockWords(session.time)}`;
    // A phone's Book runs the row's width under it, as the boards draw it.
    const place =
        "col-span-2 w-full min-[700px]:col-span-1 min-[700px]:w-auto min-[700px]:justify-self-end";
    if (session.placesLeft <= 0) {
        if (!offersWaitlist(session, show)) return null;
        return (
            <a
                href={waitlistHref(show.bookHref, session)}
                aria-label={actionName(
                    show.waitlistWord,
                    "Join the waitlist: ",
                    `${session.serviceName}, ${when}`,
                )}
                className={frontButton(look, "outline", cn("px-5", place))}
            >
                {show.waitlistWord ?? "Join the waitlist"}
            </a>
        );
    }
    return (
        <a
            href={sessionHref(show.bookHref, session)}
            aria-label={actionName(
                show.bookWord,
                "Book ",
                `${session.serviceName}, ${when}`,
            )}
            className={frontButton(look, "fill", cn("px-6", place))}
        >
            {show.bookWord ?? "Book"}
        </a>
    );
}

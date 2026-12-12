"use client";

import { useState } from "react";

import { timeWords } from "../lib/clock";
import { dayLabel } from "../lib/timetable-read";
import { cn } from "../lib/utils";
import type { BookingLayoutProps } from "./booking-layout";
import {
    BookingLayoutState,
    dayWord,
    firstOpen,
    TIME_PILL,
    wordOr,
} from "./booking-layout";
import { BeforeYouBook } from "./booking-next-open";
import { LAYOUT_SECTION, layoutButton, layoutH2 } from "./layout-kit";

/**
 * Book's `picker` layout (5 Dec board FTB-BookingBlock C): one card, pick
 * a day from the week, then a time; "Next: your details" opens the booking
 * page at that day and time, where the visitor says who they are and how
 * they pay. Nothing is held or paid here. Next waits for a time.
 */
export function BookingPicker(props: BookingLayoutProps) {
    const { look, title, description, beforeYouBook, state, words } = props;
    const all = state.kind === "ready" ? state.days : [];
    const first = firstOpen(all);
    // The week from the first open day, so an open one is always in it.
    const from = first ? all.indexOf(first.day) : 0;
    const days = all.slice(from, from + 7);
    const [pickedDay, setPickedDay] = useState<string | null>(null);
    const [pickedTime, setPickedTime] = useState<string | null>(null);
    const day =
        days.find((d) => d.date === pickedDay && d.starts.length > 0) ??
        first?.day;
    const zone = state.kind === "ready" ? state.zone : "UTC";
    const slot = day?.starts.find((s) => s.startAt === pickedTime);
    const at = day && slot ? props.timeHref(day.date, slot) : undefined;
    // The booking page opens at Your details: the time is chosen here.
    const next = at ? `${at}&step=details` : undefined;
    return (
        <section
            data-booking-picker=""
            className={cn(LAYOUT_SECTION, "text-site-fg max-w-4xl")}
        >
            <div className="grid gap-3">
                {title ? (
                    <h2 data-site-title="" className={layoutH2(look)}>
                        {title}
                    </h2>
                ) : null}
                {description ? (
                    <p className="text-site-body text-[17px] leading-relaxed">
                        {description}
                    </p>
                ) : null}
                {beforeYouBook ? <BeforeYouBook text={beforeYouBook} /> : null}
            </div>
            <div className="border-site-border mt-8 grid gap-7 rounded-[calc(var(--site-radius)*1.4)] border p-5 min-[700px]:p-8">
                <BookingLayoutState {...props} />
                {day ? (
                    <>
                        <div className="grid gap-3">
                            <p className="text-site-muted text-[15px] font-semibold">
                                {wordOr(words, "pickDayLabel", "Pick a day")}
                            </p>
                            <ul className="grid grid-cols-4 gap-1.5 min-[480px]:grid-cols-7">
                                {days.map((d) => {
                                    const open = d.starts.length > 0;
                                    const on = d.date === day.date;
                                    const [name, n] = dayLabel(d.date).split(
                                        " ",
                                    );
                                    const word = dayWord(d);
                                    const cell =
                                        "grid min-h-16 w-full justify-items-center gap-0.5 rounded-[calc(var(--site-radius)*1.4)] border px-1 py-2 text-[13px]";
                                    const body = (
                                        <>
                                            <span>{name}</span>
                                            <b className="text-[17px] font-semibold tabular-nums">
                                                {n}
                                            </b>
                                            <span>{word}</span>
                                        </>
                                    );
                                    return (
                                        <li key={d.date}>
                                            {open ? (
                                                <button
                                                    type="button"
                                                    aria-pressed={on}
                                                    aria-label={`${dayLabel(d.date, true)}, ${word}`}
                                                    onClick={() => {
                                                        setPickedDay(d.date);
                                                        setPickedTime(null);
                                                    }}
                                                    className={cn(
                                                        cell,
                                                        "focus-visible:ring-site-fg focus-visible:ring-offset-site-bg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
                                                        on
                                                            ? "bg-site-accent border-site-accent text-site-accent-fg"
                                                            : "border-site-border bg-site-bg hover:border-site-fg",
                                                    )}
                                                >
                                                    {body}
                                                </button>
                                            ) : (
                                                <span
                                                    aria-label={`${dayLabel(d.date, true)}, ${word}`}
                                                    className={cn(
                                                        cell,
                                                        "border-site-border text-site-muted border-dashed",
                                                    )}
                                                >
                                                    {body}
                                                </span>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                        <div className="grid gap-3">
                            <p className="text-site-muted text-[15px] font-semibold">
                                {`${wordOr(words, "pickTimeLabel", "Pick a time on")} `}
                                {dayLabel(day.date, true)}
                            </p>
                            <p className="flex flex-wrap gap-2">
                                {day.starts.map((s) => {
                                    const on = s.startAt === pickedTime;
                                    return (
                                        <button
                                            key={s.startAt}
                                            type="button"
                                            aria-pressed={on}
                                            onClick={() =>
                                                setPickedTime(s.startAt)
                                            }
                                            className={cn(
                                                TIME_PILL,
                                                on &&
                                                    "bg-site-accent border-site-accent text-site-accent-fg",
                                            )}
                                        >
                                            {timeWords(s.startAt, zone)}
                                        </button>
                                    );
                                })}
                            </p>
                        </div>
                        <div className="border-site-border flex flex-wrap items-center justify-between gap-4 border-t pt-6">
                            <span className="text-site-muted text-[15px]">
                                {next
                                    ? "Your details on the next page."
                                    : "Pick a time to go on."}
                            </span>
                            <a
                                href={next}
                                aria-disabled={next ? undefined : true}
                                data-booking-next=""
                                className={layoutButton(
                                    look,
                                    "fill",
                                    cn(!next && "pointer-events-none"),
                                )}
                            >
                                {wordOr(
                                    words,
                                    "nextLabel",
                                    "Next: your details",
                                )}
                            </a>
                        </div>
                    </>
                ) : null}
            </div>
        </section>
    );
}

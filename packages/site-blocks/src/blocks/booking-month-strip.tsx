"use client";

import { useState } from "react";

import { groupStarts } from "../booking-flow/model";
import { timeWords } from "../lib/clock";
import { dayLabel } from "../lib/timetable-read";
import { cn } from "../lib/utils";
import type { BookingLayoutProps } from "./booking-layout";
import {
    BookingLayoutState,
    BookingMeta,
    dayWord,
    firstOpen,
    TIME_PILL,
    whenWords,
    wordOr,
} from "./booking-layout";
import { BeforeYouBook } from "./booking-next-open";
import { LAYOUT_SECTION, layoutButton, layoutH2 } from "./layout-kit";

/** "December 2026" for a `YYYY-MM-DD`, or "" for a date that isn't one. */
function monthOf(date: string): string {
    const d = new Date(`${date}T12:00:00Z`);
    return Number.isNaN(d.getTime())
        ? ""
        : new Intl.DateTimeFormat("en-GB", {
              month: "long",
              year: "numeric",
              timeZone: "UTC",
          }).format(d);
}

/**
 * Book's `monthStrip` layout (5 Dec board FTB-BookingBlock B): the two
 * weeks as day tiles, each saying how many times are open (or Closed,
 * Full, No times), and the chosen day's times split Morning, Afternoon
 * and Evening. A time is a link into the booking page at that day and
 * time; See every time opens it for the service. Tiles scroll sideways on
 * a phone. For a business with many times a day. Under the heading, the
 * service's length and price; across from them, the month and the span
 * ("December 2026, next two weeks", the span the merchant's words).
 */
export function BookingMonthStrip(props: BookingLayoutProps) {
    const {
        look,
        title,
        description,
        beforeYouBook,
        state,
        bookUrl,
        words,
        service,
    } = props;
    const days = state.kind === "ready" ? state.days : [];
    const month = days[0] ? monthOf(days[0].date) : "";
    const first = firstOpen(days);
    const [picked, setPicked] = useState<string | null>(null);
    const chosen =
        days.find((d) => d.date === picked && d.starts.length > 0) ??
        first?.day;
    const zone = state.kind === "ready" ? state.zone : "UTC";
    const fromToday = state.kind === "ready" && state.fromToday;
    return (
        <section
            data-booking-month-strip=""
            className={cn(LAYOUT_SECTION, "text-site-fg grid gap-8")}
        >
            <div className="grid gap-3">
                {title ? (
                    <h2 data-site-title="" className={layoutH2(look)}>
                        {title}
                    </h2>
                ) : null}
                <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
                    <BookingMeta service={service} look={look} />
                    {chosen && month ? (
                        <p
                            data-booking-range=""
                            className="text-site-muted ml-auto text-[14px]"
                        >
                            {`${month}, ${wordOr(words, "rangeLabel", "next two weeks")}`}
                        </p>
                    ) : null}
                </div>
                {description ? (
                    <p className="text-site-body max-w-[60ch] text-[17px] leading-relaxed">
                        {description}
                    </p>
                ) : null}
                {beforeYouBook ? <BeforeYouBook text={beforeYouBook} /> : null}
            </div>
            <BookingLayoutState {...props} />
            {chosen ? (
                <>
                    <ul
                        aria-label={wordOr(words, "pickDayLabel", "Pick a day")}
                        className="-mx-0.5 flex gap-2 overflow-x-auto p-0.5 [scrollbar-width:none]"
                    >
                        {days.map((day) => {
                            const [name, n] = dayLabel(day.date).split(" ");
                            const open = day.starts.length > 0;
                            const on = day.date === chosen.date;
                            const word = dayWord(day);
                            const body = (
                                <>
                                    <span
                                        className={cn(
                                            "text-[13px]",
                                            on
                                                ? "text-site-accent-fg"
                                                : "text-site-muted",
                                        )}
                                    >
                                        {whenWords(
                                            day.date,
                                            days,
                                            fromToday,
                                        ) === "today"
                                            ? "Today"
                                            : name}
                                    </span>
                                    <span className="font-site-heading text-[26px] tabular-nums leading-none">
                                        {n}
                                    </span>
                                    <span
                                        className={cn(
                                            "text-[13px] font-semibold",
                                            on
                                                ? "text-site-accent-fg"
                                                : open
                                                  ? "text-site-fg"
                                                  : "text-site-muted font-normal",
                                        )}
                                    >
                                        {word}
                                    </span>
                                </>
                            );
                            const tile =
                                "grid min-h-[96px] w-[76px] flex-none content-start justify-items-start gap-1 rounded-[calc(var(--site-radius)*1.4)] border px-3 py-3 text-left";
                            return (
                                <li key={day.date} className="flex flex-none">
                                    {open ? (
                                        <button
                                            type="button"
                                            aria-pressed={on}
                                            aria-label={`${dayLabel(day.date, true)}, ${word}`}
                                            onClick={() => setPicked(day.date)}
                                            className={cn(
                                                tile,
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
                                            aria-label={`${dayLabel(day.date, true)}, ${word}`}
                                            className={cn(
                                                tile,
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
                    <div className="border-site-border grid gap-6 rounded-[calc(var(--site-radius)*1.4)] border p-5 min-[700px]:p-8">
                        <h3 className="font-site-heading text-[22px] font-semibold">
                            {dayLabel(chosen.date, true)}
                        </h3>
                        <div className="grid gap-6 min-[700px]:grid-cols-3">
                            {groupStarts(chosen.starts, zone).map((group) => (
                                <div key={group.label} className="grid gap-3">
                                    <p className="text-site-muted text-[15px] font-semibold">
                                        {group.label}
                                    </p>
                                    <p className="flex flex-wrap gap-2">
                                        {group.starts.map((slot) => {
                                            const time = timeWords(
                                                slot.startAt,
                                                zone,
                                            );
                                            const href = props.timeHref(
                                                chosen.date,
                                                slot,
                                            );
                                            const label = `${dayLabel(chosen.date, true)} at ${time}, open`;
                                            return href ? (
                                                <a
                                                    key={slot.startAt}
                                                    href={href}
                                                    aria-label={`${wordOr(words, "bookLabel", "Book")} ${label}`}
                                                    className={TIME_PILL}
                                                >
                                                    {time}
                                                </a>
                                            ) : (
                                                <span
                                                    key={slot.startAt}
                                                    aria-label={label}
                                                    className={TIME_PILL}
                                                >
                                                    {time}
                                                </span>
                                            );
                                        })}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                    {bookUrl ? (
                        <p className="border-site-border flex flex-wrap items-center gap-4 border-t pt-6">
                            <a
                                href={bookUrl}
                                className={layoutButton(look, "outline")}
                            >
                                {wordOr(
                                    words,
                                    "allTimesLabel",
                                    "See every time",
                                )}
                            </a>
                        </p>
                    ) : null}
                </>
            ) : null}
        </section>
    );
}

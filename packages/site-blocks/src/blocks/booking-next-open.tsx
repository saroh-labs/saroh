"use client";

import type { LookId, RenderedBooking } from "@saroh/block-contract";

import { dateText } from "../booking-flow/model";
import { timeWords } from "../lib/clock";
import { dayLabel } from "../lib/timetable-read";
import { cn } from "../lib/utils";
import type { BusinessReach } from "../reach-links";
import { ReachLinks } from "../reach-links";
import { BookingMeta, dayWord } from "./booking-layout";
import { ctaClasses } from "./cta";
import { LAYOUT_SECTION, layoutButton, layoutH2, said } from "./layout-kit";
import { frontButton } from "./look-front";
import type { PublicService } from "./service-words";

/**
 * Book's `nextOpen` layout (BLOCK-MAP §3 block 10, board LCBook "Next
 * open"): the soonest three open days, each with its first times, and a
 * strip of the two weeks under them. Every time and every open day is a
 * link into the booking page at that step (booking is one route); "See
 * every time" opens it for the service. Times are Open, never "Free".
 *
 * Days come from the booking page's own read, in the browser, so the
 * cached page never says Today. A day with nothing open (closed, full, or
 * today after its last time) stays in the strip, plain and not a link.
 */

/** A free time (UTC ISO). */
export interface OpenSlot {
    startAt: string;
    endAt: string;
}

/** One day of the read: its open times; `closed` when the business is. */
export interface OpenDay {
    date: string;
    closed: boolean;
    starts: OpenSlot[];
    /**
     * The read says the day is open for this service and every time is
     * taken (the booking page's "Full"). Absent: not known (samples).
     */
    full?: boolean;
}

export type NextOpenState =
    | { kind: "loading" }
    /** `fromToday`: the read's days start today (the API's); not samples. */
    | { kind: "ready"; days: OpenDay[]; zone: string; fromToday: boolean }
    | { kind: "closed" }
    | { kind: "error" };

/** The first `count` days with a time open. */
export function nextOpenDays(days: readonly OpenDay[], count = 3): OpenDay[] {
    return days.filter((d) => d.starts.length > 0).slice(0, count);
}

const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
] as const;

function monthOf(date: string): string {
    const d = new Date(`${date}T12:00:00Z`);
    return Number.isNaN(d.getTime())
        ? ""
        : `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function dayParts(date: string): { name: string; day: string } {
    const [name = "", day = date] = dayLabel(date).split(" ");
    return { name, day };
}

const FOCUS =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-fg focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

const SLOT = cn(
    "border-site-border text-site-fg bg-site-bg hover:border-site-fg inline-flex min-h-11 min-w-[92px] cursor-pointer items-center justify-center whitespace-nowrap rounded-full border px-4 text-[16px] font-medium tabular-nums",
    FOCUS,
);

export function BookingNextOpen({
    look,
    title,
    description,
    beforeYouBook,
    state,
    onRetry,
    bookUrl,
    dayHref,
    timeHref,
    askHref,
    reach,
    words,
    service,
}: {
    /** Absent: Classic. */
    look?: LookId;
    title: string | null;
    description: string | null;
    beforeYouBook: string | null;
    state: NextOpenState;
    onRetry: () => void;
    /** The booking page for this service; absent where no site is live. */
    bookUrl?: string;
    dayHref: (date: string) => string | undefined;
    timeHref: (date: string, slot: OpenSlot) => string | undefined;
    /** The enquiry form, for "Ask us" when nothing is open. */
    askHref?: string | null;
    reach: BusinessReach | null;
    /** The section's own words (DEC-295); each absent, the board's. */
    words?: RenderedBooking;
    /** The service booked, for the meta row; null until read. */
    service?: PublicService | null;
}) {
    const second = look
        ? frontButton(look, "outline")
        : ctaClasses("secondary");
    const strip =
        state.kind === "ready" ? state.days : ([] as readonly OpenDay[]);
    const soonest = nextOpenDays(strip);
    const fromToday = state.kind === "ready" && state.fromToday;
    // The board's day label: Today, Tomorrow, else the day's own name.
    const near = (date: string): string =>
        fromToday && date === strip[0]?.date
            ? "Today"
            : fromToday && date === strip[1]?.date
              ? "Tomorrow"
              : weekdayOf(date);
    return (
        <section
            data-booking-next-open=""
            className={cn(
                LAYOUT_SECTION,
                "text-site-fg grid gap-10 min-[1000px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] min-[1000px]:items-start min-[1000px]:gap-16",
            )}
        >
            <div className="grid min-w-0 content-start gap-6">
                {title ? (
                    <h2 data-site-title="" className={layoutH2(look)}>
                        {title}
                    </h2>
                ) : null}
                {description ? (
                    <p className="text-site-body max-w-[54ch] text-[19px] leading-relaxed">
                        {description}
                    </p>
                ) : null}
                <BookingMeta service={service} look={look} />
                {beforeYouBook ? <BeforeYouBook text={beforeYouBook} /> : null}
            </div>
            <div
                className={cn(
                    "grid min-w-0 content-start gap-6 p-5 min-[480px]:p-8",
                    look === "live"
                        ? "bg-site-surface rounded-site-photo"
                        : "border-site-border bg-site-surface rounded-[var(--site-radius)] border",
                )}
            >
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <h3 className="font-site-heading text-site-fg text-[calc(1.625rem*var(--site-heading-scale))] font-semibold leading-tight">
                        {said(words?.nextOpenLabel) ?? "Next open"}
                    </h3>
                    {soonest.length > 0 ? (
                        <span className="text-site-muted text-[14px]">
                            {said(words?.openNote) ??
                                "Every time shown is open"}
                        </span>
                    ) : null}
                </div>
                {state.kind === "loading" ? (
                    <p
                        role="status"
                        className="text-site-muted min-h-[120px] text-[15px]"
                    >
                        Checking open times…
                    </p>
                ) : state.kind === "error" ? (
                    <div role="alert" className="grid gap-3 text-[15px]">
                        <p className="text-site-body">
                            <b className="text-site-fg font-semibold">
                                Open times didn&apos;t load.
                            </b>{" "}
                            Booking still works on the booking page.
                        </p>
                        <div className="flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                onClick={onRetry}
                                className={second}
                            >
                                Try again
                            </button>
                            {bookUrl ? (
                                <a
                                    href={bookUrl}
                                    className="text-site-fg inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                                >
                                    Booking page
                                </a>
                            ) : null}
                        </div>
                    </div>
                ) : state.kind === "closed" ? (
                    <div className="grid gap-1 text-[15px]">
                        <p className="text-site-body">
                            Online booking isn&apos;t open right now. Please get
                            in touch to book.
                        </p>
                        <ReachLinks reach={reach} />
                    </div>
                ) : soonest.length === 0 ? (
                    <div data-booking-none="" className="grid gap-3">
                        <p className="font-site-heading text-site-fg text-[22px] leading-tight">
                            No open times in the next two weeks
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                            {askHref ? (
                                <a
                                    href={askHref}
                                    className={layoutButton(look, "fill")}
                                >
                                    Ask us
                                </a>
                            ) : null}
                            <ReachLinks reach={reach} />
                        </div>
                    </div>
                ) : (
                    <>
                        <ul>
                            {soonest.map((day) => (
                                <li
                                    key={day.date}
                                    className="border-site-border grid gap-3 border-t py-5 min-[480px]:grid-cols-[132px_minmax(0,1fr)] min-[480px]:items-start min-[480px]:gap-4"
                                >
                                    <span>
                                        <b className="text-site-fg block text-[17px] font-semibold">
                                            {near(day.date)}
                                        </b>
                                        <small className="text-site-muted text-[15px]">
                                            {dateText(day.date, true)}
                                        </small>
                                    </span>
                                    <span className="flex flex-wrap gap-2">
                                        {day.starts.slice(0, 4).map((slot) => {
                                            const time = timeWords(
                                                slot.startAt,
                                                state.zone,
                                            );
                                            const href = timeHref(
                                                day.date,
                                                slot,
                                            );
                                            const label = `${dateText(day.date, true)} at ${time}, open`;
                                            return href ? (
                                                <a
                                                    key={slot.startAt}
                                                    href={href}
                                                    aria-label={`Book ${label}`}
                                                    className={SLOT}
                                                >
                                                    {time}
                                                </a>
                                            ) : (
                                                <span
                                                    key={slot.startAt}
                                                    aria-label={label}
                                                    className={SLOT}
                                                >
                                                    {time}
                                                </span>
                                            );
                                        })}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <MonthStrip
                            days={strip}
                            dayHref={dayHref}
                            fromToday={fromToday}
                        />
                    </>
                )}
                {state.kind === "closed" || !bookUrl ? null : (
                    <a
                        href={bookUrl}
                        className={layoutButton(
                            look,
                            "fill",
                            "w-full justify-center",
                        )}
                    >
                        {said(words?.allTimesLabel) ?? "See every time"}
                    </a>
                )}
            </div>
        </section>
    );
}

/** "Tuesday", for an open day after tomorrow. */
function weekdayOf(date: string): string {
    const d = new Date(`${date}T12:00:00Z`);
    return Number.isNaN(d.getTime())
        ? ""
        : new Intl.DateTimeFormat("en-GB", {
              weekday: "long",
              timeZone: "UTC",
          }).format(d);
}

/** The owner's "Before you book" words, over the times (R9). */
export function BeforeYouBook({ text }: { text: string }) {
    return (
        <p
            data-before-you-book=""
            className="border-site-accent bg-site-surface text-site-body rounded-r-[var(--site-radius)] border-l-[3px] px-5 py-4 text-[16px] leading-relaxed"
        >
            <b className="text-site-fg font-semibold">Before you book:</b>{" "}
            {text}
        </p>
    );
}

/**
 * The two weeks, seven days a row (four on a phone): each day its name,
 * its date and its word, "3 times", Closed or Full, so the cells say what
 * the dots used to. Open days link to that day.
 */
function MonthStrip({
    days,
    dayHref,
    fromToday,
}: {
    days: readonly OpenDay[];
    dayHref: (date: string) => string | undefined;
    fromToday: boolean;
}) {
    if (days.length === 0) return null;
    const first = days[0];
    return (
        <div className="grid gap-3">
            <p className="text-site-muted text-[15px] font-semibold">
                {monthOf(first.date)}
            </p>
            <ul
                aria-label="Pick a day"
                className="grid grid-cols-4 gap-1.5 min-[480px]:grid-cols-7"
            >
                {days.map((day, i) => {
                    const { name, day: n } = dayParts(day.date);
                    const open = day.starts.length > 0;
                    const href = open ? dayHref(day.date) : undefined;
                    const word = dayWord(day);
                    const label = `${dateText(day.date, true)}, ${word.toLowerCase()}`;
                    const body = (
                        <>
                            <span className="text-[14px]">
                                {fromToday && i === 0 ? "Today" : name}
                            </span>
                            <b className="text-[18px] font-semibold tabular-nums">
                                {n}
                            </b>
                            <span
                                className={cn(
                                    "text-[13px]",
                                    open
                                        ? "text-site-accent-text"
                                        : "text-site-muted",
                                )}
                            >
                                {word}
                            </span>
                        </>
                    );
                    const cell =
                        "grid min-h-[72px] min-w-0 content-center justify-items-center gap-0.5 rounded-[var(--site-radius)] border px-1 py-2.5";
                    return (
                        <li key={day.date} className="min-w-0">
                            {href ? (
                                <a
                                    href={href}
                                    aria-label={label}
                                    data-day-open=""
                                    className={cn(
                                        cell,
                                        "border-site-border bg-site-bg text-site-fg hover:border-site-fg",
                                        FOCUS,
                                    )}
                                >
                                    {body}
                                </a>
                            ) : (
                                <span
                                    aria-label={label}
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
    );
}

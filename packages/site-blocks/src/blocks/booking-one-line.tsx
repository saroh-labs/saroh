"use client";

import { timeWords } from "../lib/clock";
import { cn } from "../lib/utils";
import type { BookingLayoutProps } from "./booking-layout";
import {
    BookingLayoutState,
    firstOpen,
    whenWords,
    wordOr,
} from "./booking-layout";
import { LAYOUT_SECTION, layoutButton, layoutH2 } from "./layout-kit";

/**
 * Book's `oneLine` layout (5 Dec board FTB-BookingBlock E): one fact and
 * one button. The section's title in a small line, "Next open: today at
 * 4:00 pm" as the heading, Book at that time and See every time. On a
 * phone the buttons go under the words.
 */
export function BookingOneLine(props: BookingLayoutProps) {
    const { look, title, state, bookUrl, words } = props;
    const bookWord = wordOr(words, "bookLabel", "Book");
    const first = state.kind === "ready" ? firstOpen(state.days) : null;
    const zone = state.kind === "ready" ? state.zone : "UTC";
    const time = first ? timeWords(first.slot.startAt, zone) : null;
    const when =
        first && state.kind === "ready"
            ? whenWords(first.day.date, state.days, state.fromToday)
            : null;
    const book = first ? props.timeHref(first.day.date, first.slot) : undefined;
    return (
        <section data-booking-one-line="" className={LAYOUT_SECTION}>
            <div className="border-site-border bg-site-surface text-site-fg grid gap-6 rounded-[calc(var(--site-radius)*1.4)] border p-6 min-[900px]:grid-cols-[minmax(0,1fr)_auto] min-[900px]:items-center min-[900px]:gap-8 min-[900px]:px-12 min-[900px]:py-10">
                <div className="grid min-w-0 gap-2">
                    {title ? (
                        <p className="text-site-muted text-[15px]">{title}</p>
                    ) : null}
                    {when && time ? (
                        <h2 data-site-title="" className={layoutH2(look)}>
                            {`${wordOr(words, "nextOpenLabel", "Next open")}: `}
                            {when} at {time}
                        </h2>
                    ) : null}
                    <BookingLayoutState {...props} />
                </div>
                {when && time ? (
                    <p className="flex flex-wrap items-center gap-4">
                        {bookUrl ? (
                            <a
                                href={bookUrl}
                                className="text-site-fg inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                            >
                                {wordOr(
                                    words,
                                    "allTimesLabel",
                                    "See every time",
                                )}
                            </a>
                        ) : null}
                        <a
                            href={book}
                            aria-disabled={book ? undefined : true}
                            aria-label={`${bookWord} ${when} at ${time}`}
                            className={layoutButton(
                                look,
                                "fill",
                                cn(!book && "pointer-events-none"),
                            )}
                        >
                            {`${bookWord} `}
                            {time}
                        </a>
                    </p>
                ) : null}
            </div>
        </section>
    );
}

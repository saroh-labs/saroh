"use client";

import type { ComponentProps } from "react";
import { useEffect, useState } from "react";

import type { LookId, RenderedBooking } from "@saroh/block-contract";

import { dateText } from "../booking-flow/model";
import { cn } from "../lib/utils";
import { LookIcon } from "../look-icons";
import type { BookingNextOpen, OpenDay, OpenSlot } from "./booking-next-open";
import { nextOpenDays } from "./booking-next-open";
import { AskRow, layoutButton, said } from "./layout-kit";
import type { PublicService } from "./service-words";
import {
    formatDuration,
    isPublicService,
    servicePriceWords,
} from "./service-words";

/**
 * What the 5 Dec booking layouts (U6: Month strip, Picker, Photo, One
 * line) share with Next open: the same props, the same days read, and the
 * same states. Every layout hands off to the one booking route with the
 * service, and the day and time where it picks them; none books or takes
 * payment itself.
 */
export type BookingLayoutProps = ComponentProps<typeof BookingNextOpen> & {
    /** The section's own words (5 Dec); each absent, the layout's default. */
    words?: RenderedBooking;
    /**
     * The service booked, for the meta row's length and price (boards
     * FTB-BookingBlock B and D). Null until read, or when it can't be.
     */
    service?: PublicService | null;
};

/**
 * The booked service as the public services read gives it, for the layouts
 * that draw its length and price. Only read when `wanted`, once, and never
 * for a given sample; a failed read draws no meta row, never an error.
 */
export function useBookingService({
    apiUrl,
    siteId,
    serviceId,
    given,
    wanted,
}: {
    apiUrl: string;
    siteId?: string | null;
    serviceId?: string;
    given?: PublicService;
    wanted: boolean;
}): PublicService | null {
    const [read, setRead] = useState<PublicService | null>(null);
    const ask = wanted && !given && typeof siteId === "string" && !!serviceId;
    useEffect(() => {
        if (!ask || !serviceId || typeof siteId !== "string") return;
        let active = true;
        fetch(
            `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/services?ids=${encodeURIComponent(serviceId)}`,
            { headers: { accept: "application/json" } },
        )
            .then((res) => (res.ok ? res.json() : null))
            .then((body: unknown) => {
                const found = Array.isArray(body)
                    ? body.find(
                          (s): s is PublicService =>
                              isPublicService(s) && s.id === serviceId,
                      )
                    : undefined;
                if (active) setRead(found ?? null);
            })
            // The meta row is extra: without it the times still book.
            .catch(() => undefined);
        return () => {
            active = false;
        };
    }, [ask, apiUrl, siteId, serviceId]);
    if (!wanted) return null;
    return given ?? read;
}

/**
 * The service's length, with a clock, and its price, under a booking
 * layout's heading. Nothing until the service is known.
 */
export function BookingMeta({
    service,
    look,
}: {
    service: PublicService | null | undefined;
    look?: LookId;
}) {
    if (!service) return null;
    const price = servicePriceWords(service);
    return (
        <p
            data-booking-meta=""
            className="text-site-body flex flex-wrap items-center gap-x-6 gap-y-1 text-[15px]"
        >
            {service.durationMinutes > 0 ? (
                <span className="inline-flex items-center gap-2">
                    <LookIcon name="clock" look={look} size={18} />
                    {formatDuration(service.durationMinutes)}
                </span>
            ) : null}
            {price ? <span className="tabular-nums">{price}</span> : null}
        </p>
    );
}

/**
 * A day's word under its date: "3 times", or Closed (the business is),
 * Full (open, every time taken), or No times (open, nobody takes this
 * service then, or a read that cannot tell), as the booking page's own
 * day buttons say (`dayCountLabel`, UX-054).
 */
export function dayWord(day: OpenDay): string {
    const n = day.starts.length;
    if (n > 0) return `${n} ${n === 1 ? "time" : "times"}`;
    if (day.closed) return "Closed";
    return day.full ? "Full" : "No times";
}

/** "today", "tomorrow" (only on the API's own read), or "Sat 5 Dec". */
export function whenWords(
    date: string,
    days: readonly OpenDay[],
    fromToday: boolean,
): string {
    if (fromToday && date === days[0]?.date) return "today";
    if (fromToday && date === days[1]?.date) return "tomorrow";
    return dateText(date, true);
}

/** The soonest open time, with its day; null when nothing is open. */
export function firstOpen(
    days: readonly OpenDay[],
): { day: OpenDay; slot: OpenSlot } | null {
    const open = nextOpenDays(days, 1);
    if (open.length === 0) return null;
    // An open day has a time: `nextOpenDays` keeps only those.
    return { day: open[0], slot: open[0].starts[0] };
}

/** The section's word for a part, or the layout's own. */
export function wordOr(
    words: RenderedBooking | undefined,
    key:
        | "nextOpenLabel"
        | "bookLabel"
        | "allTimesLabel"
        | "pickDayLabel"
        | "pickTimeLabel"
        | "nextLabel"
        | "rangeLabel",
    fallback: string,
): string {
    return said(words?.[key]) ?? fallback;
}

/** A time as a 44px pill. */
export const TIME_PILL =
    "border-site-border text-site-fg bg-site-bg hover:border-site-fg inline-flex min-h-11 cursor-pointer items-center whitespace-nowrap rounded-full border px-4 text-[15px] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-fg focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

/**
 * Every state but "here are the times", in the layouts' words: loading
 * (shapes, no spinner), the read failed, booking off, nothing open. Null
 * while there is a time to offer, so the layout draws its own.
 */
export function BookingLayoutState({
    state,
    onRetry,
    bookUrl,
    reach,
    askHref,
    look,
    words,
    className,
}: Pick<
    BookingLayoutProps,
    "state" | "onRetry" | "bookUrl" | "reach" | "askHref" | "look" | "words"
> & { className?: string }) {
    const box = cn("grid content-start gap-3 text-[15px]", className);
    const big = "font-site-heading text-site-fg text-[22px] leading-tight";
    if (state.kind === "loading") {
        return (
            <div aria-busy="true" className={box}>
                <span className="sr-only">Checking open times…</span>
                {[0, 1].map((row) => (
                    <div key={row} aria-hidden="true" className="grid gap-2.5">
                        <span className="bg-site-surface h-4 w-2/5 rounded-full" />
                        <span className="flex gap-2">
                            {[0, 1, 2].map((pill) => (
                                <span
                                    key={pill}
                                    className="bg-site-surface h-11 w-24 rounded-full"
                                />
                            ))}
                        </span>
                    </div>
                ))}
            </div>
        );
    }
    if (state.kind === "error") {
        return (
            <div role="alert" className={box}>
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
                        className={layoutButton(look, "outline")}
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
        );
    }
    if (state.kind === "closed") {
        return (
            <div data-booking-off="" className={box}>
                <p className={big}>Online booking is closed right now</p>
                <p className="text-site-body">Call or message us to book.</p>
                <AskRow reach={reach} look={look} labels={words} />
            </div>
        );
    }
    if (firstOpen(state.days)) return null;
    return (
        <div data-booking-none="" className={box}>
            <p className={big}>No open times in the next two weeks</p>
            <p className="text-site-body">
                Ask us and we&apos;ll find you a time.
            </p>
            <AskRow
                reach={reach}
                askHref={askHref}
                look={look}
                labels={words}
            />
        </div>
    );
}

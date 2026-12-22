"use client";

import type { RenderedTimetable } from "@saroh/block-contract";
import { useState } from "react";

import {
    placesLine,
    usePaidWith,
    waitlistHref,
} from "../../blocks/timetable-look";
import type { CreditFor } from "../../booking-flow/api";
import { EditableText } from "../../editable-text";
import type {
    PublicTimetable,
    TimetableSession,
} from "../../lib/timetable-read";
import {
    isPublicTimetable,
    placesFromOf,
    sessionHref,
    timetableQuery,
} from "../../lib/timetable-read";
import { showsCount } from "../../live/live-state";
import { refreshLiveRead, useLiveRead } from "../../live/use-live-read";
import { SiteLink } from "../../site-link";
import { said } from "../ironworks/parts";
import { Arrow, Eyebrow, Tick, Words, eyebrowOf } from "./parts";

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** "Tue" and "13" for a date; "Today" for the business's own today. */
export function dayWords(
    date: string,
    today?: string,
): { day: string; num: string } {
    const d = new Date(`${date}T12:00:00Z`);
    return {
        day: date === today ? "Today" : (WEEKDAY[d.getUTCDay()] ?? ""),
        num: String(d.getUTCDate()),
    };
}

/** Today's date (`YYYY-MM-DD`) on the business's clock. */
function todayIn(timezone: string, now: Date): string | undefined {
    try {
        return new Intl.DateTimeFormat("en-CA", {
            timeZone: timezone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).format(now);
    } catch {
        return undefined;
    }
}

function parse(body: unknown): PublicTimetable | undefined {
    return isPublicTimetable(body) ? body : undefined;
}

/**
 * Club's week (board 4, "The timetable."): the days as quiet underlined
 * words beside the heading, the classes as a second row of them, then a
 * ruled row a class: the time large in the serif, what and how long, the
 * coach, the places, and Book, or the waitlist when it is full. Read live
 * as every look's week is (places only while the answer is fresh), or
 * given in a render.
 */
export function ClubTimetable({
    content,
    timetable,
    siteId,
    apiUrl,
    bookHref,
    credit,
    now,
}: {
    content: RenderedTimetable;
    timetable?: PublicTimetable;
    siteId?: string | null;
    apiUrl: string;
    bookHref?: string;
    credit?: CreditFor;
    now?: Date;
}) {
    const url =
        !timetable && typeof siteId === "string"
            ? `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/timetable${timetableQuery(content.serviceIds)}`
            : null;
    const read = useLiveRead(url, parse);
    const week = timetable ?? read.data;
    const title = said(content.title) ?? "This week";
    const frame = (body: React.ReactNode, days?: React.ReactNode) => (
        <section className="cl cl-s cl-tt" aria-label="Timetable">
            <Eyebrow>{eyebrowOf(content)}</Eyebrow>
            <div className="cl-head cl-tt-head">
                <h2 className="cl-h2">
                    <Words field="title">{title}</Words>
                </h2>
                {days}
            </div>
            {said(content.intro) ? (
                <p className="cl-tt-intro">
                    <EditableText field="intro">
                        {content.intro ?? ""}
                    </EditableText>
                </p>
            ) : null}
            {body}
        </section>
    );
    if (siteId === null && !timetable) return null;
    if (!week) {
        if (siteId === undefined) {
            return frame(
                <p className="cl-note">
                    Your week of classes shows here on your live site, with
                    places left and Book on each.
                </p>,
            );
        }
        return frame(
            read.status === "failed" ? (
                <div role="alert">
                    <p className="cl-note">
                        We couldn&apos;t load this week&apos;s classes right
                        now.
                    </p>
                    <button
                        type="button"
                        className="cl-btn2"
                        style={{ marginTop: 20 }}
                        onClick={() => refreshLiveRead(url)}
                    >
                        Try again
                    </button>
                </div>
            ) : (
                <div role="status" aria-label="Loading this week's classes">
                    {[0, 1, 2].map((i) => (
                        <div
                            key={i}
                            className="cl-trow"
                            style={{ height: 109 }}
                        >
                            <span className="cl-sk" style={{ height: 48 }} />
                        </div>
                    ))}
                    <div className="cl-end" />
                </div>
            ),
        );
    }
    if (week.sessions.length === 0) {
        const empty = said(content.emptyText);
        return empty ? frame(<p className="cl-note">{empty}</p>) : null;
    }
    return (
        <Week
            content={content}
            week={week}
            bookHref={bookHref}
            counts={timetable ? true : showsCount(read.status)}
            credit={credit}
            today={todayIn(week.timezone, now ?? new Date())}
            frame={frame}
        />
    );
}

function Week({
    content,
    week,
    bookHref,
    counts,
    credit,
    today,
    frame,
}: {
    content: RenderedTimetable;
    week: PublicTimetable;
    bookHref?: string;
    counts: boolean;
    credit?: CreditFor;
    today?: string;
    frame: (body: React.ReactNode, days?: React.ReactNode) => React.ReactNode;
}) {
    const days =
        week.days.length > 0
            ? week.days
            : Array.from(new Set(week.sessions.map((s) => s.date)));
    const firstWithClass = Math.max(
        0,
        days.findIndex((d) => week.sessions.some((s) => s.date === d)),
    );
    const [day, setDay] = useState(firstWithClass);
    const [only, setOnly] = useState<string | null>(null);
    const paidWith = usePaidWith(credit, week.sessions);
    const date = days[Math.min(day, days.length - 1)] ?? "";
    const onDay = week.sessions.filter((s) => s.date === date);
    // The day's own classes to show by (a session carries no wider kind);
    // one the new day lacks falls back to all of them.
    const names = Array.from(new Set(onDay.map((s) => s.serviceName)));
    const shown = only !== null && names.includes(only) ? only : null;
    const rows = onDay.filter((s) => shown === null || s.serviceName === shown);
    const show = {
        trainer: content.showTrainer !== false,
        places: content.showPlacesLeft !== false && counts,
        placesFrom: placesFromOf(content),
        waitlist: content.showWaitlist !== false,
    };
    const bookWord = said(content.bookLabel) ?? "Book";
    const waitWord = said(content.waitlistLabel) ?? "Join waitlist";
    const on = dayWords(date, today);
    return frame(
        <>
            {names.length > 1 ? (
                <div
                    role="group"
                    aria-label="Class"
                    className="cl-chips cl-show"
                >
                    <span className="lb">Show</span>
                    {[null, ...names].map((n) => (
                        <button
                            key={n ?? "all"}
                            type="button"
                            aria-pressed={shown === n}
                            className="cl-chip cl-ul"
                            onClick={() => setOnly(n)}
                        >
                            {n ?? "All"}
                        </button>
                    ))}
                </div>
            ) : null}
            <ul>
                <li className="cl-rowhead lb" aria-hidden="true">
                    <span>Time</span>
                    <span>Class</span>
                    <span>{show.trainer ? "Coach" : ""}</span>
                    <span>Places</span>
                    <span />
                </li>
                {rows.length === 0 ? (
                    <li className="cl-none">
                        <p className="se">
                            {`No sessions ${
                                on.day === "Today"
                                    ? "today"
                                    : `on ${on.day} ${on.num}`
                            }.`}
                        </p>
                        <p className="mut">
                            Try another day, or show everything.
                        </p>
                    </li>
                ) : (
                    rows.map((s) => (
                        <Row
                            key={`${s.serviceId}@${s.startAt}`}
                            s={s}
                            show={show}
                            bookHref={bookHref}
                            bookWord={bookWord}
                            waitWord={waitWord}
                            paidWith={paidWith[s.serviceId]}
                        />
                    ))
                )}
            </ul>
            <div className="cl-end" />
            {said(content.weekLinkLabel) ? (
                <div className="cl-week">
                    <SiteLink href="/timetable" className="cl-ul cl-arrowlink">
                        {content.weekLinkLabel}
                        <Arrow size={14} />
                    </SiteLink>
                </div>
            ) : null}
        </>,
        <div role="group" aria-label="Day" className="cl-chips cl-days">
            {days.map((d, i) => {
                const w = dayWords(d, today);
                return (
                    <button
                        key={d}
                        type="button"
                        aria-pressed={i === day}
                        className="cl-chip cl-ul"
                        onClick={() => setDay(i)}
                    >
                        {`${w.day} ${w.num}`}
                    </button>
                );
            })}
        </div>,
    );
}

function Row({
    s,
    show,
    bookHref,
    bookWord,
    waitWord,
    paidWith,
}: {
    s: TimetableSession;
    show: {
        trainer: boolean;
        places: boolean;
        placesFrom?: number;
        waitlist: boolean;
    };
    bookHref?: string;
    bookWord: string;
    waitWord: string;
    paidWith?: string;
}) {
    const full = s.placesLeft <= 0;
    const canWait = full && show.waitlist && s.capacity > 1;
    const places = placesLine(s, show.places, show.placesFrom);
    const coach = show.trainer ? said(s.staffName) : null;
    const go = !bookHref ? null : full ? (
        canWait ? (
            <SiteLink
                href={waitlistHref(bookHref, s)}
                className="cl-btn2 cl-sm"
                aria-label={`${waitWord}: ${s.serviceName}, ${s.time}`}
            >
                {waitWord}
            </SiteLink>
        ) : null
    ) : (
        <SiteLink
            href={sessionHref(bookHref, s)}
            className="cl-btn cl-sm"
            aria-label={`${bookWord}: ${s.serviceName}, ${s.time}`}
        >
            {bookWord}
        </SiteLink>
    );
    return (
        <li className="cl-trow">
            <span className="se cl-t">{s.time}</span>
            <div className="cl-what">
                <h3 className="se">{s.serviceName}</h3>
                <p className="cl-len">
                    {coach ? <span>{`${coach} · `}</span> : null}
                    {`${s.durationMinutes} min`}
                </p>
                <p className="cl-inc-wrap">
                    {paidWith ? (
                        <span className="cl-inc">
                            <Tick size={14} width={2} />
                            {paidWith}
                        </span>
                    ) : null}
                </p>
            </div>
            <span className="cl-coach">{coach}</span>
            <div className="cl-state">
                {full ? (
                    <span className="cl-full">Full</span>
                ) : (
                    <span className="cl-places">{places?.text ?? ""}</span>
                )}
                <span className="cl-act">{go}</span>
            </div>
        </li>
    );
}

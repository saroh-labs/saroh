"use client";

import type { RenderedTimetable } from "@saroh/block-contract";
import { sectionFrameOf } from "@saroh/block-contract";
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
import { cn } from "../../lib/utils";
import { showsCount } from "../../live/live-state";
import { refreshLiveRead, useLiveRead } from "../../live/use-live-read";
import { SiteLink } from "../../site-link";
import { clockParts } from "../ironworks/data";
import { Arrow, Tick, said } from "../ironworks/parts";
import { Face, Time } from "./parts";

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function dayParts(date: string): { dn: string; num: string } {
    const d = new Date(`${date}T12:00:00Z`);
    return { dn: WEEKDAY[d.getUTCDay()] ?? "", num: String(d.getUTCDate()) };
}

/** The date today, where the classes are held ("2026-12-22"). */
function todayIn(timeZone: string, now: Date): string {
    try {
        return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
    } catch {
        return "";
    }
}

function parse(body: unknown): PublicTimetable | undefined {
    return isPublicTimetable(body) ? body : undefined;
}

/**
 * Pulse's week (board 5, "Timetable"): the classes as filter pills beside
 * the heading, the seven days as round tabs, then one row a class: the
 * time set huge, what it is and who takes it, the places, and Book, or
 * the waitlist when it is full. Read live as every look's week is (places
 * only while the answer is fresh), or given in a render.
 */
export function PulseTimetable({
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
    const eyebrow = sectionFrameOf(content).eyebrow;
    const title = said(content.title) ?? "Timetable";
    const [only, setOnly] = useState<string | null>(null);
    const names = week
        ? Array.from(new Set(week.sessions.map((s) => s.serviceName)))
        : [];
    const frame = (body: React.ReactNode) => (
        <section className="pz pz-tt" aria-label="Timetable">
            <div className="pz-in">
                <div className="pz-head">
                    <div>
                        {eyebrow ? <p className="lb pz-pk">{eyebrow}</p> : null}
                        <h2 className="d pz-h2">
                            <EditableText field="title">{title}</EditableText>
                        </h2>
                    </div>
                    {names.length > 1 ? (
                        <div
                            role="group"
                            aria-label="Filter by class"
                            className="pz-filters"
                            // Too many to sit beside the heading: one row that scrolls.
                            data-many={names.length > 5 ? "" : undefined}
                        >
                            {[null, ...names].map((n) => (
                                <button
                                    key={n ?? "all"}
                                    type="button"
                                    aria-pressed={only === n}
                                    className="pz-btn pz-sm pz-pick"
                                    onClick={() => setOnly(n)}
                                >
                                    {n ?? "All classes"}
                                </button>
                            ))}
                        </div>
                    ) : null}
                </div>
                {body}
            </div>
        </section>
    );
    if (siteId === null && !timetable) return null;
    if (!week) {
        if (siteId === undefined) {
            return frame(
                <p className="pz-note">
                    Your week of classes shows here on your live site, with
                    places left and Book on each.
                </p>,
            );
        }
        return frame(
            read.status === "failed" ? (
                <div role="alert">
                    <p className="pz-note">
                        We couldn&apos;t load this week&apos;s classes right
                        now.
                    </p>
                    <button
                        type="button"
                        className="pz-btn pz-bo"
                        onClick={() => refreshLiveRead(url)}
                    >
                        Try again
                    </button>
                </div>
            ) : (
                <div role="status" aria-label="Loading this week's classes">
                    <div className="pz-days">
                        {Array.from({ length: 7 }, (_, i) => (
                            <span key={i} className="pz-day pz-sk" />
                        ))}
                    </div>
                    <div className="pz-rows">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="pz-row pz-row-sk" />
                        ))}
                    </div>
                </div>
            ),
        );
    }
    if (week.sessions.length === 0) {
        const empty = said(content.emptyText);
        return empty ? frame(<p className="pz-note">{empty}</p>) : null;
    }
    return frame(
        <Week
            content={content}
            week={week}
            only={only}
            bookHref={bookHref}
            counts={timetable ? true : showsCount(read.status)}
            credit={credit}
            now={now}
        />,
    );
}

function Week({
    content,
    week,
    only,
    bookHref,
    counts,
    credit,
    now,
}: {
    content: RenderedTimetable;
    week: PublicTimetable;
    only: string | null;
    bookHref?: string;
    counts: boolean;
    credit?: CreditFor;
    now?: Date;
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
    const paidWith = usePaidWith(credit, week.sessions);
    const today = todayIn(week.timezone, now ?? new Date());
    const date = days[Math.min(day, days.length - 1)] ?? "";
    const rows = week.sessions.filter(
        (s) => s.date === date && (only === null || s.serviceName === only),
    );
    // The list keeps the height of the week's fullest day (the board's
    // own), so the page does not jump from day to day.
    const most = Math.max(
        ...days.map((d) => week.sessions.filter((s) => s.date === d).length),
    );
    const show = {
        trainer: content.showTrainer !== false,
        places: content.showPlacesLeft !== false && counts,
        placesFrom: placesFromOf(content),
        waitlist: content.showWaitlist !== false,
    };
    const bookWord = said(content.bookLabel) ?? "Book";
    const waitWord = said(content.waitlistLabel) ?? "Join waitlist";
    const dayName = date === today ? "today" : dayParts(date).dn;
    return (
        <>
            <div role="tablist" aria-label="Day" className="pz-days">
                {days.map((d, i) => {
                    const { dn, num } = dayParts(d);
                    return (
                        <button
                            key={d}
                            type="button"
                            role="tab"
                            aria-selected={i === day}
                            className="pz-day pz-pick"
                            onClick={() => setDay(i)}
                        >
                            <span className="lb">
                                {d === today ? "Today" : dn}
                            </span>
                            <span className="d pz-num">{num}</span>
                        </button>
                    );
                })}
            </div>
            <div
                className="pz-rows"
                role="tabpanel"
                style={{ "--pz-rows": most } as React.CSSProperties}
            >
                {rows.length === 0 ? (
                    <p className="pz-note">
                        {only
                            ? `No ${only} classes ${dayName === "today" ? "today" : `on ${dayName}`}. Try another day.`
                            : `No classes ${dayName === "today" ? "today" : `on ${dayName}`}. Try another day.`}
                    </p>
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
            </div>
            {said(content.weekLinkLabel) ? (
                <div className="pz-week">
                    <SiteLink href="/timetable" className="pz-ul">
                        {content.weekLinkLabel}
                        <Arrow size={16} />
                    </SiteLink>
                </div>
            ) : null}
        </>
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
    const { t, ap } = clockParts(s.time);
    const full = s.placesLeft <= 0;
    const canWait = full && show.waitlist && s.capacity > 1;
    const places = placesLine(s, show.places, show.placesFrom);
    const coach = show.trainer ? said(s.staffName) : null;
    return (
        <div className={cn("pz-row", full && "pz-full")}>
            <Time t={t} ap={ap} className="pz-t" />
            <div className="pz-what">
                <div className="pz-what-top">
                    <h3>{s.serviceName}</h3>
                    {paidWith ? (
                        <span className="pz-tag pz-tag-in">
                            <Tick size={13} />
                            {paidWith}
                        </span>
                    ) : null}
                </div>
                <p className="pz-who">
                    {coach ? <Face name={coach} /> : null}
                    {[coach, `${s.durationMinutes} min`]
                        .filter(Boolean)
                        .join(" · ")}
                </p>
            </div>
            <div className="pz-act">
                {full ? (
                    <span className="pz-tag pz-tag-full">Full</span>
                ) : places ? (
                    <span
                        className={cn(
                            "lb pz-num pz-places",
                            s.placesLeft <= 3 && "pz-pk",
                        )}
                    >
                        {places.text}
                    </span>
                ) : null}
                {!bookHref ? null : full ? (
                    canWait ? (
                        <SiteLink
                            href={waitlistHref(bookHref, s)}
                            className="pz-btn pz-sm pz-bo pz-pk"
                            aria-label={`${waitWord}: ${s.serviceName}, ${t} ${ap}`}
                        >
                            {waitWord}
                        </SiteLink>
                    ) : null
                ) : (
                    <SiteLink
                        href={sessionHref(bookHref, s)}
                        className="pz-btn pz-sm pz-bp"
                        aria-label={`${bookWord}: ${s.serviceName}, ${t} ${ap}`}
                    >
                        {bookWord}
                    </SiteLink>
                )}
            </div>
        </div>
    );
}

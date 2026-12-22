"use client";

import type { RenderedTimetable } from "@saroh/block-contract";
import { sectionFrameOf } from "@saroh/block-contract";
import { useState } from "react";

import type { PublicService } from "../../blocks/service-words";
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
import { clockParts } from "../ironworks/data";
import { Arrow, Head, Tick, said } from "./parts";

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const LONG = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
] as const;

function dayParts(date: string): { dn: string; long: string; num: string } {
    const d = new Date(`${date}T12:00:00Z`);
    return {
        dn: WEEKDAY[d.getUTCDay()] ?? "",
        long: LONG[d.getUTCDay()] ?? "",
        num: String(d.getUTCDate()),
    };
}

function parse(body: unknown): PublicTimetable | undefined {
    return isPublicTimetable(body) ? body : undefined;
}

/**
 * Flow's week (board 4, "Find your hour"): the days as round chips beside
 * the heading, the classes as filter chips, then one row a class: the
 * time set large in the serif, the class, its teacher and length, the
 * places, and Book, or the waitlist when it is full. Read live as every
 * look's week is (places only while the answer is fresh), or given in a
 * render.
 */
export function FlowTimetable({
    content,
    timetable,
    services,
    siteId,
    apiUrl,
    bookHref,
    credit,
    now,
}: {
    content: RenderedTimetable;
    timetable?: PublicTimetable;
    /** The page's classes, given in a render: a filter chip's name. */
    services?: PublicService[];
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
    const head = (
        <Head
            eyebrow={sectionFrameOf(content).eyebrow}
            field="title"
            heading={said(content.title) ?? "This week"}
        />
    );
    const frame = (body: React.ReactNode, top: React.ReactNode = head) => (
        <section className="fl fl-s fl-tt" aria-label="Timetable">
            {top}
            {body}
        </section>
    );
    if (siteId === null && !timetable) return null;
    if (!week) {
        if (siteId === undefined) {
            return frame(
                <p className="fl-note">
                    Your week of classes shows here on your live site, with
                    places left and Book on each.
                </p>,
            );
        }
        return frame(
            read.status === "failed" ? (
                <div role="alert">
                    <p className="fl-note">
                        We couldn&apos;t load this week&apos;s classes right
                        now.
                    </p>
                    <button
                        type="button"
                        className="fl-btn2"
                        style={{ marginTop: 20 }}
                        onClick={() => refreshLiveRead(url)}
                    >
                        Try again
                    </button>
                </div>
            ) : (
                <ul
                    className="fl-rows"
                    role="status"
                    aria-label="Loading this week's classes"
                >
                    {[0, 1, 2].map((i) => (
                        <li key={i} className="fl-row fl-sk" />
                    ))}
                </ul>
            ),
        );
    }
    if (week.sessions.length === 0) {
        const empty = said(content.emptyText);
        return empty ? frame(<p className="fl-note">{empty}</p>) : null;
    }
    return (
        <Week
            content={content}
            week={week}
            services={services}
            bookHref={bookHref}
            counts={timetable ? true : showsCount(read.status)}
            credit={credit}
            now={now}
            head={head}
            frame={frame}
        />
    );
}

function Week({
    content,
    week,
    services,
    bookHref,
    counts,
    credit,
    now,
    head,
    frame,
}: {
    content: RenderedTimetable;
    week: PublicTimetable;
    services?: PublicService[];
    bookHref?: string;
    counts: boolean;
    credit?: CreditFor;
    now?: Date;
    head: React.ReactNode;
    frame: (body: React.ReactNode, top?: React.ReactNode) => React.ReactNode;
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
    // A chip a class, by its id; named as the page's classes name it.
    const kinds = Array.from(
        new Map(
            week.sessions.map((s) => [
                s.serviceId,
                services?.find((x) => x.id === s.serviceId)?.name ??
                    s.serviceName,
            ]),
        ),
    );
    const date = days[Math.min(day, days.length - 1)] ?? "";
    const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: week.timezone,
    }).format(now ?? new Date());
    const rows = week.sessions.filter(
        (s) => s.date === date && (only === null || s.serviceId === only),
    );
    const show = {
        trainer: content.showTrainer !== false,
        places: content.showPlacesLeft !== false && counts,
        placesFrom: placesFromOf(content),
        waitlist: content.showWaitlist !== false,
    };
    const bookWord = said(content.bookLabel) ?? "Book";
    const waitWord = said(content.waitlistLabel) ?? "Join waitlist";
    const onlyName = kinds.find(([id]) => id === only)?.[1];
    const dayWords = date === today ? "today" : `on ${dayParts(date).long}`;
    return frame(
        <>
            {kinds.length > 1 ? (
                <div
                    role="group"
                    aria-label="Class type"
                    className="fl-filters"
                >
                    <span className="lb">Show</span>
                    {[[null, "All"] as const, ...kinds].map(([id, name]) => (
                        <button
                            key={id ?? "all"}
                            type="button"
                            aria-pressed={only === id}
                            className="fl-chip"
                            onClick={() => setOnly(id)}
                        >
                            {name}
                        </button>
                    ))}
                </div>
            ) : null}
            <ul className="fl-rows">
                {rows.length === 0 ? (
                    <li className="fl-none">
                        <p className="fr">
                            {`No ${onlyName ? `${onlyName} ` : ""}classes ${dayWords}.`}
                        </p>
                        <p className="mut">
                            {only
                                ? "Try another day, or show all classes."
                                : "Try another day."}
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
            {said(content.weekLinkLabel) ? (
                <div className="fl-week">
                    <SiteLink href="/timetable" className="fl-ul fl-more">
                        {content.weekLinkLabel}
                        <Arrow size={16} />
                    </SiteLink>
                </div>
            ) : null}
        </>,
        <div className="fl-head">
            <div>
                {head}
                {said(content.intro) ? (
                    <p className="fl-ttline mut">
                        <EditableText field="intro">
                            {content.intro ?? ""}
                        </EditableText>
                    </p>
                ) : null}
            </div>
            <div role="group" aria-label="Day" className="fl-days">
                {days.map((d, i) => {
                    const { dn, num } = dayParts(d);
                    return (
                        <button
                            key={d}
                            type="button"
                            aria-pressed={i === day}
                            className="fl-chip fl-day"
                            onClick={() => setDay(i)}
                        >
                            <span>{d === today ? "Today" : dn}</span>
                            <span className="fr">{num}</span>
                        </button>
                    );
                })}
            </div>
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
    const { t, ap } = clockParts(s.time);
    const full = s.placesLeft <= 0;
    const canWait = full && show.waitlist && s.capacity > 1;
    const places = placesLine(s, show.places, show.placesFrom);
    const coach = show.trainer ? said(s.staffName) : null;
    const go = !bookHref ? null : full ? (
        canWait ? (
            <SiteLink
                href={waitlistHref(bookHref, s)}
                className="fl-btn2 fl-wait"
                aria-label={`${waitWord}: ${s.serviceName}, ${t} ${ap}`}
            >
                {waitWord}
            </SiteLink>
        ) : null
    ) : (
        <SiteLink
            href={sessionHref(bookHref, s)}
            className="fl-btn"
            aria-label={`${bookWord}: ${s.serviceName}, ${t} ${ap}`}
        >
            {bookWord}
        </SiteLink>
    );
    return (
        <li className="fl-row">
            <div className="fr fl-t">
                {t}
                <span>{ap}</span>
            </div>
            <div className="fl-what">
                <h3 className="fl-name">{s.serviceName}</h3>
                <p className="fl-meta mut">
                    {coach ? (
                        <span className="fl-coach">
                            <span className="fl-av" aria-hidden="true">
                                {coach.charAt(0)}
                            </span>
                            {coach}
                        </span>
                    ) : null}
                    <span className="fl-len">{`${s.durationMinutes} min`}</span>
                    {paidWith ? (
                        <span className="fl-tag">
                            <Tick size={14} />
                            {paidWith}
                        </span>
                    ) : null}
                </p>
            </div>
            <div className="fl-foot">
                <div className="fl-state">
                    {full ? (
                        <span className="fl-full">Full</span>
                    ) : places ? (
                        <span className="fl-places">{places.text}</span>
                    ) : null}
                </div>
                <div className="fl-act">{go}</div>
            </div>
        </li>
    );
}

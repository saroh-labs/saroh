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
import { clockParts } from "./data";
import { Arrow, Face, said } from "./parts";

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function dayParts(date: string): { dn: string; num: string } {
    const d = new Date(`${date}T12:00:00Z`);
    return { dn: WEEKDAY[d.getUTCDay()] ?? "", num: String(d.getUTCDate()) };
}

function parse(body: unknown): PublicTimetable | undefined {
    return isPublicTimetable(body) ? body : undefined;
}

/**
 * Ironworks' week (board 4, "This week on the floor"): the seven days as
 * square tabs, the classes as filter chips, then one row a class: the time
 * set huge, what and how long, the coach, the places, and Book, or the
 * waitlist when it is full. Read live as every look's week is (places only
 * while the answer is fresh), or given in a render.
 */
export function IronworksTimetable({
    content,
    timetable,
    siteId,
    apiUrl,
    bookHref,
    credit,
}: {
    content: RenderedTimetable;
    timetable?: PublicTimetable;
    siteId?: string | null;
    apiUrl: string;
    bookHref?: string;
    credit?: CreditFor;
}) {
    const url =
        !timetable && typeof siteId === "string"
            ? `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/timetable${timetableQuery(content.serviceIds)}`
            : null;
    const read = useLiveRead(url, parse);
    const week = timetable ?? read.data;
    const title = said(content.title) ?? "This week";
    const intro = said(content.intro);
    const head = (
        <div className="iw-head">
            <h2 className="d iw-h2">
                <EditableText field="title">{title}</EditableText>
            </h2>
            {intro ? (
                <p className="mk">
                    <EditableText field="intro">{intro}</EditableText>
                </p>
            ) : null}
        </div>
    );
    const frame = (body: React.ReactNode) => (
        <section className="iw iw-pad iw-tt" aria-label="Timetable">
            <div className="iw-in">
                {head}
                {body}
            </div>
        </section>
    );
    if (siteId === null && !timetable) return null;
    if (!week) {
        if (siteId === undefined) {
            return frame(
                <p className="iw-note">
                    Your week of classes shows here on your live site, with
                    places left and Book on each.
                </p>,
            );
        }
        return frame(
            read.status === "failed" ? (
                <div role="alert">
                    <p className="iw-note">
                        We couldn&apos;t load this week&apos;s classes right
                        now.
                    </p>
                    <button
                        type="button"
                        className="iw-btn iw-bo"
                        style={{ marginTop: 20 }}
                        onClick={() => refreshLiveRead(url)}
                    >
                        Try again
                    </button>
                </div>
            ) : (
                <div role="status" aria-label="Loading this week's classes">
                    <div className="iw-days">
                        {Array.from({ length: 7 }, (_, i) => (
                            <span key={i} className="iw-day iw-sk" />
                        ))}
                    </div>
                    <div className="iw-rows">
                        {[0, 1, 2].map((i) => (
                            <div
                                key={i}
                                className="iw-row"
                                style={{ height: 136 }}
                            />
                        ))}
                    </div>
                </div>
            ),
        );
    }
    if (week.sessions.length === 0) {
        const empty = said(content.emptyText);
        return empty ? frame(<p className="iw-note">{empty}</p>) : null;
    }
    return frame(
        <Week
            content={content}
            week={week}
            bookHref={bookHref}
            counts={timetable ? true : showsCount(read.status)}
            credit={credit}
        />,
    );
}

function Week({
    content,
    week,
    bookHref,
    counts,
    credit,
}: {
    content: RenderedTimetable;
    week: PublicTimetable;
    bookHref?: string;
    counts: boolean;
    credit?: CreditFor;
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
    const names = Array.from(new Set(week.sessions.map((s) => s.serviceName)));
    const date = days[Math.min(day, days.length - 1)] ?? "";
    const rows = week.sessions.filter(
        (s) => s.date === date && (only === null || s.serviceName === only),
    );
    const show = {
        trainer: content.showTrainer !== false,
        places: content.showPlacesLeft !== false && counts,
        placesFrom: placesFromOf(content),
        waitlist: content.showWaitlist !== false,
    };
    const bookWord = said(content.bookLabel) ?? "Book";
    const waitWord = said(content.waitlistLabel) ?? "Join waitlist";
    return (
        <>
            <div role="tablist" aria-label="Day" className="iw-days">
                {days.map((d, i) => {
                    const { dn, num } = dayParts(d);
                    return (
                        <button
                            key={d}
                            type="button"
                            role="tab"
                            aria-selected={i === day}
                            className="iw-chip iw-day"
                            onClick={() => setDay(i)}
                        >
                            {dn}
                            <span className="d">{num}</span>
                        </button>
                    );
                })}
            </div>
            {names.length > 1 ? (
                <div
                    role="group"
                    aria-label="Filter by class"
                    className="iw-filters"
                >
                    {[null, ...names].map((n) => (
                        <button
                            key={n ?? "all"}
                            type="button"
                            aria-pressed={only === n}
                            className="iw-fchip"
                            onClick={() => setOnly(n)}
                        >
                            {n ?? "All"}
                        </button>
                    ))}
                </div>
            ) : null}
            <div className="iw-rows" role="tabpanel">
                {rows.length === 0 ? (
                    <p className="iw-note">
                        {only
                            ? `No ${only.toLowerCase()} classes on ${dayParts(date).dn}. Try another day.`
                            : `No classes on ${dayParts(date).dn}. Try another day.`}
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
                <div className="iw-week">
                    <SiteLink href="/timetable" className="iw-ul iw-arrowlink">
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
    const meta = `${s.durationMinutes} min`;
    const included = paidWith ? (
        <span className="iw-tag">{paidWith}</span>
    ) : null;
    const go = !bookHref ? null : full ? (
        canWait ? (
            <SiteLink
                href={waitlistHref(bookHref, s)}
                className="iw-btn iw-bo"
                aria-label={`${waitWord}: ${s.serviceName}, ${t} ${ap}`}
            >
                {waitWord}
            </SiteLink>
        ) : null
    ) : (
        <SiteLink
            href={sessionHref(bookHref, s)}
            className="iw-btn iw-bv"
            aria-label={`${bookWord}: ${s.serviceName}, ${t} ${ap}`}
        >
            {bookWord}
            <Arrow size={16} />
        </SiteLink>
    );
    return (
        <div className="iw-row">
            <div className="iw-rowtop">
                <span className="d iw-t">
                    {t}
                    <small>{ap}</small>
                </span>
                <div className="iw-what">
                    <h3>{s.serviceName}</h3>
                    <span className="mk">{meta}</span>
                    {coach ? (
                        <span className="iw-coach-phone">
                            <Face name={coach} />
                            Coach {coach}
                        </span>
                    ) : null}
                    <span className="iw-desk-tag">{included}</span>
                </div>
            </div>
            <span className="iw-coach">
                {coach ? (
                    <>
                        <Face name={coach} />
                        Coach {coach}
                    </>
                ) : null}
            </span>
            <div className="iw-state">
                {full ? (
                    <span className="iw-tag iw-tag-full">Full</span>
                ) : places ? (
                    <span className="iw-places">{places.text}</span>
                ) : (
                    <span />
                )}
                {canWait ? (
                    <span className="iw-wait-line">
                        We message you if a place opens.
                    </span>
                ) : null}
                <span className="iw-phone-only-tag">{included}</span>
            </div>
            {canWait ? (
                <span className="iw-phone-only">
                    Full · We message you if a place opens.
                </span>
            ) : null}
            <div className="iw-act">{go}</div>
        </div>
    );
}

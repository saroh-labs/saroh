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
import { cn } from "../../lib/utils";
import { showsCount } from "../../live/live-state";
import { refreshLiveRead, useLiveRead } from "../../live/use-live-read";
import { SiteLink } from "../../site-link";
import { clockParts } from "../ironworks/data";
import { Arrow, said } from "../ironworks/parts";
import { Face, RgText, Round } from "./parts";

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function dayParts(date: string): { dn: string; num: string } {
    const d = new Date(`${date}T12:00:00Z`);
    return { dn: WEEKDAY[d.getUTCDay()] ?? "", num: String(d.getUTCDate()) };
}

function parse(body: unknown): PublicTimetable | undefined {
    return isPublicTimetable(body) ? body : undefined;
}

/**
 * Ring's week (board 4, "This week's card"): the seven days as round
 * tabs, the classes as filter chips, then one white pill a class: the time
 * set huge, what and how long, the coach, the places, and Book, or the
 * waitlist when it is full (that row inked). Read live as every look's week is (places only
 * while the answer is fresh), or given in a render.
 */
export function RingTimetable({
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
        <div className="rg-head">
            <h2 className="d rg-h2">
                <RgText field="title" text={title} />
            </h2>
            {intro ? (
                <p className="mk">
                    <EditableText field="intro">{intro}</EditableText>
                </p>
            ) : null}
        </div>
    );
    const frame = (body: React.ReactNode) => (
        <section className="rg rg-bone rg-pad rg-tt" aria-label="Timetable">
            <div className="rg-in">
                <Round content={content} />
                {head}
                {body}
            </div>
        </section>
    );
    if (siteId === null && !timetable) return null;
    if (!week) {
        if (siteId === undefined) {
            return frame(
                <p className="rg-note">
                    Your week of classes shows here on your live site, with
                    places left and Book on each.
                </p>,
            );
        }
        return frame(
            read.status === "failed" ? (
                <div role="alert">
                    <p className="rg-note">
                        We couldn&apos;t load this week&apos;s classes right
                        now.
                    </p>
                    <button
                        type="button"
                        className="rg-btn rg-bo"
                        style={{ marginTop: 20 }}
                        onClick={() => refreshLiveRead(url)}
                    >
                        Try again
                    </button>
                </div>
            ) : (
                <div role="status" aria-label="Loading this week's classes">
                    <div className="rg-days">
                        {Array.from({ length: 7 }, (_, i) => (
                            <span key={i} className="rg-chip rg-day rg-sk" />
                        ))}
                    </div>
                    <div className="rg-rows">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="rg-sk rg-sk-row" />
                        ))}
                    </div>
                </div>
            ),
        );
    }
    if (week.sessions.length === 0) {
        const empty = said(content.emptyText);
        return empty ? frame(<p className="rg-note">{empty}</p>) : null;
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
            <div role="tablist" aria-label="Day" className="rg-days">
                {days.map((d, i) => {
                    const { dn, num } = dayParts(d);
                    return (
                        <button
                            key={d}
                            type="button"
                            role="tab"
                            aria-selected={i === day}
                            className="rg-chip rg-day"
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
                    className="rg-filters"
                >
                    {[null, ...names].map((n) => (
                        <button
                            key={n ?? "all"}
                            type="button"
                            aria-pressed={only === n}
                            className="rg-fchip"
                            onClick={() => setOnly(n)}
                        >
                            {n ?? "All"}
                        </button>
                    ))}
                </div>
            ) : null}
            <div className="rg-rows" role="tabpanel">
                {rows.length === 0 ? (
                    <p className="rg-note">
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
                <div className="rg-week">
                    <SiteLink href="/timetable" className="rg-ul rg-arrowlink">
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
        <span className="rg-tag">{paidWith}</span>
    ) : null;
    const go = !bookHref ? null : full ? (
        canWait ? (
            <SiteLink
                href={waitlistHref(bookHref, s)}
                className="rg-btn rg-bo"
                aria-label={`${waitWord}: ${s.serviceName}, ${t} ${ap}`}
            >
                {waitWord}
            </SiteLink>
        ) : null
    ) : (
        <SiteLink
            href={sessionHref(bookHref, s)}
            className="rg-btn rg-br"
            aria-label={`${bookWord}: ${s.serviceName}, ${t} ${ap}`}
        >
            {bookWord}
            <Arrow size={16} />
        </SiteLink>
    );
    return (
        <div className={cn("rg-row", full && "rg-full")}>
            <div className="rg-rowtop">
                <span className="d rg-t">
                    {t}
                    <small>{ap}</small>
                </span>
                <div className="rg-what">
                    <h3>{s.serviceName}</h3>
                    <span className="rg-meta">{meta}</span>
                    {coach ? (
                        <span className="rg-coach-phone">
                            <Face name={coach} />
                            Coach {coach}
                        </span>
                    ) : null}
                    <span className="rg-desk-tag">{included}</span>
                </div>
            </div>
            <span className="rg-coach">
                {coach ? (
                    <>
                        <Face name={coach} />
                        Coach {coach}
                    </>
                ) : null}
            </span>
            <div className="rg-state">
                {full ? (
                    <span className="rg-tag rg-tag-full">Full</span>
                ) : places ? (
                    <span className="rg-places">{places.text}</span>
                ) : (
                    <span />
                )}
                {canWait ? (
                    <span className="rg-wait-line">
                        We message you when a place opens.
                    </span>
                ) : null}
                <span className="rg-phone-only-tag">{included}</span>
            </div>
            {canWait ? (
                <span className="rg-phone-only">
                    Full · We message you when a place opens.
                </span>
            ) : null}
            <div className="rg-act">{go}</div>
        </div>
    );
}

"use client";

import type { RenderedTimetable } from "@saroh/block-contract";
import { useState } from "react";

import {
    placesLine,
    usePaidWith,
    waitlistHref,
} from "../../blocks/timetable-look";
import type { CreditFor } from "../../booking-flow/api";
import type {
    PublicTimetable,
    TimetableSession,
} from "../../lib/timetable-read";
import {
    disciplinesOf,
    isPublicTimetable,
    levelWords,
    placesFromOf,
    sessionHref,
    timetableQuery,
} from "../../lib/timetable-read";
import { showsCount } from "../../live/live-state";
import { refreshLiveRead, useLiveRead } from "../../live/use-live-read";
import { SiteLink } from "../../site-link";
import { cx } from "../kit";
import { Round, useKit } from "../kit-scope";
import { clockParts } from "./data";
import { Arrow, Face, said, SectionHead } from "./parts";

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function dayParts(date: string): { dn: string; num: string } {
    const d = new Date(`${date}T12:00:00Z`);
    return { dn: WEEKDAY[d.getUTCDay()] ?? "", num: String(d.getUTCDate()) };
}

/** Today's date where the week is kept, as the week's days are written. */
function todayIn(week: PublicTimetable, now: Date = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: week.timezone,
    }).format(now);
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
/** What a look's week is drawn from. */
export interface LookTimetableProps {
    content: RenderedTimetable;
    timetable?: PublicTimetable;
    siteId?: string | null;
    apiUrl: string;
    bookHref?: string;
    credit?: CreditFor;
}

export function IronworksTimetable({
    content,
    timetable,
    siteId,
    apiUrl,
    bookHref,
    credit,
}: LookTimetableProps) {
    const kit = useKit();
    const url =
        !timetable && typeof siteId === "string"
            ? `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/timetable${timetableQuery(content.serviceIds)}`
            : null;
    const read = useLiveRead(url, parse);
    const week = timetable ?? read.data;
    const title = said(content.title) ?? "This week";
    const intro = said(content.intro);
    const head = (
        <SectionHead heading={title} headingField="title" intro={intro} />
    );
    const frame = (body: React.ReactNode) => (
        <section className={cx(kit, "iw iw-pad iw-tt")} aria-label="Timetable">
            <div className={cx(kit, "iw-in")}>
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
                <p className={cx(kit, "iw-note")}>
                    Your week of classes shows here on your live site, with
                    places left and Book on each.
                </p>,
            );
        }
        return frame(
            read.status === "failed" ? (
                <div role="alert">
                    <p className={cx(kit, "iw-note")}>
                        We couldn&apos;t load this week&apos;s classes right
                        now.
                    </p>
                    <button
                        type="button"
                        className={cx(kit, "iw-btn iw-bo")}
                        style={{ marginTop: 20 }}
                        onClick={() => refreshLiveRead(url)}
                    >
                        Try again
                    </button>
                </div>
            ) : (
                <div role="status" aria-label="Loading this week's classes">
                    <div className={cx(kit, "iw-days")}>
                        {Array.from({ length: 7 }, (_, i) => (
                            <span key={i} className={cx(kit, "iw-day iw-sk")} />
                        ))}
                    </div>
                    <div className={cx(kit, "iw-rows")}>
                        {[0, 1, 2].map((i) => (
                            <div
                                key={i}
                                className={cx(kit, "iw-row")}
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
        return empty
            ? frame(<p className={cx(kit, "iw-note")}>{empty}</p>)
            : null;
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
    const kit = useKit();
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
    // The chips are the disciplines where a class names one (DEC-318),
    // else the classes' own names.
    const disciplines = disciplinesOf(week.sessions);
    const chipOf = (s: TimetableSession) =>
        disciplines.length > 0 ? (s.category?.trim() ?? "") : s.serviceName;
    const names =
        disciplines.length > 0
            ? disciplines
            : Array.from(new Set(week.sessions.map((s) => s.serviceName)));
    const date = days[Math.min(day, days.length - 1)] ?? "";
    const rows = week.sessions.filter(
        (s) =>
            s.date === date &&
            (only === null || chipOf(s).toLowerCase() === only.toLowerCase()),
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
            <div role="tablist" aria-label="Day" className={cx(kit, "iw-days")}>
                {days.map((d, i) => {
                    const { dn: weekday, num } = dayParts(d);
                    // The look's word for today, where it has one.
                    const dn =
                        i === 0 && kit.words.today && d === todayIn(week)
                            ? kit.words.today
                            : weekday;
                    return (
                        <button
                            key={d}
                            type="button"
                            role="tab"
                            aria-selected={i === day}
                            className={cx(kit, "iw-chip iw-day")}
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
                    className={cx(kit, "iw-filters")}
                >
                    {kit.words.filterLabel ? (
                        <span className="lb">{kit.words.filterLabel}</span>
                    ) : null}
                    {[null, ...names].map((n) => (
                        <button
                            key={n ?? "all"}
                            type="button"
                            aria-pressed={only === n}
                            className={cx(kit, "iw-fchip")}
                            onClick={() => setOnly(n)}
                        >
                            {n ?? kit.words.allClasses}
                        </button>
                    ))}
                </div>
            ) : null}
            <div className={cx(kit, "iw-rows")} role="tabpanel">
                {rows.length === 0 ? (
                    <p className={cx(kit, "iw-note")}>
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
                <div className={cx(kit, "iw-week")}>
                    <SiteLink
                        href="/timetable"
                        className={cx(kit, "iw-ul iw-arrowlink")}
                    >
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
    const kit = useKit();
    const { t, ap } = clockParts(s.time);
    const full = s.placesLeft <= 0;
    const canWait = full && show.waitlist && s.capacity > 1;
    const places = placesLine(s, show.places, show.placesFrom);
    const coach = show.trainer ? said(s.staffName) : null;
    // How long, and the class's level where it says one (DEC-318).
    const meta = [`${s.durationMinutes} min`, levelWords(s.level)]
        .filter(Boolean)
        .join(" · ");
    const included = paidWith ? (
        <span className={cx(kit, "iw-tag")}>{paidWith}</span>
    ) : null;
    const go = !bookHref ? null : full ? (
        canWait ? (
            <SiteLink
                href={waitlistHref(bookHref, s)}
                className={cx(kit, "iw-btn iw-bo")}
                aria-label={`${waitWord}: ${s.serviceName}, ${t} ${ap}`}
            >
                {waitWord}
            </SiteLink>
        ) : null
    ) : (
        <SiteLink
            href={sessionHref(bookHref, s)}
            className={cx(kit, "iw-btn iw-bv")}
            aria-label={`${bookWord}: ${s.serviceName}, ${t} ${ap}`}
        >
            {bookWord}
            <Arrow size={16} />
        </SiteLink>
    );
    return (
        <div className={cx(kit, full ? "iw-row iw-full" : "iw-row")}>
            <div className={cx(kit, "iw-rowtop")}>
                <span className={cx(kit, "d iw-t")}>
                    {t}
                    <small>{ap}</small>
                </span>
                <div className={cx(kit, "iw-what")}>
                    <h3>{s.serviceName}</h3>
                    <span className="mk">{meta}</span>
                    {coach ? (
                        <span className={cx(kit, "iw-coach-phone")}>
                            <Face name={coach} photo={s.staffPhotoUrl} />
                            {kit.words.coach(coach)}
                        </span>
                    ) : null}
                    <span className={cx(kit, "iw-desk-tag")}>{included}</span>
                </div>
            </div>
            <span className={cx(kit, "iw-coach")}>
                {coach ? (
                    <>
                        <Face name={coach} photo={s.staffPhotoUrl} />
                        {kit.words.coach(coach)}
                    </>
                ) : null}
            </span>
            <div className={cx(kit, "iw-state")}>
                {full ? (
                    <span className={cx(kit, "iw-tag iw-tag-full")}>
                        {kit.words.full}
                    </span>
                ) : places ? (
                    <span className={cx(kit, "iw-places")}>
                        {kit.words.places?.(s.placesLeft) ?? places.text}
                    </span>
                ) : (
                    <span />
                )}
                {canWait ? (
                    <span className={cx(kit, "iw-wait-line")}>
                        {kit.words.waitLine}
                    </span>
                ) : null}
                <span className={cx(kit, "iw-phone-only-tag")}>{included}</span>
            </div>
            {canWait ? (
                <span className={cx(kit, "iw-phone-only")}>
                    {kit.words.waitLinePhone}
                </span>
            ) : null}
            <div className={cx(kit, "iw-act")}>{go}</div>
        </div>
    );
}

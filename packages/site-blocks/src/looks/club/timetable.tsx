"use client";

import { waitlistHref } from "../../blocks/timetable-look";
import { EditableText } from "../../editable-text";
import type {
    PublicTimetable,
    TimetableSession,
} from "../../lib/timetable-read";
import { levelWords, sessionHref } from "../../lib/timetable-read";
import { SiteLink } from "../../site-link";
import { useClassesHrefs } from "../classes-link";
import { said, StarText } from "../ironworks/parts";
import type { LookTimetableProps } from "../ironworks/timetable";
import type { WeekView } from "../week";
import {
    dayParts,
    sessionState,
    todayIn,
    useWeekRead,
    useWeekView,
    WEEK_NOTES,
} from "../week";
import { Arrow, Eyebrow, eyebrowOf, Tick } from "./parts";

/**
 * A class's room, where the read says one. The public timetable carries
 * none today, so the board's Room column is drawn only for data that has
 * it and the row's grid closes up without it.
 */
const roomOf = (s: TimetableSession): string | null =>
    said((s as { room?: unknown }).room);

/**
 * Club's week (board 4, "The timetable."): the days as quiet underlined
 * words beside the heading, the disciplines as a second row of them, then
 * a ruled table: a header row, and a row a class with the time large in
 * the serif, what and how long, the coach, the room, the places, and
 * Book, or the waitlist when it is full. The read, the day and the filter
 * are the looks' own (`../week`).
 */
export function ClubTimetable(props: LookTimetableProps) {
    const { content, timetable, siteId } = props;
    const { week, failed, counts, retry } = useWeekRead(props);
    const title = said(content.title) ?? "This week";
    const frame = (body: React.ReactNode, days?: React.ReactNode) => (
        <section className="cl cl-s cl-tt" aria-label="Timetable">
            <Eyebrow>{eyebrowOf(content)}</Eyebrow>
            <div className="cl-head cl-tt-head">
                <h2 className="cl-h2">
                    <StarText field="title" text={title} />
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
            return frame(<p className="cl-note">{WEEK_NOTES.none}</p>);
        }
        return frame(
            failed ? (
                <div role="alert">
                    <p className="cl-note">{WEEK_NOTES.failed}</p>
                    <button
                        type="button"
                        className="cl-btn cl-bo"
                        style={{ marginTop: 20 }}
                        onClick={retry}
                    >
                        {WEEK_NOTES.retry}
                    </button>
                </div>
            ) : (
                <div role="status" aria-label={WEEK_NOTES.loading}>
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
            {...props}
            week={week}
            counts={counts}
            today={todayIn(week, props.now)}
            frame={frame}
        />
    );
}

function Week({
    week,
    counts,
    today,
    frame,
    ...props
}: LookTimetableProps & {
    week: PublicTimetable;
    counts: boolean;
    today: string;
    frame: (body: React.ReactNode, days?: React.ReactNode) => React.ReactNode;
}) {
    const { content, bookHref } = props;
    const view = useWeekView({ ...props, week, counts });
    const { page } = useClassesHrefs();
    const { rows, show, only } = view;
    // "Today 21" for the business's own today, "Tue 22" for any other day.
    const dayWords = (date: string) => {
        const { dn, num } = dayParts(date);
        return { day: date === today ? "Today" : dn, num };
    };
    const on = dayWords(view.date);
    const rooms = rows.some((s) => roomOf(s) !== null);
    return frame(
        <>
            {view.names.length > 1 ? (
                <div
                    role="group"
                    aria-label="Class"
                    className="cl-chips cl-show"
                >
                    <span className="lb">Show</span>
                    {[null, ...view.names].map((n) => (
                        <button
                            key={n ?? "all"}
                            type="button"
                            aria-pressed={only === n}
                            className="cl-chip cl-ul"
                            onClick={() => view.setOnly(n)}
                        >
                            {n ?? "All"}
                        </button>
                    ))}
                </div>
            ) : null}
            <ul data-rooms={rooms ? "" : undefined}>
                <li className="cl-rowhead lb" aria-hidden="true">
                    <span>Time</span>
                    <span>Class</span>
                    <span>{show.trainer ? "Coach" : ""}</span>
                    {rooms ? <span>Room</span> : null}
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
                            view={view}
                            rooms={rooms}
                            bookHref={bookHref}
                        />
                    ))
                )}
            </ul>
            <div className="cl-end" />
            {page && said(content.weekLinkLabel) ? (
                <div className="cl-week">
                    <SiteLink href={page} className="cl-ul cl-arrowlink">
                        {content.weekLinkLabel}
                        <Arrow size={14} />
                    </SiteLink>
                </div>
            ) : null}
        </>,
        <div role="group" aria-label="Day" className="cl-chips cl-days">
            {view.days.map((d, i) => {
                const w = dayWords(d);
                return (
                    <button
                        key={d}
                        type="button"
                        aria-pressed={i === view.day}
                        className="cl-chip cl-ul"
                        onClick={() => view.setDay(i)}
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
    view,
    rooms,
    bookHref,
}: {
    s: TimetableSession;
    view: WeekView;
    rooms: boolean;
    bookHref?: string;
}) {
    const { full, canWait, places, coach } = sessionState(s, view.show);
    const paidWith = view.paidWith[s.serviceId];
    const label = (word: string) => `${word}: ${s.serviceName}, ${s.time}`;
    // Book while there is a place; full, its waitlist where it keeps one.
    const go = !bookHref ? null : !full ? (
        <SiteLink
            href={sessionHref(bookHref, s)}
            className="cl-btn cl-sm"
            aria-label={label(view.bookWord)}
        >
            {view.bookWord}
        </SiteLink>
    ) : canWait ? (
        <SiteLink
            href={waitlistHref(bookHref, s)}
            className="cl-btn cl-bo cl-sm"
            aria-label={label(view.waitWord)}
        >
            {view.waitWord}
        </SiteLink>
    ) : null;
    // On a phone the coach and the room join the length's line.
    const under = [coach, rooms ? roomOf(s) : null].filter(Boolean);
    return (
        <li className="cl-trow">
            <span className="se cl-t">{s.time}</span>
            <div className="cl-what">
                <h3 className="se">{s.serviceName}</h3>
                <p className="cl-len">
                    {under.length > 0 ? (
                        <span>{`${under.join(" · ")} · `}</span>
                    ) : null}
                    {[`${s.durationMinutes} min`, levelWords(s.level)]
                        .filter(Boolean)
                        .join(" · ")}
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
            {rooms ? <span className="cl-rm">{roomOf(s)}</span> : null}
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

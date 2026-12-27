"use client";

import { levelWords } from "../../lib/timetable-read";
import { cn } from "../../lib/utils";
import { SiteLink } from "../../site-link";
import { useClassesHrefs } from "../classes-link";
import { clockParts } from "../ironworks/data";
import { said, StarText, Tick } from "../ironworks/parts";
import type { LookTimetableProps } from "../ironworks/timetable";
import { Round } from "../kit-scope";
import type { WeekRowProps } from "../week";
import {
    dayParts,
    rowAction,
    sessionState,
    todayIn,
    useWeekRead,
    useWeekView,
} from "../week";
import { Duo, Time } from "./parts";

/**
 * Pulse's week (board 5, "Timetable"): the styles as filter pills beside
 * the heading, the seven days as round tabs (the first "Today"), then one
 * row a class: the time set huge, what it is, who takes it and its level,
 * the places (the last few in pink), and Book, or the waitlist when it is
 * full. The list keeps the height of the week's fullest day. The read and
 * the picking are every look's (`../week`); the drawing is the board's.
 */
export function PulseTimetable(props: LookTimetableProps) {
    const { content, siteId, timetable } = props;
    const { week, failed, counts, retry } = useWeekRead(props);
    const frame = (body: React.ReactNode, filters?: React.ReactNode) => (
        <section className="pz pz-tt" aria-label="Timetable">
            <div className="pz-in">
                <div className="pz-head">
                    <div>
                        <Round content={content} />
                        <h2 className="d pz-h2">
                            <StarText
                                field="title"
                                text={said(content.title) ?? "Timetable"}
                            />
                        </h2>
                    </div>
                    {filters}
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
            failed ? (
                <div role="alert">
                    <p className="pz-note">
                        We couldn&apos;t load this week&apos;s classes right
                        now.
                    </p>
                    <button
                        type="button"
                        className="pz-btn pz-bo"
                        onClick={retry}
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
                </div>
            ),
        );
    }
    if (week.sessions.length === 0) {
        const empty = said(content.emptyText);
        return empty ? frame(<p className="pz-note">{empty}</p>) : null;
    }
    return <Week {...props} week={week} counts={counts} frame={frame} />;
}

function Week({
    content,
    week,
    counts,
    credit,
    bookHref,
    now,
    frame,
}: LookTimetableProps & {
    week: NonNullable<LookTimetableProps["timetable"]>;
    counts: boolean;
    frame: (
        body: React.ReactNode,
        filters?: React.ReactNode,
    ) => React.ReactNode;
}) {
    const view = useWeekView({ content, week, counts, credit });
    const { page } = useClassesHrefs();
    const today = todayIn(week, now);
    // The list keeps the height of the week's fullest day (the board's
    // own), so the page does not jump from day to day.
    const most = Math.max(
        ...view.days.map(
            (d) => week.sessions.filter((s) => s.date === d).length,
        ),
    );
    const dayName =
        view.date === today ? "today" : `on ${dayParts(view.date).dn}`;
    return frame(
        <>
            <div role="tablist" aria-label="Day" className="pz-days">
                {view.days.map((d, i) => {
                    const { dn, num } = dayParts(d);
                    return (
                        <button
                            key={d}
                            type="button"
                            role="tab"
                            aria-selected={i === view.day}
                            className="pz-chip pz-day"
                            onClick={() => view.setDay(i)}
                        >
                            {d === today ? "Today" : dn}
                            <span className="d">{num}</span>
                        </button>
                    );
                })}
            </div>
            <div
                className="pz-rows"
                role="tabpanel"
                style={{ "--pz-most": most } as React.CSSProperties}
            >
                {view.rows.length === 0 ? (
                    <p className="pz-note">
                        {view.only
                            ? `No ${view.only} classes ${dayName}. Try another day.`
                            : `No classes ${dayName}. Try another day.`}
                    </p>
                ) : (
                    view.rows.map((s) => (
                        <Row
                            key={`${s.serviceId}@${s.startAt}`}
                            s={s}
                            show={view.show}
                            bookHref={bookHref}
                            bookWord={view.bookWord}
                            waitWord={view.waitWord}
                            paidWith={view.paidWith[s.serviceId]}
                        />
                    ))
                )}
            </div>
            {page && said(content.weekLinkLabel) ? (
                <div className="pz-week">
                    <SiteLink href={page}>{content.weekLinkLabel}</SiteLink>
                </div>
            ) : null}
        </>,
        view.names.length > 1 ? (
            <div
                role="group"
                aria-label="Filter by style"
                className="pz-filters"
                // Too many to sit beside the heading: one row that scrolls.
                data-many={view.names.length > 5 ? "" : undefined}
            >
                {[null, ...view.names].map((n) => (
                    <button
                        key={n ?? "all"}
                        type="button"
                        aria-pressed={view.only === n}
                        className="pz-fchip"
                        onClick={() => view.setOnly(n)}
                    >
                        {n ?? "All styles"}
                    </button>
                ))}
            </div>
        ) : null,
    );
}

function Row(row: WeekRowProps) {
    const { s, paidWith } = row;
    const { t, ap } = clockParts(s.time);
    const { full, places, coach } = sessionState(s, row.show);
    const level = levelWords(s.level);
    const go = rowAction(row);
    return (
        <div className={cn("pz-row", full && "pz-full")}>
            <Time t={t} ap={ap} className="pz-t" />
            <div className="pz-what">
                <h3>{s.serviceName}</h3>
                {paidWith ? (
                    <span className="pz-tag pz-tag-in">
                        <Tick size={13} />
                        {paidWith}
                    </span>
                ) : null}
                <p className="pz-who">
                    {coach && s.staffPhotoUrl ? (
                        <Duo
                            image={{ src: s.staffPhotoUrl }}
                            alt=""
                            sizes="32px"
                            className="pz-facepic"
                        />
                    ) : coach ? (
                        <span className="pz-face" aria-hidden="true">
                            {coach.charAt(0)}
                        </span>
                    ) : null}
                    <span>
                        {[coach, `${s.durationMinutes} min`]
                            .filter(Boolean)
                            .join(" · ")}
                    </span>
                    {level ? <span className="pz-level">{level}</span> : null}
                </p>
            </div>
            <div className="pz-state">
                {full ? (
                    <span className="pz-tag pz-tag-full">Full</span>
                ) : places ? (
                    <span
                        className={cn(
                            "pz-places",
                            s.placesLeft <= 3 && "pz-low",
                        )}
                    >
                        {places.text}
                    </span>
                ) : null}
                {go ? (
                    <SiteLink
                        href={go.href}
                        className={cn(
                            "pz-btn pz-sm",
                            go.wait ? "pz-bo" : "pz-bv",
                        )}
                        aria-label={go.label}
                    >
                        {go.word}
                    </SiteLink>
                ) : null}
            </div>
        </div>
    );
}

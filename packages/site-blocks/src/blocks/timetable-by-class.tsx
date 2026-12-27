"use client";

import type { LookId } from "@saroh/block-contract";

import { clockWords } from "../lib/clock";
import { Emphasised } from "../lib/emphasis";
import type { PublicTimetable, TimetableSession } from "../lib/timetable-read";
import { dayLabel, placesWord, sessionHref } from "../lib/timetable-read";
import { cn } from "../lib/utils";
import { SiteLink } from "../site-link";
import { LAYOUT_SECTION, layoutButton, layoutH2 } from "./layout-kit";
import { formatDuration } from "./service-words";
import type { TimetableShow } from "./timetable-look";
import {
    actionName,
    offersWaitlist,
    sessionPrice,
    waitlistHref,
} from "./timetable-look";

/**
 * The Timetable's `byClass` layout (5 Dec board FTB-Timetable E): each
 * class once, as a card with its length and price, who takes it and its
 * next three dates (each with its places left) under
 * it. A date with a place is one link into the booking page at that
 * class, day and time ("Book"); a full one says "Full" and, for a class,
 * links to its waitlist on the booking page ("Waitlist"), which holds a
 * freed place by email, unless the section's "Offer the waitlist" is off
 * (`showWaitlist`, 5 Dec). The words are the merchant's when set.
 * Places are said in words, never by colour alone. For a business with a
 * few classes a week; the week grid stays for a busy one.
 *
 * While the business sells class packs (`packs`, D19) a line under the
 * cards says so and links to where they are bought, in the merchant's
 * words when set.
 */

/** The pack line's default words (D19). */
export const PACK_LINE = "Coming often? A class pack covers these classes.";
export const PACK_LINK = "See the class pack";

/** Where packs are bought and the line's words; null, no line. */
export interface TimetablePacks {
    href: string;
    line?: string;
    linkLabel?: string;
}

interface ClassCard {
    id: string;
    name: string;
    description: string | null;
    /** "1 hr · ₹800": its length, and its price when it has one. */
    facts: string;
    staff: string[];
    next: TimetableSession[];
}

/** Each class once, in the order its first session comes. */
export function classesOf(sessions: readonly TimetableSession[]): ClassCard[] {
    const byId = new Map<string, ClassCard>();
    const sorted = [...sessions].sort((a, b) =>
        a.startAt.localeCompare(b.startAt),
    );
    for (const s of sorted) {
        const entry = byId.get(s.serviceId) ?? {
            id: s.serviceId,
            name: s.serviceName,
            description: s.serviceDescription?.trim()
                ? s.serviceDescription.trim()
                : null,
            // The class's length and price, as every other layout says them.
            facts: [formatDuration(s.durationMinutes), sessionPrice(s)]
                .filter(Boolean)
                .join(" · "),
            staff: [],
            next: [],
        };
        if (s.staffName && !entry.staff.includes(s.staffName)) {
            entry.staff.push(s.staffName);
        }
        if (entry.next.length < 3) entry.next.push(s);
        byId.set(s.serviceId, entry);
    }
    return Array.from(byId.values());
}

export function TimetableByClass({
    look,
    title,
    lede,
    week,
    show,
    packs = null,
}: {
    look?: LookId;
    title: string;
    lede: string | null;
    week: PublicTimetable;
    show: TimetableShow;
    packs?: TimetablePacks | null;
}) {
    const classes = classesOf(week.sessions);
    return (
        <section
            data-timetable-by-class=""
            className={cn(LAYOUT_SECTION, "text-site-fg grid gap-8")}
        >
            <div className="grid max-w-[60ch] gap-3">
                <h2 data-site-title="" className={layoutH2(look)}>
                    <Emphasised text={title} />
                </h2>
                {lede ? (
                    <p className="text-site-body text-[17px] leading-relaxed">
                        {lede}
                    </p>
                ) : null}
            </div>
            <ul
                // Fills the row (DEC-295): two classes take half each at a
                // desk, never two cards and an empty third column.
                className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))]"
            >
                {classes.map((c) => (
                    <li
                        key={c.id}
                        className="border-site-border bg-site-surface grid content-start gap-5 rounded-[calc(var(--site-radius)*1.4)] border p-5 min-[700px]:p-8"
                    >
                        <div className="grid gap-1.5">
                            <h3 className="font-site-heading text-[22px] font-semibold leading-snug [overflow-wrap:anywhere]">
                                {c.name}
                            </h3>
                            {c.description ? (
                                <p className="text-site-body line-clamp-3 text-[15px] leading-relaxed">
                                    {c.description}
                                </p>
                            ) : null}
                            <p
                                data-timetable-class-facts=""
                                className="text-site-fg text-[15px] font-semibold tabular-nums"
                            >
                                {c.facts}
                            </p>
                            {show.trainer && c.staff.length > 0 ? (
                                <p className="text-site-muted text-[15px]">
                                    with {c.staff.join(" and ")}
                                </p>
                            ) : null}
                        </div>
                        <ul className="grid">
                            {c.next.map((s) => (
                                <li
                                    key={s.startAt}
                                    className="border-site-border border-t"
                                >
                                    <ClassDate
                                        session={s}
                                        show={show}
                                        look={look}
                                    />
                                </li>
                            ))}
                        </ul>
                    </li>
                ))}
            </ul>
            {packs ? (
                <p className="text-site-muted mt-6 text-[15px]">
                    {packs.line ?? PACK_LINE}{" "}
                    <SiteLink
                        href={packs.href}
                        className="text-site-fg focus-visible:ring-site-fg focus-visible:ring-offset-site-bg rounded-[var(--site-radius)] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                    >
                        {packs.linkLabel ?? PACK_LINK}
                    </SiteLink>
                </p>
            ) : null}
        </section>
    );
}

/**
 * What a session offers (5 Dec): its places in words, whether it is full
 * and offers its waitlist (classes only, while the owner offers them),
 * where Book or the waitlist goes, the button's words and its name for a
 * screen reader. Shared by By class and the week's layouts.
 */
export function sessionAct(session: TimetableSession, show: TimetableShow) {
    const when = `${dayLabel(session.date, true)}, ${clockWords(session.time)}`;
    const full = session.placesLeft <= 0;
    const waitlist = full && offersWaitlist(session, show);
    const word = placesWord(session, show.places, show.placesFrom);
    const href = !show.bookHref
        ? undefined
        : full
          ? waitlist
              ? waitlistHref(show.bookHref, session)
              : undefined
          : sessionHref(show.bookHref, session);
    const action = full
        ? waitlist
            ? (show.waitlistWord ?? "Waitlist")
            : null
        : (show.bookWord ?? "Book");
    const name = full
        ? actionName(
              show.waitlistWord,
              "Join the waitlist: ",
              `${session.serviceName}, ${when}`,
          )
        : actionName(show.bookWord, "Book ", `${session.serviceName}, ${when}`);
    return { when, full, waitlist, word, href, action, name };
}

/** One date of a class: when, its places in words, and Book or Waitlist. */
function ClassDate({
    session,
    show,
    look,
}: {
    session: TimetableSession;
    show: TimetableShow;
    look?: LookId;
}) {
    const { when, full, waitlist, word, href, action, name } = sessionAct(
        session,
        show,
    );
    const status = full
        ? waitlist
            ? "Full, join the waitlist"
            : "Full"
        : (word?.text ?? "Open");
    const body = (
        <>
            <span className="grid min-w-0 gap-0.5">
                <b className="text-[16px] font-semibold">{when}</b>
                <small
                    data-places={full ? "full" : (word?.tone ?? "open")}
                    className={cn(
                        "text-[14px]",
                        full ? "text-site-fg" : "text-site-muted",
                    )}
                >
                    {status}
                </small>
            </span>
            {href && action ? (
                <span
                    aria-hidden="true"
                    className={layoutButton(
                        look,
                        full ? "outline" : "fill",
                        "pointer-events-none px-4",
                    )}
                >
                    {action}
                </span>
            ) : null}
        </>
    );
    const row =
        "grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5";
    return href ? (
        <a
            href={href}
            aria-label={name}
            className={cn(
                row,
                "hover:bg-site-bg/60 focus-visible:ring-site-fg focus-visible:ring-offset-site-bg -mx-2 rounded-[var(--site-radius)] px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
            )}
        >
            {body}
        </a>
    ) : (
        <div className={row}>{body}</div>
    );
}

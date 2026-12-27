"use client";

import { useCallback, useEffect, useState } from "react";

import type {
    LookId,
    RenderedTimetable,
    SiteLookId,
} from "@saroh/block-contract";
import { resolveVariant } from "@saroh/block-contract";

import { DEFAULT_API_URL } from "../api-url";
import { BatchesSection } from "../batches/batches-section";
import type { BatchActions, PublicBatches } from "../batches/model";
import type { CreditFor } from "../booking-flow/api";
import { useBrowserNow } from "../lib/browser-now";
import { Emphasised } from "../lib/emphasis";
import type { PublicTimetable, TimetableSession } from "../lib/timetable-read";
import {
    isPublicTimetable,
    isWeekday,
    placesFromOf,
    timetableQuery,
    weekCounts,
} from "../lib/timetable-read";
import { cn } from "../lib/utils";
import { showsCount } from "../live/live-state";
import { checkedWords } from "../live/live-words";
import { refreshLiveRead, useLiveRead } from "../live/use-live-read";
import type { LookProps } from "../look-context";
import type { BusinessReach } from "../reach-links";
import { LAYOUT_SECTION, layoutH2 } from "./layout-kit";
import type { TimetablePacks } from "./timetable-by-class";
import { TimetableByClass } from "./timetable-by-class";
import { TimetableDays } from "./timetable-days";
import { LookTimetable, LookTimetableNote } from "./timetable-look";
import { TimetableToday } from "./timetable-today";
import { WeekColumns, WeekRows, weekRange } from "./timetable-week";

/**
 * `timetable` v1 — the week's class sessions, read live (industry templates
 * U2), as the gym design draws its week.
 *
 *   GET ${apiUrl}/public/sites/:siteId/timetable[?services=a,b]
 *
 * The sessions are the booking page's own for seven days, so every one here
 * is one the booking page offers. Each says its class, who takes it and its
 * places — "Full" and "Fills fast · 2 left" in WORDS, never colour alone —
 * and a session with a place is a link into the booking page with that
 * class, day and time chosen. A full one is listed and not a link.
 *
 * Looks: `grid` — days across and times down from the large breakpoint, day
 * by day below it (the same list as `list`), so a phone never scrolls
 * sideways; `list` — day by day at every width; `accent` (template polish)
 * — the grid with the sessions that fill set on the accent and still saying
 * "Fills fast" or "Full" in words, times in the mono face.
 *
 * `weekdaysOnly` leaves the weekend off; `showCounts` opens the line under
 * the title with "13 sessions across 5 days", counted from the week shown,
 * and gives the accent look a key for its filled cells.
 *
 * - no sessions this week, Appointments off, or a live render that could
 *   not tell its site: the block renders NOTHING;
 * - the read fails: the block's own error state, with a retry;
 * - `siteId` undefined (the editor's canvas with no site live): it says what
 *   will show, instead of inventing classes;
 * - `timetable` given: drawn without a fetch (catalog, tests).
 *
 * UNDER A LOOK (DEC-172, U7) the week is the look's (`timetable-look.tsx`):
 * every row with its price and an outline Book of 44px, places left only
 * when 5 or fewer, and Join the waitlist on a full class. Classic draws
 * exactly as before.
 *
 * Drawn from `--site-*` only; gates G2 and G7 fail the build otherwise.
 */

/** What the section is called when the merchant left the title empty. */
export const TIMETABLE_TITLE = "This week";

type LoadState =
    | { kind: "loading" }
    | { kind: "ready"; timetable: PublicTimetable }
    | { kind: "error" };

function said(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}

/** The By class layout's pack line (D19): only with somewhere to buy. */
function packLineOf(
    content: RenderedTimetable,
    href: string | null | undefined,
): TimetablePacks | null {
    if (!href) return null;
    const line = said(content.packLine);
    const linkLabel = said(content.packLinkLabel);
    return {
        href,
        ...(line ? { line } : {}),
        ...(linkLabel ? { linkLabel } : {}),
    };
}

/**
 * The section's waitlist switch and its words for the rows' buttons (5
 * Dec), each absent unless set, so a section that set none draws as before.
 */
function wordsOf(content: RenderedTimetable): {
    waitlist?: boolean;
    bookWord?: string;
    waitlistWord?: string;
} {
    const bookWord = said(content.bookLabel);
    const waitlistWord = said(content.waitlistLabel);
    return {
        ...(content.showWaitlist === false ? { waitlist: false } : {}),
        ...(bookWord ? { bookWord } : {}),
        ...(waitlistWord ? { waitlistWord } : {}),
    };
}

type TimetableProps = LookProps & {
    /** A gym look that lays the batches out itself (Ironworks, DEC-317). */
    dress?: SiteLookId;
    /**
     * Under a look, the signed-in customer's class credit, read in the
     * browser with their session (the booking page's own read), so a row
     * their pack covers says "1 pack class" (U7). Absent: prices only.
     */
    credit?: CreditFor;
    content: RenderedTimetable;
    siteId?: string | null;
    apiUrl?: string;
    /** The site's booking page. Without one, sessions are not links. */
    bookHref?: string;
    /**
     * Where class packs are bought, while the business sells some (D19):
     * the By class layout's line links there. Absent or null, no line.
     */
    packsHref?: string | null;
    /** A sample week to draw instead of fetching (catalog, tests). */
    timetable?: PublicTimetable;
    /** The moment Done and the now line are worked out for. Tests pin it. */
    now?: Date;
    /** The `batches` look (DEC-315): sample batches to draw (catalog, gallery). */
    batches?: PublicBatches;
    /** The `batches` look on a live site: signing in and joining. */
    batchActions?: BatchActions | null;
    /** How to reach the business, for an empty batches list. */
    reach?: BusinessReach | null;
};

/**
 * The block. Under a look on a live site the week is a live fact (U8's
 * `useLiveRead`: one read per page, read again while in view, counts
 * only while fresh); otherwise it is read as it always was.
 */
export default function TimetableSection(props: TimetableProps) {
    if (resolveVariant("timetable", props.content) === "batches") {
        return (
            <BatchesSection
                content={props.content}
                look={props.look}
                dress={props.dress}
                siteId={props.siteId}
                apiUrl={props.apiUrl}
                bookHref={props.bookHref}
                batches={props.batches}
                actions={props.batchActions}
                reach={props.reach}
                now={props.now}
            />
        );
    }
    if (props.look && typeof props.siteId === "string" && !props.timetable) {
        return (
            <LiveLookTimetable
                {...props}
                look={props.look}
                siteId={props.siteId}
            />
        );
    }
    return <TimetableBlock {...props} />;
}

/** The week a section shows: Monday to Friday when it says so. */
function shownWeek(
    content: RenderedTimetable,
    timetable: PublicTimetable,
): { week: PublicTimetable; days: string[] } {
    const week: PublicTimetable =
        content.weekdaysOnly === true
            ? {
                  ...timetable,
                  days: timetable.days.filter(isWeekday),
                  sessions: timetable.sessions.filter((s) => isWeekday(s.date)),
              }
            : timetable;
    const days = week.days.length > 0 ? week.days : uniqueDays(week.sessions);
    return { week, days };
}

/** The line under a look's title: the week's count and the merchant's. */
function lookLede(
    content: RenderedTimetable,
    week: PublicTimetable,
): string | null {
    const counts = content.showCounts
        ? weekCounts(week.sessions, placesFromOf(content))
        : null;
    const lede = [counts ? `${counts.line}.` : null, said(content.intro)]
        .filter(Boolean)
        .join(" ");
    return lede || null;
}

/**
 * A look's week on a live site, read in the browser as a live fact. The
 * server and the first paint draw "loading" (the cached page holds no
 * session, no count and no pack words); places left show only while the
 * answer is under a minute old, with when they were checked.
 */
function LiveLookTimetable({
    content,
    siteId,
    apiUrl = DEFAULT_API_URL,
    bookHref,
    look,
    credit,
    packsHref,
}: TimetableProps & { look: LookId; siteId: string }) {
    const url = `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/timetable${timetableQuery(content.serviceIds)}`;
    const read = useLiveRead(url, parseTimetable);
    const title = said(content.title) ?? TIMETABLE_TITLE;
    if (read.data === undefined) {
        return read.status === "failed" ? (
            <LookTimetableNote
                content={content}
                look={look}
                title={title}
                lede={said(content.intro)}
                failed
                onRetry={() => refreshLiveRead(url)}
            >
                We couldn&apos;t load this week&apos;s classes right now.
            </LookTimetableNote>
        ) : (
            <LookTimetableNote
                content={content}
                look={look}
                title={title}
                lede={said(content.intro)}
            >
                Loading this week&apos;s classes…
            </LookTimetableNote>
        );
    }
    const { week, days } = shownWeek(content, read.data);
    if (week.sessions.length === 0) {
        const empty = said(content.emptyText);
        return empty ? (
            <LookTimetableNote
                content={content}
                look={look}
                title={title}
                lede={said(content.intro)}
                empty
            >
                {empty}
            </LookTimetableNote>
        ) : null;
    }
    const counts = showsCount(read.status);
    const show = {
        trainer: content.showTrainer !== false,
        // A count only while the answer is fresh (U8).
        places: content.showPlacesLeft !== false && counts,
        bookHref,
        placesFrom: placesFromOf(content),
        ...wordsOf(content),
    };
    if (resolveVariant("timetable", content) === "byClass") {
        return (
            <TimetableByClass
                look={look}
                title={title}
                lede={lookLede(content, week)}
                week={week}
                show={show}
                packs={packLineOf(content, packsHref)}
            />
        );
    }
    if (resolveVariant("timetable", content) === "today") {
        return (
            <TimetableToday
                content={content}
                look={look}
                title={title}
                lede={said(content.intro)}
                week={week}
                show={show}
                weekWord={said(content.weekLinkLabel) ?? undefined}
                emptyWord={said(content.emptyText) ?? undefined}
            />
        );
    }
    const Week =
        resolveVariant("timetable", content) === "days"
            ? TimetableDays
            : LookTimetable;
    return (
        <Week
            content={content}
            look={look}
            title={title}
            lede={lookLede(content, week)}
            week={week}
            days={days}
            show={show}
            checked={
                counts && read.fetchedAt !== undefined
                    ? `Places ${checkedWords(read.fetchedAt, week.timezone).toLowerCase()}`
                    : null
            }
            credit={credit}
        />
    );
}

function parseTimetable(body: unknown): PublicTimetable | undefined {
    return isPublicTimetable(body) ? body : undefined;
}

function TimetableBlock({
    content,
    siteId,
    apiUrl = DEFAULT_API_URL,
    bookHref,
    timetable: given,
    look: siteLook,
    credit,
    now: pinned,
    packsHref,
}: TimetableProps) {
    // A sample week (catalog, tests) is not today's: Done and the now line
    // are read against the clock only for a live read, or a pinned moment.
    const browserNow = useBrowserNow(pinned);
    const now = given && !pinned ? null : browserNow;
    const query = timetableQuery(content.serviceIds);
    const [state, setState] = useState<LoadState>(
        given ? { kind: "ready", timetable: given } : { kind: "loading" },
    );

    const load = useCallback(async (): Promise<LoadState> => {
        if (!siteId) return { kind: "error" };
        try {
            const res = await fetch(
                `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/timetable${query}`,
                { headers: { accept: "application/json" } },
            );
            if (!res.ok) return { kind: "error" };
            const body: unknown = await res.json().catch(() => null);
            return isPublicTimetable(body)
                ? { kind: "ready", timetable: body }
                : { kind: "error" };
        } catch {
            return { kind: "error" };
        }
    }, [apiUrl, siteId, query]);

    useEffect(() => {
        if (given || !siteId) return;
        let active = true;
        void load().then((next) => {
            if (active) setState(next);
        });
        return () => {
            active = false;
        };
    }, [given, siteId, load]);

    const title = said(content.title) ?? TIMETABLE_TITLE;
    const intro = said(content.intro);

    if (!given && siteId === undefined) {
        return (
            <Frame title={title} intro={intro}>
                <Note>
                    This week&apos;s classes show here on your live site, with
                    who takes each and the places left.
                </Note>
            </Frame>
        );
    }
    if (!given && siteId === null) return null;
    if (state.kind === "loading") {
        return (
            <Frame title={title} intro={intro}>
                <Note busy>Loading this week&apos;s classes…</Note>
            </Frame>
        );
    }
    if (state.kind === "error") {
        return (
            <Frame title={title} intro={intro}>
                <Note
                    action={
                        <button
                            type="button"
                            onClick={() => {
                                setState({ kind: "loading" });
                                void load().then(setState);
                            }}
                            className={textButton}
                        >
                            Try again
                        </button>
                    }
                >
                    We couldn&apos;t load this week&apos;s classes right now.
                </Note>
            </Frame>
        );
    }

    const look = resolveVariant("timetable", content);
    // Monday to Friday only (template polish): the weekend left off.
    const { week, days } = shownWeek(content, state.timetable);
    if (week.sessions.length === 0) {
        // A Timetable page's own section says so, never a blank page.
        const empty = said(content.emptyText);
        if (!empty) return null;
        return siteLook ? (
            <LookTimetableNote
                content={content}
                look={siteLook}
                title={title}
                lede={intro}
                empty
            >
                {empty}
            </LookTimetableNote>
        ) : (
            <Frame title={title} intro={intro}>
                <Note>{empty}</Note>
            </Frame>
        );
    }
    const accent = look === "accent";
    const placesFrom = placesFromOf(content);
    const show: Show = {
        trainer: content.showTrainer !== false,
        places: content.showPlacesLeft !== false,
        bookHref,
        accent,
        placesFrom,
        now,
        ...wordsOf(content),
    };
    const grid = look === "grid" || accent;
    const counts = content.showCounts
        ? weekCounts(week.sessions, placesFrom)
        : null;

    if (look === "byClass") {
        return (
            <TimetableByClass
                look={siteLook}
                title={title}
                lede={siteLook ? lookLede(content, week) : intro}
                week={week}
                show={show}
                packs={packLineOf(content, packsHref)}
            />
        );
    }
    if (look === "today") {
        return (
            <TimetableToday
                content={content}
                look={siteLook}
                title={title}
                lede={siteLook ? lookLede(content, week) : intro}
                week={week}
                show={show}
                weekWord={said(content.weekLinkLabel) ?? undefined}
                emptyWord={said(content.emptyText) ?? undefined}
                now={pinned}
                clock={!given || pinned !== undefined}
            />
        );
    }

    if (siteLook) {
        const Week = look === "days" ? TimetableDays : LookTimetable;
        return (
            <Week
                content={content}
                look={siteLook}
                title={title}
                lede={lookLede(content, week)}
                week={week}
                days={days}
                show={{
                    trainer: show.trainer,
                    places: show.places,
                    bookHref,
                    placesFrom,
                    ...wordsOf(content),
                }}
                credit={credit}
            />
        );
    }

    return (
        <Frame
            title={title}
            intro={intro}
            range={weekRange(days)}
            counts={counts?.line ?? null}
            legend={
                accent && counts && counts.filling > 0
                    ? `${counts.filling} of them fill fast`
                    : null
            }
        >
            {grid ? (
                <>
                    <div className="hidden lg:block">
                        <WeekColumns days={days} week={week} show={show} />
                    </div>
                    <div className="lg:hidden">
                        <WeekRows days={days} week={week} show={show} />
                    </div>
                </>
            ) : (
                <WeekRows days={days} week={week} show={show} />
            )}
        </Frame>
    );
}

interface Show {
    trainer: boolean;
    places: boolean;
    bookHref?: string;
    /** The accent look (template polish): filling sessions on the accent. */
    accent?: boolean;
    /** Places left from this many down (KD8); absent, a fifth. */
    placesFrom?: number;
    waitlist?: boolean;
    bookWord?: string;
    waitlistWord?: string;
    /** The browser's clock (null before it is read): Done and the now line. */
    now?: number | null;
}

function uniqueDays(sessions: TimetableSession[]): string[] {
    return Array.from(new Set(sessions.map((s) => s.date))).sort();
}

const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

const textButton = cn(
    "coarse:inline-flex coarse:min-h-11 coarse:items-center cursor-pointer rounded-[var(--site-radius)] text-sm font-semibold text-site-accent-text underline-offset-4 hover:underline",
    focusRing,
);

/**
 * The week's frame (boards FTB-Timetable A, B, D; DEC-295): the heading at
 * the section size, the counts and the owner's line under it, the days
 * shown on the right, then the week.
 */
function Frame({
    title,
    intro,
    range = null,
    counts = null,
    legend = null,
    children,
}: {
    title: string;
    intro: string | null;
    /** "7 to 13 December": the days the week shows. */
    range?: string | null;
    /** "13 sessions across 5 days", counted from the week (template polish). */
    counts?: string | null;
    /** The accent look's key: a swatch and "4 of them fill fast". */
    legend?: string | null;
    children: React.ReactNode;
}) {
    const lede =
        counts || intro ? (
            <p className="text-site-body max-w-[54ch] text-[16px] leading-relaxed md:text-[17px]">
                {counts ? `${counts}.` : null}
                {counts && intro ? " " : null}
                {intro}
            </p>
        ) : null;
    return (
        <section className={cn(LAYOUT_SECTION, "text-site-fg")}>
            <h2 data-site-title="" className={layoutH2()}>
                <Emphasised text={title} />
            </h2>
            {lede || range || legend ? (
                <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
                    {lede ?? <span />}
                    {legend || range ? (
                        <div className="grid justify-items-end gap-1">
                            {legend ? (
                                <p
                                    data-timetable-legend=""
                                    className="text-site-body flex items-center gap-2 text-[14px]"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="bg-site-accent inline-block size-[11px] shrink-0"
                                    />
                                    {legend}
                                </p>
                            ) : null}
                            {range ? (
                                <p
                                    data-timetable-range=""
                                    className="text-site-muted text-[14px]"
                                >
                                    {range}
                                </p>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            ) : null}
            <div className="mt-7 md:mt-8">{children}</div>
        </section>
    );
}

function Note({
    busy = false,
    action,
    children,
}: {
    busy?: boolean;
    action?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <div
            role={action ? "alert" : "status"}
            aria-busy={busy || undefined}
            className="border-site-border text-site-body grid justify-items-start gap-2 rounded-[calc(var(--site-radius)*1.4)] border border-dashed p-5 text-sm leading-relaxed"
        >
            <p>{children}</p>
            {action ?? null}
        </div>
    );
}

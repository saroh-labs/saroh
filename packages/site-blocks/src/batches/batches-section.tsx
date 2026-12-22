"use client";

import type {
    LookId,
    RenderedTimetable,
    SiteLookId,
} from "@saroh/block-contract";
import { sectionFrameOf } from "@saroh/block-contract";
import { useCallback, useEffect, useState } from "react";

import { Sheet, sheetAltButton, sheetButton } from "../account/sheet";
import { DEFAULT_API_URL } from "../api-url";
import {
    FRONT_TYPE,
    frontButton,
    LookEyebrow,
    said,
} from "../blocks/look-front";
import { lookPriceWords } from "../blocks/service-words";
import { zoneName } from "../booking-flow/flow-helpers";
import type { OfferedCredit } from "../booking-flow/model";
import { focusRing, quietFill } from "../booking-flow/styles";
import { ordinal } from "../booking-flow/waitlist";
import { clockValue } from "../lib/clock";
import { Emphasised } from "../lib/emphasis";
import { payInPersonWords } from "../lib/pay-in-person";
import { dayLabel, sessionHref } from "../lib/timetable-read";
import { cn } from "../lib/utils";
import { FlowBatchCards, FlowBatchesHead } from "../looks/flow/prices";
import {
    IronworksBatchCards,
    IronworksBatchesHead,
} from "../looks/ironworks/prices";
import { useSignInFirst } from "../prices/flow";
import type { BusinessReach } from "../reach-links";
import type {
    BatchActions,
    BatchFilter,
    BatchJoined,
    MemberBatches,
    PublicBatch,
    PublicBatches,
} from "./model";
import {
    batchIcs,
    capWords,
    daysText,
    doneWords,
    firstClassOn,
    heldUntilWords,
    inFilter,
    isPublicBatches,
    joinLabel,
    lengthText,
    payRow,
    signedInPlan,
    startChoices,
    timeText,
    waitlistWords,
    weekLetters,
} from "./model";

/**
 * `timetable` with the `batches` variant (DEC-315, FD-VG6-1A, FD-VG6-2A):
 * the business's weekly batches, each read once as a card with its days
 * lit and its places left, opening its own view with this week's single
 * classes under day headings; joining is one sheet. Read live from
 * `GET public/sites/:siteId/batches`; what a signed-in member may pay with
 * comes through the site's server (`actions`), so the cached page is the
 * same for everyone. Drawn from `--site-*` only (G2, G7).
 *
 * - editor canvas with no site: says what will show, invents nothing;
 * - loading: cards hold their size; failed: a retry; no batches: the
 *   timetable is on its way, with the business's phone when it has one.
 */

const DEFAULT_TITLE = "Classes";
const DEFAULT_INTRO =
    "Join a batch once and your place is kept every week. Or book a single class.";

type Load =
    | { kind: "loading" }
    | { kind: "ready"; data: PublicBatches }
    | { kind: "error" };

type Standing =
    | { kind: "none" }
    | { kind: "loading" }
    | { kind: "ready"; data: MemberBatches }
    | { kind: "failed" };

function button(
    look: LookId | undefined,
    kind: "fill" | "outline",
    extra?: string,
): string {
    if (look)
        return frontButton(
            look,
            kind,
            cn("px-5 text-[15px] font-semibold", extra),
        );
    return cn(
        "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[var(--site-radius)] px-5 text-[15px] font-semibold active:opacity-80",
        focusRing,
        kind === "fill"
            ? "bg-site-accent text-site-accent-fg hover:opacity-90"
            : "border-site-border text-site-fg border hover:bg-site-surface",
        extra,
    );
}

function placesWords(b: PublicBatch): string | null {
    if (b.full) return "Full · waitlist";
    if (b.placesLeft === null) return null;
    return `${b.placesLeft} ${b.placesLeft === 1 ? "place" : "places"} left`;
}

function Letters({ days }: { days: number[] }) {
    return (
        <p
            aria-hidden="true"
            className="font-site-body flex gap-1.5 text-[13px] tabular-nums tracking-wide"
        >
            {weekLetters(days).map((d) => (
                <span
                    key={d.day}
                    className={
                        d.on ? "text-site-fg font-bold" : "text-site-muted"
                    }
                >
                    {d.letter}
                </span>
            ))}
        </p>
    );
}

export interface BatchesSectionProps {
    content: RenderedTimetable;
    look?: LookId;
    /** A gym look that lays the batches out itself (Ironworks, DEC-317). */
    dress?: SiteLookId;
    siteId?: string | null;
    apiUrl?: string;
    bookHref?: string;
    /** Sample batches to draw instead of fetching (catalog, gallery, tests). */
    batches?: PublicBatches;
    actions?: BatchActions | null;
    reach?: BusinessReach | null;
    now?: Date;
}

export function BatchesSection({
    content,
    look,
    dress,
    siteId,
    apiUrl = DEFAULT_API_URL,
    bookHref = "/book",
    batches: given,
    actions = null,
    reach,
    now: pinned,
}: BatchesSectionProps) {
    const [load, setLoad] = useState<Load>(
        given ? { kind: "ready", data: given } : { kind: "loading" },
    );
    const fetchBatches = useCallback(async (): Promise<Load> => {
        if (!siteId) return { kind: "error" };
        try {
            const res = await fetch(
                `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/batches`,
                { headers: { accept: "application/json" } },
            );
            const body: unknown = res.ok
                ? await res.json().catch(() => null)
                : null;
            return isPublicBatches(body)
                ? { kind: "ready", data: body }
                : { kind: "error" };
        } catch {
            return { kind: "error" };
        }
    }, [apiUrl, siteId]);
    useEffect(() => {
        if (given || !siteId) return;
        let live = true;
        void fetchBatches().then((next) => live && setLoad(next));
        return () => {
            live = false;
        };
    }, [given, siteId, fetchBatches]);

    const signIn = useSignInFirst(actions);
    const [standing, setStanding] = useState<Standing>({ kind: "none" });
    const [taking, setTaking] = useState(false);
    // Leave (DEC-315): asked once in place, then done.
    const [leaving, setLeaving] = useState<"ask" | "busy" | null>(null);
    const [left, setLeft] = useState<string | null>(null);
    const [leaveProblem, setLeaveProblem] = useState<string | null>(null);
    const [takeProblem, setTakeProblem] = useState<string | null>(null);
    const who = signIn.customer;
    useEffect(() => {
        if (!actions || !who) return;
        let live = true;
        void actions.standing().then((r) => {
            if (live)
                setStanding(
                    r.ok
                        ? { kind: "ready", data: r.value }
                        : { kind: "failed" },
                );
        });
        return () => {
            live = false;
        };
    }, [actions, who]);

    const [filter, setFilter] = useState<BatchFilter>("all");
    const [openId, setOpenId] = useState<string | null>(null);
    const [sheet, setSheet] = useState<"week" | "one" | null>(null);
    // A batch named in the address opens (sign-in comes back to it).
    useEffect(() => {
        const q = new URLSearchParams(window.location.search);
        const id = q.get("batch");
        /* eslint-disable react-hooks/set-state-in-effect -- read once after hydration */
        if (id) setOpenId(id);
        if (id && q.get("join") === "1") setSheet("week");
        /* eslint-enable react-hooks/set-state-in-effect */
    }, []);
    function show(id: string | null, join = false) {
        setOpenId(id);
        const url = new URL(window.location.href);
        if (id) url.searchParams.set("batch", id);
        else url.searchParams.delete("batch");
        if (join) url.searchParams.set("join", "1");
        else url.searchParams.delete("join");
        window.history.replaceState(null, "", url.toString());
    }

    const title = said(content.title) ?? DEFAULT_TITLE;
    const intro = said(content.intro) ?? DEFAULT_INTRO;
    const h2 = look
        ? FRONT_TYPE[look].h2
        : "text-site-fg font-site-heading text-[34px] font-semibold leading-tight sm:text-[46px]";

    const iron = dress === "ironworks";
    const flow = dress === "flow";
    // `house`: a batch opened, which the house's own frame draws (Flow's
    // ink section is its board's cards; the detail is the house's piece).
    const frame = (body: React.ReactNode, house = false) =>
        flow && !house ? (
            <>
                <section
                    data-site-batches=""
                    className="fl fl-s fl-dark fl-batches"
                    aria-label="Batches"
                >
                    <FlowBatchesHead
                        eyebrow={sectionFrameOf(content).eyebrow}
                        title={title}
                        intro={said(content.intro)}
                    />
                    {body}
                </section>
                {signIn.sheet}
            </>
        ) : iron ? (
            <section
                data-site-batches=""
                className="iw iw-pad iw-batches"
                aria-label="Batches"
            >
                <div className="iw-in">
                    <IronworksBatchesHead
                        title={title}
                        intro={said(content.intro)}
                    />
                    {body}
                </div>
                {signIn.sheet}
            </section>
        ) : (
            <section
                data-site-batches=""
                className="text-site-fg w-full py-[var(--site-section-padding)]"
            >
                <div className="max-w-site-content mx-auto w-full px-[var(--site-page-margin,20px)]">
                    <div className="grid gap-3 pb-6">
                        {look ? (
                            <LookEyebrow content={content} look={look} />
                        ) : null}
                        <h2 data-site-title="" className={h2}>
                            <Emphasised text={title} />
                        </h2>
                        <p className="text-site-body max-w-[60ch] text-[16px] leading-relaxed">
                            {intro}
                        </p>
                    </div>
                    {body}
                </div>
                {signIn.sheet}
            </section>
        );

    if (!given && siteId === undefined) {
        return frame(
            <p className="text-site-body border-site-border rounded-[var(--site-radius)] border border-dashed p-5 text-[15px]">
                Your weekly batches show here on your live site, with their
                days, times and places left.
            </p>,
        );
    }
    if (!given && siteId === null) return null;
    if (load.kind === "loading") {
        return frame(
            <div
                aria-busy="true"
                role="status"
                className="grid gap-3 sm:grid-cols-2"
            >
                <span className="sr-only">Loading the classes…</span>
                {[0, 1, 2, 3].map((i) => (
                    <div
                        key={i}
                        className={cn(
                            "h-[168px] rounded-[var(--site-radius)]",
                            quietFill,
                        )}
                    />
                ))}
            </div>,
        );
    }
    if (load.kind === "error") {
        return frame(
            <div
                role="alert"
                className="grid justify-items-start gap-3 text-[15px]"
            >
                <p className="text-site-body">
                    We couldn&apos;t load the classes. Check your connection.
                </p>
                <button
                    type="button"
                    className={button(look, "outline")}
                    onClick={() => {
                        setLoad({ kind: "loading" });
                        void fetchBatches().then(setLoad);
                    }}
                >
                    Try again
                </button>
            </div>,
        );
    }
    const data = load.data;
    // A business with no batch yet: nothing on its site (the timetable
    // beside it still shows); a sample with none says what will.
    if (data.batches.length === 0 && !given) return null;
    if (data.batches.length === 0) {
        return frame(
            <div className="grid justify-items-start gap-3 text-[15px]">
                <p>
                    <strong className="block">
                        The timetable is on its way
                    </strong>
                    <span className="text-site-body">
                        Ask {payInPersonWords()}
                        {reach?.phone ? ` or call ${reach.phone}` : ""} to book
                        a class.
                    </span>
                </p>
                {reach?.phone ? (
                    <a
                        href={`tel:${reach.phone}`}
                        className={button(look, "outline")}
                    >
                        Call us
                    </a>
                ) : null}
            </div>,
        );
    }

    const mine = (id: string) =>
        standing.kind === "ready"
            ? (standing.data.batches.find((b) => b.batchId === id) ?? null)
            : null;
    const membershipOf = (id: string) =>
        mine(id)?.pays.find((p) => p.kind === "MEMBERSHIP") ?? null;
    const signedOut = !who;
    const plan =
        !signedOut && standing.kind === "ready"
            ? signedInPlan(standing.data)
            : null;
    const open = data.batches.find((b) => b.id === openId) ?? null;
    const openIncluded = open ? membershipOf(open.id) : null;
    const openJoined = open ? (mine(open.id)?.joined ?? null) : null;
    const openHeld = open ? (mine(open.id)?.offeredUntil ?? null) : null;

    function refresh() {
        void fetchBatches().then((n) => n.kind === "ready" && setLoad(n));
        if (actions && who) {
            void actions.standing().then(
                (r) =>
                    r.ok &&
                    setStanding({
                        kind: "ready",
                        data: r.value,
                    }),
            );
        }
    }

    async function leaveBatch(batchId: string) {
        if (!actions?.leave || leaving === "busy") return;
        setLeaving("busy");
        setLeaveProblem(null);
        const r = await actions.leave(batchId);
        setLeaving(null);
        if (r.ok) {
            setLeft(r.value.keptUntil);
            refresh();
        } else setLeaveProblem(r.message);
    }

    async function takePlace(batchId: string) {
        if (!actions?.take || taking) return;
        setTaking(true);
        setTakeProblem(null);
        const r = await actions.take(batchId);
        setTaking(false);
        if (r.ok) refresh();
        else setTakeProblem(r.message);
    }

    const priceOf = (b: PublicBatch) =>
        lookPriceWords({
            priceCents: b.priceCents,
            currency: b.currency,
            gst: b.gst,
        });

    const filters: { id: BatchFilter; label: string }[] = [
        { id: "all", label: "All" },
        { id: "weekdays", label: "Weekdays" },
        { id: "weekends", label: "Weekends" },
    ];

    const join = (b: PublicBatch) => {
        if (!actions) {
            setSheet("one");
            return;
        }
        signIn.signedIn(() => {
            show(b.id, true);
            setSheet("week");
        }, `the member signs in here and joins ${b.name}`);
    };

    const ironList = (
        <>
            {plan ? (
                <p className="iw-bnote">
                    Signed in · <strong>{plan.name}</strong>
                    {plan.words ? `, ${plan.words}` : null}
                </p>
            ) : null}
            <IronworksBatchCards
                cards={data.batches.map((b) => {
                    const included = membershipOf(b.id);
                    return {
                        id: b.id,
                        days: daysText(b.days),
                        places: b.full ? "Full" : placesWords(b),
                        time: timeText(b.startMinute),
                        name: b.name,
                        meta: [
                            b.staffName ? `Coach ${b.staffName}` : null,
                            lengthText(b.durationMinutes),
                        ]
                            .filter(Boolean)
                            .join(" · "),
                        join: (
                            <button
                                type="button"
                                className="iw-btn iw-bv iw-wide"
                                onClick={() => join(b)}
                            >
                                {b.full
                                    ? "Join the waitlist"
                                    : included
                                      ? "Join with my membership"
                                      : signedOut && actions
                                        ? "Sign in to join"
                                        : "Join this batch"}
                            </button>
                        ),
                        one: b.openForSingles ? (
                            <button
                                type="button"
                                className="iw-one iw-ul"
                                onClick={() => {
                                    show(b.id);
                                    setSheet("one");
                                }}
                            >
                                Or book one session
                            </button>
                        ) : null,
                    };
                })}
            />
        </>
    );

    // Flow (DEC-317): the same batches and actions, on its board's cards.
    const flowList = (
        <>
            {plan ? (
                <p className="fl-bnote">
                    Signed in · <strong>{plan.name}</strong>
                    {plan.words ? `, ${plan.words}` : null}
                </p>
            ) : null}
            <FlowBatchCards
                cards={data.batches.map((b) => {
                    const included = membershipOf(b.id);
                    return {
                        id: b.id,
                        // The board's "Tue · Thu · Sat".
                        days: daysText(b.days).replace(/,? and |, /g, " · "),
                        places: b.full
                            ? "Full"
                            : (placesWords(b)?.replace(
                                  " left",
                                  " in this batch",
                              ) ?? null),
                        time: timeText(b.startMinute),
                        name: b.name,
                        meta: [
                            b.staffName ? `With ${b.staffName}` : null,
                            lengthText(b.durationMinutes),
                        ]
                            .filter(Boolean)
                            .join(" · "),
                        join: (
                            <button
                                type="button"
                                className="fl-btn"
                                onClick={() => join(b)}
                            >
                                {b.full
                                    ? "Join the waitlist"
                                    : included
                                      ? "Join with my membership"
                                      : signedOut && actions
                                        ? "Sign in to join"
                                        : "Join this batch"}
                            </button>
                        ),
                        one: b.openForSingles ? (
                            <button
                                type="button"
                                className="fl-one fl-ul"
                                onClick={() => {
                                    show(b.id);
                                    setSheet("one");
                                }}
                            >
                                Or book one class
                            </button>
                        ) : null,
                    };
                })}
            />
        </>
    );

    const body = open ? (
        <div className="grid gap-5">
            <button
                type="button"
                onClick={() => show(null)}
                className={cn(
                    "text-site-fg min-h-11 w-fit cursor-pointer text-[15px] font-semibold underline-offset-4 hover:underline",
                    focusRing,
                )}
            >
                ← All classes
            </button>
            <div className="grid gap-2">
                <p className="text-site-body text-[14px]">
                    {[open.staffName, lengthText(open.durationMinutes)]
                        .filter(Boolean)
                        .join(" · ")}
                </p>
                <h3 className="font-site-heading text-[28px] font-semibold leading-tight">
                    {open.name}
                </h3>
                <dl className="grid grid-cols-3 gap-3 py-2 text-[15px]">
                    <div>
                        <dt className="text-site-muted text-[13px]">Time</dt>
                        <dd className="font-semibold">
                            {timeText(open.startMinute)}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-site-muted text-[13px]">Days</dt>
                        <dd className="font-semibold">{daysText(open.days)}</dd>
                    </div>
                    <div>
                        <dt className="text-site-muted text-[13px]">Places</dt>
                        <dd className="font-semibold">
                            {open.full
                                ? "Full"
                                : open.placesLeft === null
                                  ? `${open.places}`
                                  : `${open.placesLeft} of ${open.places} left`}
                        </dd>
                    </div>
                </dl>
                <Letters days={open.days} />
                <p className="text-site-body text-[15px]">
                    {openIncluded
                        ? `Included in your ${openIncluded.name} membership`
                        : signedOut && priceOf(open)
                          ? `${priceOf(open)} a class to drop in. Members join free: sign in first.`
                          : signedOut
                            ? "Members join free: sign in first."
                            : null}
                </p>
                {openJoined ? (
                    <p role="status" className="text-[15px] font-semibold">
                        You&apos;re in: {daysText(openJoined.days)}.
                    </p>
                ) : left ? (
                    <p role="status" className="text-[15px] font-semibold">
                        You&apos;ve left this batch. Your classes until{" "}
                        {new Intl.DateTimeFormat("en-GB", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                            timeZone: data.timezone,
                        }).format(new Date(left))}{" "}
                        stay booked.
                    </p>
                ) : null}
                {openJoined && leaving !== null ? (
                    <p className="text-site-body text-[15px]">
                        Leave {open.name}? This week&apos;s classes stay booked;
                        the ones after are cancelled.
                    </p>
                ) : null}
                {leaveProblem ? (
                    <p role="alert" className="text-[15px] font-semibold">
                        {leaveProblem}
                    </p>
                ) : null}
                {openHeld ? (
                    <div role="status" className="grid gap-1 text-[15px]">
                        <p className="font-semibold">
                            A place is held for you until{" "}
                            {heldUntilWords(openHeld, data.timezone)}.
                        </p>
                        <p className="text-site-body">
                            Take it and your classes are booked. If you
                            don&apos;t, it goes to the next person.
                        </p>
                        {takeProblem ? (
                            <p role="alert" className="font-semibold">
                                {takeProblem}
                            </p>
                        ) : null}
                    </div>
                ) : null}
                <div className="flex flex-wrap gap-3 pt-2">
                    {openHeld && actions?.take ? (
                        <button
                            type="button"
                            className={button(look, "fill")}
                            aria-disabled={taking}
                            onClick={() => void takePlace(open.id)}
                        >
                            {taking ? "Taking your place…" : "Take my place"}
                        </button>
                    ) : null}
                    {openJoined && actions?.leave ? (
                        leaving === null ? (
                            <button
                                type="button"
                                className={button(look, "outline")}
                                onClick={() => setLeaving("ask")}
                            >
                                Leave this batch
                            </button>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    className={button(look, "fill")}
                                    aria-disabled={leaving === "busy"}
                                    onClick={() => void leaveBatch(open.id)}
                                >
                                    {leaving === "busy"
                                        ? "Leaving…"
                                        : "Yes, leave"}
                                </button>
                                <button
                                    type="button"
                                    className={button(look, "outline")}
                                    onClick={() => setLeaving(null)}
                                >
                                    Keep my place
                                </button>
                            </>
                        )
                    ) : null}
                    {openJoined || openHeld ? null : (
                        <button
                            type="button"
                            className={button(look, "fill")}
                            onClick={() => join(open)}
                        >
                            {signedOut && actions
                                ? "Sign in to join"
                                : open.full
                                  ? "Join the waitlist"
                                  : "Join this batch"}
                        </button>
                    )}
                    {open.openForSingles ? (
                        <button
                            type="button"
                            className={button(look, "outline")}
                            onClick={() => setSheet("one")}
                        >
                            Book one class
                        </button>
                    ) : null}
                </div>
            </div>
            {open.openForSingles && open.singles.length > 0 ? (
                <div className="grid gap-3">
                    <h4 className="text-[17px] font-semibold">
                        This week, single classes
                    </h4>
                    {open.singles.map((s) => (
                        <div
                            key={s.startAt}
                            className="border-site-border border-t pt-3"
                        >
                            <p className="text-site-muted text-[13px] font-semibold">
                                {dayLabel(s.date)}
                            </p>
                            <div className="flex items-center justify-between gap-3 text-[15px]">
                                <span>
                                    <strong>
                                        {timeText(open.startMinute)}
                                    </strong>{" "}
                                    {[
                                        lengthText(open.durationMinutes),
                                        open.staffName,
                                    ]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </span>
                                <span
                                    className={
                                        s.placesLeft > 0
                                            ? ""
                                            : "text-site-muted"
                                    }
                                >
                                    {s.placesLeft > 0
                                        ? `${s.placesLeft} ${s.placesLeft === 1 ? "place" : "places"}`
                                        : "Full"}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            ) : null}
        </div>
    ) : flow ? (
        flowList
    ) : iron ? (
        ironList
    ) : (
        <div className="grid gap-4">
            {plan ? (
                <p className="border-site-border rounded-[var(--site-radius)] border p-4 text-[15px]">
                    Signed in · <strong>{plan.name}</strong>
                    {plan.words ? `, ${plan.words}` : null}
                </p>
            ) : null}
            {actions && signedOut ? (
                <div className="border-site-border flex flex-wrap items-center justify-between gap-3 rounded-[var(--site-radius)] border p-4 text-[15px]">
                    <p>
                        <strong>Members:</strong> sign in to join with your
                        membership. Classes are included.
                    </p>
                    <button
                        type="button"
                        className={button(look, "outline")}
                        onClick={() =>
                            signIn.signedIn(
                                () => undefined,
                                "the member signs in here",
                            )
                        }
                    >
                        Sign in
                    </button>
                </div>
            ) : null}
            <div
                role="group"
                aria-label="Show"
                className="flex flex-wrap gap-2"
            >
                {filters.map((f) => {
                    const empty =
                        f.id !== "all" &&
                        !data.batches.some((b) => inFilter(b.days, f.id));
                    return (
                        <button
                            key={f.id}
                            type="button"
                            aria-pressed={filter === f.id}
                            disabled={empty}
                            onClick={() => setFilter(f.id)}
                            className={cn(
                                "min-h-11 cursor-pointer rounded-full border px-4 text-[14px] font-semibold disabled:cursor-default disabled:opacity-50",
                                focusRing,
                                filter === f.id
                                    ? "bg-site-fg text-site-bg border-site-fg"
                                    : "border-site-border text-site-fg hover:bg-site-surface",
                            )}
                        >
                            {f.label}
                        </button>
                    );
                })}
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
                {data.batches
                    .filter((b) => inFilter(b.days, filter))
                    .map((b) => {
                        const included = membershipOf(b.id);
                        const price = priceOf(b);
                        const left = placesWords(b);
                        return (
                            <li key={b.id}>
                                <button
                                    type="button"
                                    onClick={() => show(b.id)}
                                    className={cn(
                                        "border-site-border bg-site-surface grid w-full cursor-pointer gap-1.5 rounded-[var(--site-radius)] border p-4 text-left transition-transform duration-[180ms] hover:-translate-y-0.5 active:opacity-90 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
                                        focusRing,
                                    )}
                                >
                                    <span className="text-site-body text-[13px]">
                                        {[
                                            timeText(b.startMinute),
                                            lengthText(b.durationMinutes),
                                            b.staffName,
                                        ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </span>
                                    <span className="font-site-heading text-[20px] font-semibold">
                                        {b.name}
                                    </span>
                                    <Letters days={b.days} />
                                    <span className="text-[14px]">
                                        {daysText(b.days)}
                                    </span>
                                    <span className="text-site-body text-[14px]">
                                        {included
                                            ? "Included in your membership"
                                            : price
                                              ? `Drop in ${price} · members join free`
                                              : "Members join free"}
                                    </span>
                                    {left ? (
                                        <span className="text-[14px] font-semibold">
                                            {left}
                                        </span>
                                    ) : null}
                                </button>
                            </li>
                        );
                    })}
            </ul>
            <p className="text-site-muted text-[13px]">
                Times are in {zoneName(data.timezone)}.
            </p>
        </div>
    );

    return frame(
        <>
            {body}
            {open ? (
                <JoinSheet
                    mode={sheet}
                    onMode={setSheet}
                    onClose={() => {
                        setSheet(null);
                        show(open.id);
                    }}
                    batch={open}
                    data={data}
                    standing={standing}
                    signedIn={!signedOut}
                    actions={actions}
                    bookHref={bookHref}
                    now={pinned}
                    onJoined={refresh}
                />
            ) : null}
        </>,
        Boolean(open),
    );
}

type Phase =
    | { kind: "form" }
    | { kind: "joining" }
    | { kind: "failed"; message: string }
    | { kind: "taken" }
    | {
          kind: "done";
          joined: BatchJoined;
          pay: OfferedCredit;
          days: number[];
          startsOn: string;
      }
    | { kind: "booked"; line: string };

function JoinSheet({
    mode,
    onMode,
    onClose,
    batch,
    data,
    standing,
    signedIn,
    actions,
    bookHref,
    now: pinned,
    onJoined,
}: {
    mode: "week" | "one" | null;
    onMode: (m: "week" | "one") => void;
    onClose: () => void;
    batch: PublicBatch;
    data: PublicBatches;
    standing: Standing;
    signedIn: boolean;
    actions: BatchActions | null;
    bookHref: string;
    now?: Date;
    onJoined: () => void;
}) {
    const zone = data.timezone;
    const now = pinned ?? new Date();
    const starts = startChoices(zone, now);
    const [days, setDays] = useState<number[]>(batch.days);
    const [startsOn, setStartsOn] = useState(starts[0].date);
    const [payIndex, setPayIndex] = useState(0);
    const [one, setOne] = useState<string | null>(null);
    const [phase, setPhase] = useState<Phase>({ kind: "form" });
    const mine =
        standing.kind === "ready"
            ? (standing.data.batches.find((b) => b.batchId === batch.id) ??
              null)
            : null;
    const pays = mine?.pays ?? [];
    const pay: OfferedCredit | null = pays.at(payIndex) ?? pays.at(0) ?? null;
    const allowance = pay?.kind === "MEMBERSHIP" ? pay.allowance : null;
    const membership = pays.find((p) => p.kind === "MEMBERSHIP") ?? null;
    const singles = batch.singles.filter((s) => s.placesLeft > 0);
    const lead = [timeText(batch.startMinute), batch.staffName]
        .filter(Boolean)
        .join(" · ");

    async function doJoin(waitlist: boolean) {
        if (!actions || !pay) return;
        setPhase({ kind: "joining" });
        const r = await actions.join(
            batch.id,
            {
                days,
                startsOn,
                pay: pay.kind === "PACK" ? "PACK" : "MEMBERSHIP",
                creditId: pay.id,
            },
            waitlist,
        );
        if (r.ok) {
            setPhase({ kind: "done", joined: r.value, pay, days, startsOn });
            onJoined();
        } else if (r.reason === "batch-full") {
            setPhase({ kind: "taken" });
        } else {
            setPhase({
                kind: "failed",
                message:
                    r.status >= 400 && r.status < 500 && r.message
                        ? r.message
                        : "We couldn't join you to the batch. Nothing was booked or charged. Try again.",
            });
        }
    }

    async function bookOne() {
        const s = batch.singles.find((x) => x.startAt === one);
        if (!s) return;
        const time = clockValue(s.startAt, zone);
        const link = sessionHref(bookHref, {
            serviceId: batch.serviceId,
            date: s.date,
            time,
        });
        const credit =
            actions && signedIn
                ? await actions.credit({
                      serviceId: batch.serviceId,
                      startAt: s.startAt,
                  })
                : null;
        const offered = credit?.ok ? credit.value.credit : null;
        if (!actions || !offered) {
            // Paid now, or by someone signed out: the booking page takes it.
            window.location.assign(link);
            return;
        }
        setPhase({ kind: "joining" });
        const r = await actions.book({
            serviceId: batch.serviceId,
            startAt: s.startAt,
            idempotencyKey: `batch-one-${batch.id}-${s.startAt}`.replace(
                /[^A-Za-z0-9_-]/g,
                "",
            ),
            pay: "CREDIT",
            ...(offered.kind === "PACK"
                ? { packPurchaseId: offered.id }
                : { subscriptionId: offered.id }),
        });
        if (r.ok) {
            setPhase({
                kind: "booked",
                line: `${batch.name}, ${dayLabel(s.date)}, ${timeText(batch.startMinute)}.`,
            });
            onJoined();
        } else {
            setPhase({ kind: "failed", message: r.message });
        }
    }

    const toggle = (d: number) =>
        setDays((was) =>
            was.includes(d) ? was.filter((x) => x !== d) : [...was, d],
        );
    const label = joinLabel(days, startsOn, allowance);
    const cap = capWords(days.length, allowance);

    const segment = (m: "week" | "one", text: string) => (
        <button
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
                onMode(m);
                setPhase({ kind: "form" });
            }}
            className={cn(
                "min-h-11 flex-1 cursor-pointer rounded-[var(--site-radius)] text-[15px] font-semibold",
                focusRing,
                mode === m ? "bg-site-fg text-site-bg" : "text-site-fg",
            )}
        >
            {text}
        </button>
    );

    const payRows = (list: OfferedCredit[]) => (
        <fieldset className="mt-4">
            <legend className="text-[14px] font-semibold">Pays with</legend>
            {list.map((c, i) => {
                const row = payRow(c);
                return (
                    <button
                        key={c.id}
                        type="button"
                        aria-pressed={pay?.id === c.id}
                        onClick={() => setPayIndex(i)}
                        className={cn(
                            "border-site-border mt-2 flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--site-radius)] border px-3 text-left",
                            focusRing,
                            pay?.id === c.id && "border-site-fg border-2",
                        )}
                    >
                        <span>
                            <strong className="block text-[15px]">
                                {row.name}
                            </strong>
                            <span className="text-site-body text-[13px]">
                                {row.sub}
                            </span>
                        </span>
                        <span className="text-[13px] font-semibold">
                            {row.tag}
                        </span>
                    </button>
                );
            })}
        </fieldset>
    );

    let content: React.ReactNode;
    if (phase.kind === "done") {
        const words = doneWords({
            batch,
            days: phase.days,
            startsOn: phase.startsOn,
            joined: phase.joined,
            pay: phase.pay,
            businessName: actions?.businessName ?? "The business",
            zone,
            now,
        });
        const addToCalendar = () => {
            const ics = batchIcs({
                id: batch.id,
                name: batch.name,
                businessName: actions?.businessName ?? "",
                days: phase.days,
                firstOn: firstClassOn({
                    startsOn: phase.startsOn,
                    days: phase.days,
                    startMinute: batch.startMinute,
                    zone,
                    now,
                    full: phase.joined.full,
                }),
                startMinute: batch.startMinute,
                durationMinutes: batch.durationMinutes,
                zone,
            });
            const url = URL.createObjectURL(
                new Blob([ics], { type: "text/calendar;charset=utf-8" }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = "batch.ics";
            a.click();
            URL.revokeObjectURL(url);
        };
        content =
            phase.joined.status === "WAITING" ? (
                <div role="status" className="mt-4 grid gap-2 text-[15px]">
                    <p className="text-[22px] font-semibold">On the list.</p>
                    <p>
                        {batch.name}, {daysText(phase.days)} at{" "}
                        {timeText(batch.startMinute)}.
                    </p>
                    <p className="text-site-body">
                        You&apos;re {ordinal(phase.joined.position ?? 1)} in
                        line. {waitlistWords(batch)}
                    </p>
                    <button
                        type="button"
                        className={sheetButton(false)}
                        onClick={onClose}
                    >
                        Back to classes
                    </button>
                </div>
            ) : (
                <div role="status" className="mt-4 grid gap-2 text-[15px]">
                    <p className="text-[22px] font-semibold">You&apos;re in.</p>
                    <p>{words.line}</p>
                    <p className="text-site-body">{words.sub}</p>
                    {phase.joined.status === "ACTIVE" ? (
                        <button
                            type="button"
                            className={sheetButton(false)}
                            onClick={addToCalendar}
                        >
                            Add to my calendar
                        </button>
                    ) : null}
                    <button
                        type="button"
                        className={sheetAltButton}
                        onClick={onClose}
                    >
                        Back to classes
                    </button>
                </div>
            );
    } else if (phase.kind === "booked") {
        content = (
            <div role="status" className="mt-4 grid gap-2 text-[15px]">
                <p className="text-[22px] font-semibold">Booked.</p>
                <p>{phase.line}</p>
                <button
                    type="button"
                    className={sheetButton(false)}
                    onClick={onClose}
                >
                    Back to classes
                </button>
            </div>
        );
    } else if (phase.kind === "taken") {
        content = (
            <div role="alert" className="mt-4 grid gap-2 text-[15px]">
                <p>
                    Someone just took the last place. You can join the waitlist,
                    or book the days that still have room.
                </p>
                <button
                    type="button"
                    className={sheetButton(false)}
                    onClick={() => void doJoin(true)}
                >
                    Join the waitlist
                </button>
                <button
                    type="button"
                    className={sheetAltButton}
                    onClick={() => onMode("one")}
                >
                    Book one class
                </button>
            </div>
        );
    } else if (mode === "one") {
        const s = batch.singles.find((x) => x.startAt === one);
        const price = lookPriceWords({
            priceCents: batch.priceCents,
            currency: batch.currency,
            gst: batch.gst,
        });
        content = (
            <>
                <fieldset className="mt-4">
                    <legend className="text-[14px] font-semibold">
                        Pick a day
                    </legend>
                    {singles.length === 0 ? (
                        <p className="text-site-body mt-2 text-[15px]">
                            No single classes with a place this week.
                        </p>
                    ) : (
                        <div className="mt-2 grid grid-cols-2 gap-2">
                            {singles.map((x) => (
                                <button
                                    key={x.startAt}
                                    type="button"
                                    aria-pressed={one === x.startAt}
                                    onClick={() => setOne(x.startAt)}
                                    className={cn(
                                        "border-site-border min-h-[56px] cursor-pointer rounded-[var(--site-radius)] border px-3 text-left",
                                        focusRing,
                                        one === x.startAt &&
                                            "border-site-fg border-2",
                                    )}
                                >
                                    <strong className="block text-[15px]">
                                        {dayLabel(x.date)}
                                    </strong>
                                    <span className="text-site-body text-[13px]">
                                        {x.placesLeft} left
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </fieldset>
                {membership ? (
                    payRows([membership])
                ) : (
                    <p className="border-site-border mt-4 rounded-[var(--site-radius)] border p-3 text-[15px]">
                        <strong className="block">Pay for this class</strong>
                        <span className="text-site-body text-[13px]">
                            {price
                                ? `${price}, paid online now`
                                : "Paid online on the next step"}
                        </span>
                    </p>
                )}
                <p className="text-site-body mt-3 text-[13px]">
                    Free to cancel until {data.skipHours} hours before.
                </p>
                {phase.kind === "failed" ? (
                    <p role="alert" className="mt-3 text-[14px] font-semibold">
                        {phase.message}
                    </p>
                ) : null}
                <button
                    type="button"
                    className={sheetButton(!s || phase.kind === "joining")}
                    aria-disabled={!s || phase.kind === "joining"}
                    onClick={() =>
                        s && phase.kind !== "joining" && void bookOne()
                    }
                >
                    {s
                        ? `Book ${dayLabel(s.date)}, ${timeText(batch.startMinute)}`
                        : "Pick a day"}
                </button>
            </>
        );
    } else if (!signedIn) {
        content = (
            <p className="text-site-body mt-4 text-[15px]">
                Members join with their membership. Sign in first, or book one
                class.
            </p>
        );
    } else if (standing.kind === "loading" || standing.kind === "none") {
        content = (
            <p
                role="status"
                aria-busy="true"
                className="text-site-body mt-4 text-[15px]"
            >
                Checking your membership…
            </p>
        );
    } else if (standing.kind === "failed") {
        content = (
            <p role="alert" className="mt-4 text-[15px]">
                We couldn&apos;t check your membership. Close this and try
                again.
            </p>
        );
    } else if (pays.length === 0 && standing.data.ended) {
        const ended = standing.data.ended;
        content = (
            <div className="mt-4 grid gap-2 text-[15px]">
                <p className="text-site-muted text-[13px]">
                    {ended.name} · ended{" "}
                    {dayLabel(ended.endedOn).replace(/^\w+ /, "")}
                </p>
                <p className="text-[19px] font-semibold">
                    Your membership has ended
                </p>
                <p className="text-site-body">
                    Renew it to join this batch, or drop in for one class.
                </p>
                <a
                    href={actions?.membershipsHref ?? "/"}
                    className={
                        sheetButton(false) + " text-center leading-[52px]"
                    }
                >
                    Renew my membership
                </a>
                <button
                    type="button"
                    className={sheetAltButton}
                    onClick={() => onMode("one")}
                >
                    Drop in for one class
                </button>
            </div>
        );
    } else if (pays.length === 0) {
        content = (
            <div className="mt-4 grid gap-2 text-[15px]">
                <p className="text-[19px] font-semibold">
                    Batches are for members
                </p>
                <p className="text-site-body">
                    Pick a membership that includes {batch.name}, or drop in
                    once.
                </p>
                <ul className="grid gap-2">
                    {standing.data.plans.map((p) => (
                        <li
                            key={p.id}
                            className="border-site-border rounded-[var(--site-radius)] border p-3"
                        >
                            <strong className="block">{p.name}</strong>
                            <span className="text-site-body text-[13px]">
                                {p.classesPerMonth
                                    ? `${p.classesPerMonth} classes a month`
                                    : "Unlimited classes"}
                            </span>
                        </li>
                    ))}
                </ul>
                <a
                    href={actions?.membershipsHref ?? "/"}
                    className={
                        sheetButton(false) + " text-center leading-[52px]"
                    }
                >
                    See memberships
                </a>
                <button
                    type="button"
                    className={sheetAltButton}
                    onClick={() => onMode("one")}
                >
                    Drop in for one class
                </button>
            </div>
        );
    } else if (batch.full) {
        content = (
            <div className="mt-4 grid gap-2 text-[15px]">
                <p className="text-site-muted text-[13px]">
                    {batch.places === 1
                        ? "The one place is taken"
                        : `All ${batch.places} places taken`}
                </p>
                <p className="text-[19px] font-semibold">This batch is full</p>
                <p className="text-site-body">
                    Join the waitlist. {waitlistWords(batch)}
                </p>
                {phase.kind === "failed" ? (
                    <p role="alert" className="font-semibold">
                        {phase.message}
                    </p>
                ) : null}
                <button
                    type="button"
                    className={sheetButton(phase.kind === "joining")}
                    onClick={() =>
                        phase.kind !== "joining" && void doJoin(true)
                    }
                >
                    Join the waitlist
                </button>
                <button
                    type="button"
                    className={sheetAltButton}
                    onClick={() => onMode("one")}
                >
                    Book one class instead
                </button>
            </div>
        );
    } else {
        content = (
            <>
                <fieldset className="mt-4">
                    <legend className="text-[14px] font-semibold">Days</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                        {batch.days.map((d) => {
                            const on = days.includes(d);
                            return (
                                <button
                                    key={d}
                                    type="button"
                                    aria-pressed={on}
                                    disabled={!batch.pickDays}
                                    onClick={() => toggle(d)}
                                    className={cn(
                                        "min-h-[52px] min-w-[52px] cursor-pointer rounded-[var(--site-radius)] border px-2 text-[13px] font-bold uppercase disabled:cursor-default",
                                        focusRing,
                                        on
                                            ? "bg-site-fg text-site-bg border-site-fg"
                                            : "border-site-border text-site-fg",
                                    )}
                                >
                                    {daysText([d])}
                                    <span className="block text-[11px] font-normal normal-case">
                                        {timeText(batch.startMinute)}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    {cap ? (
                        <p
                            className={cn(
                                "mt-2 text-[14px]",
                                cap.over && "font-semibold",
                            )}
                        >
                            {cap.text}
                        </p>
                    ) : null}
                </fieldset>
                <fieldset className="mt-4">
                    <legend className="text-[14px] font-semibold">
                        Starts
                    </legend>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                        {starts.map((s) => (
                            <button
                                key={s.date}
                                type="button"
                                aria-pressed={startsOn === s.date}
                                onClick={() => setStartsOn(s.date)}
                                className={cn(
                                    "border-site-border min-h-[56px] cursor-pointer rounded-[var(--site-radius)] border px-2",
                                    focusRing,
                                    startsOn === s.date &&
                                        "border-site-fg border-2",
                                )}
                            >
                                <strong className="block text-[15px]">
                                    {s.label}
                                </strong>
                                <span className="text-site-body text-[12px]">
                                    {s.sub}
                                </span>
                            </button>
                        ))}
                    </div>
                </fieldset>
                {payRows(pays)}
                {pay?.kind === "PACK" ? (
                    <p className="text-site-body mt-2 text-[13px]">
                        Your pack books your next {pay.left} classes in this
                        batch. We&apos;ll email you when one is left, so you can
                        top up.
                    </p>
                ) : null}
                <p className="text-site-body mt-3 text-[13px]">
                    Skip any day free until {data.skipHours} hours before. Leave
                    the batch any time from My classes.
                </p>
                {phase.kind === "failed" ? (
                    <p role="alert" className="mt-3 text-[14px] font-semibold">
                        {phase.message}
                    </p>
                ) : null}
                <button
                    type="button"
                    className={sheetButton(
                        label.off || phase.kind === "joining",
                    )}
                    aria-disabled={label.off || phase.kind === "joining"}
                    onClick={() =>
                        !label.off &&
                        phase.kind !== "joining" &&
                        void doJoin(false)
                    }
                >
                    {label.label}
                </button>
            </>
        );
    }

    return (
        <Sheet
            open={mode !== null}
            onClose={onClose}
            title={batch.name}
            lead={lead}
        >
            {phase.kind === "done" || phase.kind === "booked" ? null : (
                <div
                    className={cn(
                        "mt-4 flex gap-1 rounded-[var(--site-radius)] p-1",
                        quietFill,
                    )}
                >
                    {segment("week", "Every week")}
                    {segment("one", "Just one class")}
                </div>
            )}
            {content}
        </Sheet>
    );
}

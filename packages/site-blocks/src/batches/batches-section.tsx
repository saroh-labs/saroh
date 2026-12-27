"use client";

import type {
    LookId,
    RenderedTimetable,
    SiteLookId,
} from "@saroh/block-contract";
import { useCallback, useEffect, useRef, useState } from "react";

import { ACCOUNT_TAB_HREF } from "../account/hrefs";
import { Sheet, sheetAltButton, sheetButton } from "../account/sheet";
import { DEFAULT_API_URL } from "../api-url";
import {
    FRONT_TYPE,
    frontButton,
    LookEyebrow,
    said,
} from "../blocks/look-front";
import { lookPriceWords } from "../blocks/service-words";
import { newKey, zoneName } from "../booking-flow/flow-helpers";
import type { OfferedCredit } from "../booking-flow/model";
import { describeMinutes } from "../booking-flow/model";
import { focusRing, quietFill } from "../booking-flow/styles";
import { ordinal } from "../booking-flow/waitlist";
import { clockValue } from "../lib/clock";
import { Emphasised } from "../lib/emphasis";
import { payInPersonWords } from "../lib/pay-in-person";
import { dayLabel, sessionHref } from "../lib/timetable-read";
import { cn } from "../lib/utils";
import { useSampleMember } from "../live/sample-member";
import {
    IronworksBatchCards,
    IronworksBatchesHead,
} from "../looks/ironworks/prices";
import { cx, IRON, LOOK_KITS } from "../looks/kit";
import { KitScope } from "../looks/kit-scope";
import { LOOK_PIECES } from "../looks/pieces";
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
    daysThatFit,
    doneWords,
    firstClassOn,
    heldUntilWords,
    inFilter,
    isPublicBatches,
    joinLabel,
    leaveWords,
    leftWords,
    lengthText,
    noClassOn,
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

/** Words about one batch. */
interface Said {
    id: string;
    words: string;
}

type Standing =
    | { kind: "none" }
    | { kind: "loading" }
    | { kind: "ready"; data: MemberBatches }
    /** Their session ended since the page was drawn. */
    | { kind: "signed-out" }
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
    // A render's sample member, given: their standing without a read.
    const member = useSampleMember();
    const [standing, setStanding] = useState<Standing>(
        member ? { kind: "ready", data: member.batches } : { kind: "none" },
    );
    // Each names its batch, so another one opened says nothing of it.
    const [taking, setTaking] = useState<string | null>(null);
    const [takeProblem, setTakeProblem] = useState<Said | null>(null);
    // Leave (DEC-315): asked once in place, then done.
    const [leaving, setLeaving] = useState<{
        id: string;
        busy: boolean;
    } | null>(null);
    const [left, setLeft] = useState<Said | null>(null);
    const [leaveProblem, setLeaveProblem] = useState<Said | null>(null);
    const who = signIn.customer;
    useEffect(() => {
        if (!actions || !who) return;
        let live = true;
        void actions.standing().then((r) => {
            if (live)
                setStanding(
                    r.ok
                        ? { kind: "ready", data: r.value }
                        : r.reason === "signed-out"
                          ? { kind: "signed-out" }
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
    // Each opening starts afresh: never on the last one's "You're in."
    const [opens, setOpens] = useState(0);
    function openSheet(mode: "week" | "one") {
        setOpens((n) => n + 1);
        setSheet(mode);
    }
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

    // A look that draws its own sections (Ironworks, Ring), and its kit.
    const kit = dress ? LOOK_KITS[dress] : undefined;
    const iron = kit !== undefined;
    const pieces = dress ? LOOK_PIECES[dress] : undefined;
    const BatchesHead = pieces?.BatchesHead ?? IronworksBatchesHead;
    const BatchCards = pieces?.BatchCards ?? IronworksBatchCards;
    const frame = (body: React.ReactNode) =>
        kit ? (
            <KitScope look={dress}>
                <section
                    data-site-batches=""
                    className={cx(kit, "iw iw-pad iw-batches")}
                    aria-label="Batches"
                >
                    <div className={cx(kit, "iw-in")}>
                        <BatchesHead
                            content={content}
                            title={title}
                            intro={said(content.intro)}
                        />
                        {body}
                    </div>
                    {signIn.sheet}
                </section>
            </KitScope>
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
    const signedOut = !who && !member;
    const plan =
        !signedOut && standing.kind === "ready"
            ? signedInPlan(standing.data)
            : null;
    const open = data.batches.find((b) => b.id === openId) ?? null;
    const openIncluded = open ? membershipOf(open.id) : null;
    const openJoined = open ? (mine(open.id)?.joined ?? null) : null;
    const openHeld = open ? (mine(open.id)?.offeredUntil ?? null) : null;
    const openLine = open ? (mine(open.id)?.position ?? null) : null;
    // What they could give up: their place, their request, or their turn.
    const openPlace =
        openJoined?.status ?? (openLine !== null ? "WAITING" : null);
    const openLeave =
        open && openPlace ? leaveWords(openPlace, open.name) : null;
    const openLeaving = leaving?.id === open?.id ? leaving : null;
    // Already in it, asking, held or in line: nothing more to join.
    const placeIn = (id: string) => {
        const m = mine(id);
        return Boolean(m?.joined ?? m?.offeredUntil ?? m?.position);
    };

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

    async function leaveBatch(batchId: string, zone: string) {
        if (!actions?.leave || leaving?.busy) return;
        const was = openPlace ?? "ACTIVE";
        setLeaving({ id: batchId, busy: true });
        setLeaveProblem(null);
        const r = await actions.leave(batchId);
        // Another batch may be asked about by now.
        setLeaving((l) => (l?.id === batchId ? null : l));
        if (r.ok) {
            setLeft({
                id: batchId,
                words: leftWords(r.value.was ?? was, r.value.keptUntil, zone),
            });
            refresh();
        } else setLeaveProblem({ id: batchId, words: r.message });
    }

    async function takePlace(batchId: string) {
        if (!actions?.take || taking) return;
        setTaking(batchId);
        setTakeProblem(null);
        const r = await actions.take(batchId);
        setTaking(null);
        if (r.ok) refresh();
        else setTakeProblem({ id: batchId, words: r.message });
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
            openSheet("one");
            return;
        }
        if (placeIn(b.id)) {
            show(b.id);
            return;
        }
        signIn.signedIn(() => {
            show(b.id, true);
            openSheet("week");
        }, `the member signs in here and joins ${b.name}`);
    };

    const words = (kit ?? IRON).words;
    const ironList = (
        <>
            {plan ? (
                <p className={cx(kit ?? IRON, "iw-bnote")}>
                    Signed in · <strong>{plan.name}</strong>
                    {plan.words ? `, ${plan.words}` : null}
                </p>
            ) : null}
            <BatchCards
                cards={data.batches.map((b) => {
                    const included = membershipOf(b.id);
                    return {
                        id: b.id,
                        batch: b,
                        onJoin: () => join(b),
                        onOne: b.openForSingles
                            ? () => {
                                  show(b.id);
                                  openSheet("one");
                              }
                            : null,
                        days: words.days?.(b.days) ?? daysText(b.days),
                        places: b.full
                            ? words.full
                            : b.placesLeft !== null && words.batchPlaces
                              ? words.batchPlaces(b.placesLeft)
                              : placesWords(b),
                        time: words.clock(
                            `${String(Math.floor(b.startMinute / 60)).padStart(2, "0")}:${String(b.startMinute % 60).padStart(2, "0")}`,
                        ),
                        name: b.name,
                        meta: [
                            ...(b.staffName
                                ? [
                                      (words.batchCoach ?? words.coach)(
                                          b.staffName,
                                      ),
                                  ]
                                : []),
                            lengthText(b.durationMinutes),
                        ],
                        join: (
                            <button
                                type="button"
                                className={cx(
                                    kit ?? IRON,
                                    "iw-btn iw-bv iw-wide",
                                )}
                                onClick={() => join(b)}
                            >
                                {placeIn(b.id)
                                    ? "See your place"
                                    : b.full
                                      ? "Join the waitlist"
                                      : included
                                        ? words.joinIncluded
                                        : signedOut && actions
                                          ? "Sign in to join"
                                          : "Join this batch"}
                            </button>
                        ),
                        one: b.openForSingles ? (
                            <button
                                type="button"
                                className={cx(kit ?? IRON, "iw-one iw-ul")}
                                onClick={() => {
                                    show(b.id);
                                    openSheet("one");
                                }}
                            >
                                {words.bookOne}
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
                        ? `Included in your ${openIncluded.name}${/\bmembership$/i.test(openIncluded.name.trim()) ? "" : " membership"}`
                        : signedOut && priceOf(open)
                          ? `${priceOf(open)} a class to drop in. Members join free: sign in first.`
                          : signedOut
                            ? "Members join free: sign in first."
                            : null}
                </p>
                {openJoined ? (
                    <p role="status" className="text-[15px] font-semibold">
                        {openJoined.status === "PENDING"
                            ? `You asked to join: ${daysText(openJoined.days)}. No class is booked until ${actions?.businessName ?? "the business"} says yes.`
                            : openJoined.days.length === 0
                              ? "The days you joined for no longer run, so no new class is booked."
                              : `You're in: ${daysText(openJoined.days)}.`}
                    </p>
                ) : openLine !== null ? (
                    <div role="status" className="grid gap-1 text-[15px]">
                        <p className="font-semibold">
                            {`You're on the waitlist, ${ordinal(openLine)} in line.`}
                        </p>
                        <p className="text-site-body">{waitlistWords(open)}</p>
                    </div>
                ) : left?.id === open.id && !openHeld ? (
                    <p role="status" className="text-[15px] font-semibold">
                        {left.words}
                    </p>
                ) : null}
                {openJoined?.needsCredit ? (
                    <p className="text-site-body text-[15px]">
                        The membership or pack you joined with has ended, so no
                        new class is booked.{" "}
                        <a
                            href={ACCOUNT_TAB_HREF.plan}
                            className="text-site-fg font-semibold underline underline-offset-4"
                        >
                            See your plan
                        </a>
                    </p>
                ) : null}
                {openLeave && openLeaving ? (
                    <p className="text-site-body text-[15px]">
                        {openLeave.ask}
                    </p>
                ) : null}
                {leaveProblem?.id === open.id ? (
                    <p role="alert" className="text-[15px] font-semibold">
                        {leaveProblem.words}
                    </p>
                ) : null}
                {openHeld ? (
                    <div role="status" className="grid gap-1 text-[15px]">
                        <p className="font-semibold">
                            A place is held for you until{" "}
                            {heldUntilWords(openHeld, data.timezone)}.
                        </p>
                        <p className="text-site-body">
                            {open.approval
                                ? "Take it and the business says yes or no."
                                : "Take it and your classes are booked."}{" "}
                            If you don&apos;t, it goes to the next person.
                        </p>
                        {takeProblem?.id === open.id ? (
                            <p role="alert" className="font-semibold">
                                {takeProblem.words}
                            </p>
                        ) : null}
                    </div>
                ) : null}
                <div className="flex flex-wrap gap-3 pt-2">
                    {openHeld && actions?.take ? (
                        <button
                            type="button"
                            className={button(look, "fill")}
                            aria-disabled={taking !== null}
                            onClick={() => void takePlace(open.id)}
                        >
                            {taking === open.id
                                ? "Taking your place…"
                                : "Take my place"}
                        </button>
                    ) : null}
                    {openLeave && actions?.leave ? (
                        !openLeaving ? (
                            <button
                                type="button"
                                className={button(look, "outline")}
                                onClick={() =>
                                    setLeaving({ id: open.id, busy: false })
                                }
                            >
                                {openLeave.leave}
                            </button>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    className={button(look, "fill")}
                                    aria-disabled={openLeaving.busy}
                                    onClick={() =>
                                        void leaveBatch(open.id, data.timezone)
                                    }
                                >
                                    {openLeaving.busy
                                        ? "Leaving…"
                                        : openLeave.yes}
                                </button>
                                <button
                                    type="button"
                                    className={button(look, "outline")}
                                    onClick={() => setLeaving(null)}
                                >
                                    {openLeave.keep}
                                </button>
                            </>
                        )
                    ) : null}
                    {placeIn(open.id) ? null : (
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
                            onClick={() => openSheet("one")}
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
                    key={`${open.id}-${opens}`}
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
                    onSignIn={(mode, again) => {
                        setSheet(null);
                        const back = () => {
                            show(open.id, mode === "week");
                            openSheet(mode);
                        };
                        if (again) signIn.signInAgain(back);
                        else
                            signIn.signedIn(
                                back,
                                `the member signs in here and joins ${open.name}`,
                            );
                    }}
                />
            ) : null}
        </>,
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
    | { kind: "booked"; line: string; asked: boolean };

/** What the signed-in member could pay one picked class with. */
interface OneCredit {
    startAt: string;
    credit: OfferedCredit | null | "checking";
}

/** The one credit a picked class would be paid with. */
function CreditRow({ credit }: { credit: OfferedCredit }) {
    const row = payRow(credit);
    return (
        <div className="mt-4 text-[15px]">
            <p className="text-[14px] font-semibold">Pays with</p>
            <div className="border-site-border mt-2 flex min-h-[52px] items-center justify-between gap-3 rounded-[var(--site-radius)] border px-3">
                <span>
                    <strong className="block">{row.name}</strong>
                    <span className="text-site-body text-[13px]">
                        {row.sub}
                    </span>
                </span>
                <span className="text-[13px] font-semibold">
                    {credit.kind === "PACK" ? "1 class" : row.tag}
                </span>
            </div>
        </div>
    );
}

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
    onSignIn,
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
    /** Sign in, then come back to this sheet; `again` when the session ended. */
    onSignIn: (mode: "week" | "one", again: boolean) => void;
}) {
    const zone = data.timezone;
    const now = pinned ?? new Date();
    const starts = startChoices(zone, now);
    const [chosen, setChosen] = useState<number[] | null>(null);
    const [startsOn, setStartsOn] = useState(starts[0].date);
    const [payIndex, setPayIndex] = useState(0);
    const [one, setOne] = useState<string | null>(null);
    const [oneCredit, setOneCredit] = useState<OneCredit | null>(null);
    // One key per attempt, kept so a retry never books twice.
    const attempt = useRef<{ startAt: string; key: string } | null>(null);
    const [phase, setPhase] = useState<Phase>({ kind: "form" });
    const mine =
        standing.kind === "ready"
            ? (standing.data.batches.find((b) => b.batchId === batch.id) ??
              null)
            : null;
    const pays = mine?.pays ?? [];
    const pay: OfferedCredit | null = pays.at(payIndex) ?? pays.at(0) ?? null;
    const allowance = pay?.kind === "MEMBERSHIP" ? pay.allowance : null;
    // Every day to start with, unless the membership covers fewer: then the
    // member picks theirs, rather than undo the rest.
    const fits = allowance === null ? 7 : daysThatFit(allowance);
    const mustPick = batch.pickDays && fits > 0 && fits < batch.days.length;
    const days = chosen ?? (mustPick ? [] : batch.days);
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
        } else if (r.reason === "signed-out") {
            onSignIn("week", true);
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
        if (!actions || !offered) {
            // Paid there, or by someone signed out: the booking page takes it.
            window.location.assign(link);
            return;
        }
        setPhase({ kind: "joining" });
        if (attempt.current?.startAt !== s.startAt) {
            attempt.current = { startAt: s.startAt, key: newKey() };
        }
        const r = await actions.book({
            serviceId: batch.serviceId,
            startAt: s.startAt,
            idempotencyKey: attempt.current.key,
            pay: "CREDIT",
            ...(offered.kind === "PACK"
                ? { packPurchaseId: offered.id }
                : { subscriptionId: offered.id }),
        });
        // Refused or done: the next press is a new attempt.
        if (r.ok || (r.status >= 400 && r.status < 500)) attempt.current = null;
        const state = r.ok ? r.value.state : null;
        if (state === "CONFIRMED" || state === "REQUESTED") {
            setPhase({
                kind: "booked",
                line: `${batch.name}, ${dayLabel(s.date)}, ${timeText(batch.startMinute)}.`,
                asked: state === "REQUESTED",
            });
            onJoined();
        } else if (!r.ok && r.reason === "signed-out") {
            onSignIn("one", true);
        } else {
            setPhase({
                kind: "failed",
                message: r.ok
                    ? "That class wasn't booked. Try again."
                    : r.message,
            });
        }
    }

    function pickOne(startAt: string) {
        setOne(startAt);
        setPhase({ kind: "form" });
        if (!actions || !signedIn) return;
        setOneCredit({ startAt, credit: "checking" });
        const found = (credit: OfferedCredit | null) =>
            setOneCredit((was) =>
                was?.startAt === startAt ? { startAt, credit } : was,
            );
        // Unread, the booking page asks again before anything is paid.
        actions.credit({ serviceId: batch.serviceId, startAt }).then(
            (r) => found(r.ok ? r.value.credit : null),
            () => found(null),
        );
    }
    const checking = oneCredit?.credit === "checking";
    const offered =
        oneCredit && oneCredit.credit !== "checking" ? oneCredit.credit : null;

    const toggle = (d: number) =>
        setChosen(
            days.includes(d) ? days.filter((x) => x !== d) : [...days, d],
        );
    const label = joinLabel(days, startsOn, allowance, batch.pickDays);
    const cap = capWords(days.length, allowance, batch.pickDays);
    const dropIn = (words: string) =>
        batch.openForSingles ? (
            <button
                type="button"
                className={sheetAltButton}
                onClick={() => {
                    setPhase({ kind: "form" });
                    onMode("one");
                }}
            >
                {words}
            </button>
        ) : null;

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
            reminds: data.remindsDayBefore,
            emailed: Boolean(actions?.customer?.email),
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
                    full: noClassOn(phase.joined),
                }),
                startMinute: batch.startMinute,
                durationMinutes: batch.durationMinutes,
                zone,
                skip: noClassOn(phase.joined),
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
                    <p className="text-[22px] font-semibold">
                        {phase.joined.status === "PENDING"
                            ? "Your request is sent."
                            : "You're in."}
                    </p>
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
                <p className="text-[22px] font-semibold">
                    {phase.asked ? "Your request is sent." : "Booked."}
                </p>
                <p>{phase.line}</p>
                {phase.asked ? (
                    <p className="text-site-body">
                        {actions?.businessName ?? "The business"} will say yes
                        or no.
                    </p>
                ) : null}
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
                    Someone just took the last place. You can join the waitlist
                    {batch.openForSingles
                        ? ", or book the days that still have room"
                        : ""}
                    .
                </p>
                <button
                    type="button"
                    className={sheetButton(false)}
                    onClick={() => void doJoin(true)}
                >
                    Join the waitlist
                </button>
                {dropIn("Book one class")}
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
                                    onClick={() => pickOne(x.startAt)}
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
                {checking ? (
                    <p
                        role="status"
                        className="text-site-body mt-4 text-[15px]"
                    >
                        Checking what you can pay with…
                    </p>
                ) : offered ? (
                    <CreditRow credit={offered} />
                ) : signedIn && !oneCredit ? null : (
                    <p className="border-site-border mt-4 rounded-[var(--site-radius)] border p-3 text-[15px]">
                        <strong className="block">Pay for this class</strong>
                        <span className="text-site-body text-[13px]">
                            {price ? `${price}. ` : ""}The next step shows how
                            to pay.
                        </span>
                    </p>
                )}
                {/* The business's own rule for one class; no rule, no promise. */}
                {data.freeCancelHours != null ? (
                    <p className="text-site-body mt-3 text-[13px]">
                        {`Free to cancel until ${describeMinutes(data.freeCancelHours * 60)} before the start.`}
                    </p>
                ) : null}
                {phase.kind === "failed" ? (
                    <p role="alert" className="mt-3 text-[14px] font-semibold">
                        {phase.message}
                    </p>
                ) : null}
                <button
                    type="button"
                    className={sheetButton(
                        !s || checking || phase.kind === "joining",
                    )}
                    aria-disabled={!s || checking || phase.kind === "joining"}
                    onClick={() =>
                        s &&
                        !checking &&
                        phase.kind !== "joining" &&
                        void bookOne()
                    }
                >
                    {s
                        ? `Book ${dayLabel(s.date)}, ${timeText(batch.startMinute)}`
                        : "Pick a day"}
                </button>
            </>
        );
    } else if (!signedIn || standing.kind === "signed-out") {
        content = (
            <div className="mt-4 grid gap-2 text-[15px]">
                <p className="text-site-body">
                    Members join with their membership. Sign in first
                    {batch.openForSingles ? ", or book one class" : ""}.
                </p>
                {actions ? (
                    <button
                        type="button"
                        className={sheetButton(false)}
                        onClick={() => onSignIn("week", signedIn)}
                    >
                        Sign in
                    </button>
                ) : null}
            </div>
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
    } else if (
        mine &&
        (mine.joined || mine.offeredUntil || mine.position !== null)
    ) {
        // Back from signing in, or the address: nothing more to join.
        content = (
            <div className="mt-4 grid gap-2 text-[15px]">
                <p className="text-[19px] font-semibold">
                    {mine.joined
                        ? mine.joined.status === "PENDING"
                            ? "You've already asked to join"
                            : "You're already in this batch"
                        : mine.offeredUntil
                          ? "A place is held for you"
                          : `You're on the waitlist, ${ordinal(mine.position ?? 1)} in line`}
                </p>
                <button
                    type="button"
                    className={sheetButton(false)}
                    onClick={onClose}
                >
                    Back to the batch
                </button>
            </div>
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
                    Renew it to join this batch
                    {batch.openForSingles ? ", or drop in for one class" : ""}.
                </p>
                <a
                    href={ACCOUNT_TAB_HREF.plan}
                    className={
                        sheetButton(false) + " text-center leading-[52px]"
                    }
                >
                    Renew my membership
                </a>
                {dropIn("Drop in for one class")}
            </div>
        );
    } else if (pays.length === 0) {
        content = (
            <div className="mt-4 grid gap-2 text-[15px]">
                <p className="text-[19px] font-semibold">
                    Batches are for members
                </p>
                <p className="text-site-body">
                    Pick a membership that includes {batch.name}
                    {batch.openForSingles ? ", or drop in once" : ""}.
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
                {dropIn("Drop in for one class")}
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
                {dropIn("Book one class instead")}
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
                    ) : mustPick ? (
                        <p className="mt-2 text-[14px]">
                            {`Your membership covers up to ${fits} ${fits === 1 ? "day" : "days"} a week. Pick ${fits === 1 ? "yours" : "which"}.`}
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
                    the batch any time from this page.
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
                {cap?.over &&
                (!batch.pickDays || daysThatFit(allowance ?? 0) === 0) ? (
                    <>
                        {dropIn("Book one class instead")}
                        <a
                            href={actions?.membershipsHref ?? "/"}
                            className={cn(
                                sheetAltButton,
                                "inline-flex items-center justify-center",
                            )}
                        >
                            See other memberships
                        </a>
                    </>
                ) : null}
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
                    {batch.openForSingles || !actions
                        ? segment("one", "Just one class")
                        : null}
                </div>
            )}
            {content}
        </Sheet>
    );
}

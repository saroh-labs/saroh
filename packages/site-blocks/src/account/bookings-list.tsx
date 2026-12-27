"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { BatchLeft, MemberBatches } from "../batches/model";
import type { Result } from "../booking-flow/api";
import { usePayInPerson } from "../site-business";
import { BatchHeldPlaces } from "./batch-held";
import { BookingCancelSheet } from "./booking-cancel-sheet";
import { BookingDetail } from "./booking-detail";
import type { BookingsApi } from "./bookings-api";
import type {
    AccountBookingRow,
    AccountBookings,
    AccountTreatment,
} from "./bookings-model";
import {
    bookingRowLine,
    BOOKINGS_HREF,
    bookingTag,
    bookingTitle,
    bookingWhenLine,
    cancelledText,
    dueText,
    moveClassHref,
    movedText,
    treatmentLead,
    treatmentSub,
    treatmentVisitWords,
} from "./bookings-model";
import { CoursesCard } from "./courses-card";
import type { LeaveLine } from "./details-api";
import type { AccountCourse, AccountWaitlistPlace } from "./details-model";
import { bookingHref } from "./details-model";
import type { Block } from "./model";
import { CallSheet, TimesSheet } from "./move-sheet";
import {
    AccountCard,
    AccountRow,
    buttonClasses,
    rowLink,
    smallButton,
    Tag,
    Unavailable,
} from "./parts";
import { WaitlistPlaces } from "./waitlist-places";

/**
 * The account's Bookings tab (round-2 plan A, A6; board FTA-Bookings C,
 * plan 2026-12-07-001 U13): Coming up, Waitlist, Past and Cancelled, each
 * row the whole target, reading the service, when (and with whom), what
 * is paid or due, and where. On a desk the open booking stands beside the
 * list (`BookingDetail`: Move first, Add to calendar, Send a message,
 * Cancel booking); on a phone and a tablet a row opens the booking's own
 * page. Each treatment lists its visits.
 *
 * - **Move:** a one-to-one opens free times with the same person (the Move
 *   sheet, ending on "Keep it"); a class moves on the booking page,
 *   "Moving: ‹class›", where its credit moves with it; inside the
 *   free-cancel window the sheet says to call the business.
 * - **Cancel:** the sheet says what cancelling now does, as the API worked
 *   it out, and ends on "Keep it".
 * - **Nothing at all:** one card with the ways in: Book, Shop, Message.
 *
 * `?move=‹ref›` or `?cancel=‹ref›` (Home's next booking) opens that sheet.
 * Everything it changes goes through the site's server actions (`api`);
 * the page then reads the lists again. A booking that is over reads its
 * date alone until the business marks it attended or missed: never
 * "Booked" (DEC-142).
 */

type Open =
    | { kind: "move" | "call" | "cancel"; row: AccountBookingRow }
    | { kind: "visit"; treatment: AccountTreatment; visit: number }
    | null;

/** Where the open booking stands beside the list: a desk (`lg`). */
const BESIDE = "(min-width: 1024px)";

function beside(): boolean {
    return typeof window !== "undefined" && window.matchMedia(BESIDE).matches;
}

export function AccountBookingsTab({
    bookings,
    businessName,
    phone,
    api,
    initial = null,
    waitlist = null,
    courses,
    leaveLine,
    now,
    where = null,
    bookHref = "/book",
    shopHref = null,
    messagesHref = null,
    batchHeld = null,
}: {
    bookings: Block<AccountBookings>;
    businessName: string;
    /** The business's public phone, for "Call"; null when it shows none. */
    phone: string | null;
    api: BookingsApi;
    /** A sheet to open on arrival (`?move=` or `?cancel=`). */
    initial?: { kind: "move" | "cancel"; ref: string } | null;
    /** Their places in a class's line (DEC-142); null draws none. */
    waitlist?: Block<AccountWaitlistPlace[]> | null;
    /** Their courses (DEC-142); left out, none are drawn. */
    courses?: Block<AccountCourse[]>;
    leaveLine?: LeaveLine;
    /** When the page was drawn (ISO), for the waitlist's words. */
    now?: string;
    /** The business's one place, for each row's "where"; null: none said. */
    where?: string | null;
    /** The booking page, while it takes bookings; null hides Book. */
    bookHref?: string | null;
    /** The shop, while it takes orders; null hides Shop. */
    shopHref?: string | null;
    /** The account's Messages; null hides Send a message. */
    messagesHref?: string | null;
    /** Their batches' news (DEC-315): held, in line, stopped; null draws none. */
    batchHeld?: {
        standing: MemberBatches | null;
        take: (batchId: string) => Promise<Result<{ booked: number }>>;
        leave?: (batchId: string) => Promise<Result<BatchLeft>>;
    } | null;
}) {
    const router = useRouter();
    const [said, setSaid] = useState<string | null>(null);
    const lists = bookings.ok ? bookings.value : null;
    const comingUp = lists?.comingUp ?? [];

    const [open, setOpen] = useState<Open>(() => {
        const row = initial
            ? comingUp.find((r) => r.ref === initial.ref)
            : undefined;
        if (!initial || !row) return null;
        if (initial.kind === "cancel")
            return row.cancel ? { kind: "cancel", row } : null;
        if (row.move === "sheet") return { kind: "move", row };
        if (row.move === "call") return { kind: "call", row };
        return null;
    });
    // The booking open beside the list: the next one until another is picked.
    const [picked, setPicked] = useState<string | null>(null);

    // A class asked to move from Home goes to the booking page.
    useEffect(() => {
        if (initial?.kind !== "move") return;
        const row = comingUp.find((r) => r.ref === initial.ref);
        if (row?.move === "page") router.push(moveClassHref(row.ref));
        // Once, on arrival.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function close() {
        setOpen(null);
        if (initial) router.replace(BOOKINGS_HREF, { scroll: false });
    }

    function done(words: string) {
        setOpen(null);
        setSaid(words);
        router.replace(BOOKINGS_HREF, { scroll: false });
        router.refresh();
    }

    const every = lists
        ? [...lists.comingUp, ...lists.past, ...lists.cancelled]
        : [];
    const shown = every.find((r) => r.ref === picked) ?? comingUp.at(0) ?? null;
    const waiting = waitlist?.ok ? waitlist.value.length > 0 : false;
    const nothing =
        lists !== null &&
        every.length === 0 &&
        lists.treatments.length === 0 &&
        !waiting &&
        // In a batch, asking, held or in line: that is something.
        !batchHeld?.standing?.batches.some(
            (b) => b.joined ?? b.offeredUntil ?? b.position,
        );

    const book = bookHref ? (
        <Link href={bookHref} className={buttonClasses(true)}>
            {/* "Another" only when there is one already. */}
            {comingUp.length === 0 ? "Book a time" : "Book another"}
        </Link>
    ) : undefined;
    const message = messagesHref ? (
        <Link href={messagesHref} className={buttonClasses(false)}>
            Send a message
        </Link>
    ) : null;

    function rows(list: AccountBookingRow[], past = false) {
        return list.map((row) => (
            <BookingListRow
                key={row.ref}
                row={row}
                past={past}
                where={where}
                current={shown?.ref === row.ref}
                onPick={() => setPicked(row.ref)}
            />
        ));
    }

    return (
        <div className="grid gap-3.5">
            {said ? (
                <p role="status" className="text-site-body text-sm">
                    {said}
                </p>
            ) : null}

            {!lists ? (
                <AccountCard
                    labelledBy="bookings-coming-up"
                    title="Coming up"
                    actions={
                        book || message ? (
                            <>
                                {book}
                                {message}
                            </>
                        ) : undefined
                    }
                >
                    <Unavailable what="Your bookings" />
                </AccountCard>
            ) : nothing ? (
                <AccountCard
                    labelledBy="bookings-nothing"
                    title="Nothing booked"
                    lead={`What you book with ${businessName} shows here.`}
                    actions={
                        <>
                            {bookHref ? (
                                <Link
                                    href={bookHref}
                                    className={buttonClasses(true)}
                                >
                                    Book a time
                                </Link>
                            ) : null}
                            {shopHref ? (
                                <Link
                                    href={shopHref}
                                    className={buttonClasses(!bookHref)}
                                >
                                    Go to the shop
                                </Link>
                            ) : null}
                            {message}
                        </>
                    }
                />
            ) : (
                <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
                    <div className="grid min-w-0 gap-3.5">
                        <AccountCard
                            labelledBy="bookings-coming-up"
                            title="Coming up"
                            sub={String(comingUp.length)}
                            lead={
                                comingUp.length === 0
                                    ? "Nothing booked."
                                    : undefined
                            }
                            actions={book}
                        >
                            {comingUp.length > 0 ? (
                                <div className="mt-3">{rows(comingUp)}</div>
                            ) : null}
                        </AccountCard>
                        {batchHeld ? (
                            <BatchHeldPlaces
                                standing={batchHeld.standing}
                                take={batchHeld.take}
                                leave={batchHeld.leave}
                                now={now ?? new Date().toISOString()}
                            />
                        ) : null}
                        {waitlist && leaveLine ? (
                            <WaitlistPlaces
                                heading="Waitlist"
                                places={waitlist}
                                show="all"
                                leave={leaveLine}
                                now={now ?? new Date().toISOString()}
                            />
                        ) : null}
                        {lists.past.length > 0 ? (
                            <AccountCard
                                labelledBy="bookings-past"
                                title="Past"
                            >
                                <div className="mt-3">
                                    {rows(lists.past, true)}
                                </div>
                            </AccountCard>
                        ) : null}
                        {lists.cancelled.length > 0 ? (
                            <AccountCard
                                labelledBy="bookings-cancelled"
                                title="Cancelled"
                            >
                                <div className="mt-3">
                                    {rows(lists.cancelled)}
                                </div>
                            </AccountCard>
                        ) : null}
                        {lists.treatments.map((t) => (
                            <TreatmentCard
                                key={t.ref}
                                treatment={t}
                                onBook={(visit) =>
                                    setOpen({
                                        kind: "visit",
                                        treatment: t,
                                        visit,
                                    })
                                }
                            />
                        ))}
                    </div>
                    {shown ? (
                        // Beside the list on a desk only; a phone opens the
                        // booking's own page from its row.
                        <div className="hidden lg:sticky lg:top-6 lg:block">
                            <BookingDetail
                                row={shown}
                                // The API's lists say what is over.
                                over={lists.past.includes(shown)}
                                where={where}
                                messagesHref={messagesHref}
                                labelledBy="bookings-open"
                                pay={api.pay}
                                onMove={() =>
                                    setOpen({
                                        kind:
                                            shown.move === "call"
                                                ? "call"
                                                : "move",
                                        row: shown,
                                    })
                                }
                                onCancel={() =>
                                    setOpen({ kind: "cancel", row: shown })
                                }
                            />
                        </div>
                    ) : null}
                </div>
            )}

            {courses ? <CoursesCard courses={courses} /> : null}

            <TimesSheet
                open={open?.kind === "move"}
                title={
                    open?.kind === "move" ? `Move ${open.row.service}` : "Move"
                }
                lead={
                    open?.kind === "move" && open.row.staff
                        ? `Same service, with ${open.row.staff}.`
                        : "Same service."
                }
                load={() =>
                    open?.kind === "move"
                        ? api.moveTimes(open.row.ref)
                        : Promise.resolve({ ok: false, message: "" })
                }
                cta={(label) => `Move to ${label}`}
                confirm={async (startAt) =>
                    open?.kind === "move"
                        ? api.move(open.row.ref, startAt)
                        : { ok: false, message: "" }
                }
                onDone={(label, told) =>
                    done(movedText(label, businessName, told))
                }
                onClose={close}
                businessName={businessName}
            />
            <TimesSheet
                open={open?.kind === "visit"}
                title={
                    open?.kind === "visit"
                        ? `Book visit ${open.visit}`
                        : "Book a visit"
                }
                lead={
                    open?.kind === "visit"
                        ? `${open.treatment.name}, visit ${open.visit} of ${open.treatment.visits.length}.`
                        : ""
                }
                groupLabel="Time"
                load={() =>
                    open?.kind === "visit"
                        ? api.visitTimes(open.treatment.ref)
                        : Promise.resolve({ ok: false, message: "" })
                }
                cta={(label) => `Book ${label}`}
                confirm={async (startAt) =>
                    open?.kind === "visit"
                        ? api.bookVisit(open.treatment.ref, startAt)
                        : { ok: false, message: "" }
                }
                onDone={(label) =>
                    done(
                        open?.kind === "visit"
                            ? `Visit ${open.visit} booked for ${label}.`
                            : `Booked for ${label}.`,
                    )
                }
                onClose={close}
                businessName={businessName}
                leave="Not now"
            />
            <CallSheet
                open={open?.kind === "call"}
                title={
                    open?.kind === "call" ? `Move ${open.row.service}` : "Move"
                }
                lead={open?.kind === "call" ? bookingTitle(open.row) : ""}
                businessName={businessName}
                phone={phone}
                onClose={close}
            />
            <BookingCancelSheet
                row={open?.kind === "cancel" ? open.row : null}
                cancel={api.cancel}
                onDone={(result) => done(cancelledText(result))}
                onClose={close}
            />
        </div>
    );
}

/**
 * One booking in a list (board C): the whole row is the target. On a desk
 * it opens the booking beside the list; elsewhere, its own page (the
 * link's own address, so it opens in a new tab too).
 */
function BookingListRow({
    row,
    past,
    where,
    current,
    onPick,
}: {
    row: AccountBookingRow;
    /** Its time has passed: it reads its date alone until it is marked. */
    past: boolean;
    where: string | null;
    current: boolean;
    onPick: () => void;
}) {
    const place = usePayInPerson();
    const tag = bookingTag(row, past);
    const due = dueText(row, place, past);
    const line = bookingRowLine(row, place, where);
    return (
        <Link
            href={bookingHref(row.ref)}
            aria-current={current ? "true" : undefined}
            onClick={(event) => {
                if (!beside()) return;
                event.preventDefault();
                onPick();
            }}
            className={rowLink}
        >
            <span className="min-w-0 flex-1">
                <span className="block break-words text-[15px] font-semibold leading-snug">
                    {row.service}
                </span>
                <span className="text-site-body mt-0.5 block text-[13.5px] leading-normal">
                    {bookingWhenLine(row)}
                </span>
                {due ? (
                    <span className="block break-words text-[13.5px] font-semibold leading-normal">
                        {due}
                    </span>
                ) : null}
                {line ? (
                    <span className="text-site-body block break-words text-[13.5px] leading-normal">
                        {line}
                    </span>
                ) : null}
            </span>
            {tag ? (
                <Tag
                    tone={row.state === "booked" && !past ? "accent" : "quiet"}
                >
                    {tag}
                </Tag>
            ) : null}
        </Link>
    );
}

function TreatmentCard({
    treatment,
    onBook,
}: {
    treatment: AccountTreatment;
    onBook: (visit: number) => void;
}) {
    const now = new Date();
    return (
        <AccountCard
            labelledBy={`treatment-${treatment.ref}`}
            title={treatment.name}
            sub={treatmentSub(treatment)}
            lead={treatmentLead(treatment) ?? undefined}
        >
            {treatment.visits.map((visit) => {
                const words = treatmentVisitWords(visit, treatment, now);
                return (
                    <AccountRow
                        key={visit.number}
                        title={words.title}
                        sub={words.sub || undefined}
                        tag={
                            words.tag ? (
                                <Tag tone={words.today ? "accent" : "quiet"}>
                                    {words.tag}
                                </Tag>
                            ) : undefined
                        }
                        actions={
                            treatment.bookNext === visit.number ? (
                                <button
                                    type="button"
                                    onClick={() => onBook(visit.number)}
                                    className={smallButton}
                                >
                                    Book visit {visit.number}
                                </button>
                            ) : undefined
                        }
                    />
                );
            })}
        </AccountCard>
    );
}

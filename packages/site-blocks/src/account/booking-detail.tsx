"use client";

import Link from "next/link";

import { usePayInPerson } from "../site-business";
import type { AccountBookingRow } from "./bookings-model";
import {
    bookingSpan,
    bookingTag,
    bookingTitle,
    bookingWhere,
    calendarHref,
    cancelNote,
    dueText,
    moveClassHref,
    paidText,
} from "./bookings-model";
import { AccountCard, buttonClasses, JoinCallLink, Tag } from "./parts";

/**
 * What is still to pay (`dueText`) for a page drawn on the server, which
 * can't read the business's pay-in-person words itself: Home's Next up.
 */
export function BookingDue({
    row,
    className,
}: {
    row: Parameters<typeof dueText>[0];
    className?: string;
}) {
    const due = dueText(row, usePayInPerson());
    return due ? <span className={className}>{due}</span> : null;
}

/**
 * One booking, open (board FTA-Bookings C; plan 2026-12-07-001 U13): the
 * service, its day and time, with whom, where, what was paid and what is
 * still due, the free cancel time, then Join video call first while an
 * online one is to come (the one filled button), Move, Add to calendar,
 * Send a message and Cancel booking. The Bookings tab draws it beside the list on a desk; the
 * booking's own page draws it alone. Its sheets belong to whoever draws it.
 *
 * Move and Cancel keep the row's names (`Move ‹service · time›`) for a
 * screen reader, so the tab and the page say the same thing.
 */
export function BookingDetail({
    row,
    over,
    where = null,
    messagesHref = null,
    labelledBy,
    onMove,
    onCancel,
}: {
    row: AccountBookingRow;
    /** Its time has passed: no Move, Cancel or calendar, the date alone. */
    over: boolean;
    /** The business's one place, for "where" (null: none said). */
    where?: string | null;
    messagesHref?: string | null;
    labelledBy: string;
    onMove: () => void;
    onCancel: () => void;
}) {
    const place = usePayInPerson();
    const tag = bookingTag(row, over);
    const live = !over && row.state === "booked";
    const facts = [
        bookingSpan(row),
        row.visit ? `Visit ${row.visit.number} of ${row.visit.of}` : null,
        row.staff ? `With ${row.staff}` : null,
        bookingWhere(row, where),
        row.state === "cancelled" ? null : paidText(row.paid, place),
        row.cancelledLate ? "Cancelled late" : null,
    ].filter((f): f is string => Boolean(f));
    const due = dueText(row, place, over);
    const name = bookingTitle(row);
    // Join leads while there is a call to join; Move is then secondary.
    const join = live && row.meetingUrl ? row.meetingUrl : null;

    const move = !live ? null : row.move === "page" ? (
        <Link
            href={moveClassHref(row.ref)}
            className={buttonClasses(!join)}
            aria-label={`Move ${name}`}
        >
            Move
        </Link>
    ) : row.move ? (
        <button
            type="button"
            className={buttonClasses(!join)}
            onClick={onMove}
            aria-label={`Move ${name}`}
        >
            Move
        </button>
    ) : null;

    return (
        <AccountCard
            labelledBy={labelledBy}
            title={row.service}
            lead={
                tag ? (
                    <Tag tone={live ? "accent" : "quiet"}>{tag}</Tag>
                ) : undefined
            }
            actions={
                live ? (
                    <>
                        {join ? (
                            <JoinCallLink
                                href={join}
                                className={buttonClasses(true)}
                            />
                        ) : null}
                        {move}
                        <a
                            href={calendarHref(row.ref)}
                            download
                            className={buttonClasses(false)}
                        >
                            Add to calendar
                        </a>
                        {messagesHref ? (
                            <Link
                                href={messagesHref}
                                className={buttonClasses(false)}
                            >
                                Send a message
                            </Link>
                        ) : null}
                        {row.cancel ? (
                            <button
                                type="button"
                                className={buttonClasses(false)}
                                onClick={onCancel}
                                aria-label={`Cancel ${name}`}
                            >
                                Cancel booking
                            </button>
                        ) : null}
                    </>
                ) : undefined
            }
        >
            <ul className="text-site-fg m-0 mt-3 grid list-none gap-1 p-0 text-[15px] leading-normal">
                {facts.map((fact) => (
                    <li key={fact} className="min-w-0 break-words">
                        {fact}
                    </li>
                ))}
                {due ? <li className="font-semibold">{due}</li> : null}
            </ul>
            {live && row.cancel ? (
                <p className="text-site-body mt-3 max-w-[60ch] text-[14px] leading-normal">
                    {cancelNote(row.cancel, row.timezone)}
                </p>
            ) : null}
        </AccountCard>
    );
}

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
import { AccountCard, buttonClasses, Tag } from "./parts";

/**
 * One booking, open (board FTA-Bookings C; plan 2026-12-07-001 U13): the
 * service, its day and time, with whom, where, what was paid and what is
 * still due, Join video call while an online one is to come, the free
 * cancel time, then Move first, Add to calendar, Send a message and
 * Cancel booking. The Bookings tab draws it beside the list on a desk; the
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
        dueText(row, place),
        row.cancelledLate ? "Cancelled late" : null,
    ].filter((f): f is string => Boolean(f));
    const name = bookingTitle(row);

    const move = !live ? null : row.move === "page" ? (
        <Link
            href={moveClassHref(row.ref)}
            className={buttonClasses(true)}
            aria-label={`Move ${name}`}
        >
            Move
        </Link>
    ) : row.move ? (
        <button
            type="button"
            className={buttonClasses(true)}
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
            </ul>
            {live && row.meetingUrl ? (
                <a
                    href={row.meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`${buttonClasses(true)} mt-3`}
                >
                    Join video call
                </a>
            ) : null}
            {live && row.cancel ? (
                <p className="text-site-body mt-3 max-w-[60ch] text-[14px] leading-normal">
                    {cancelNote(row.cancel, row.timezone)}
                </p>
            ) : null}
        </AccountCard>
    );
}

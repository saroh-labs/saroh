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

/** The detail rows' marks, on the 24 grid with round ends. */
const FACT_ICON = {
    when: "M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM4 10h16M9 3v4M15 3v4",
    who: "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6",
    where: "M12 21s-7-6.3-7-12a7 7 0 0 1 14 0c0 5.7-7 12-7 12ZM9.5 9a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
    paid: "M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM3 10h18M7 15h4",
} as const;

function FactIcon({ name }: { name: keyof typeof FACT_ICON }) {
    return (
        <svg
            width={18}
            height={18}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-fact-icon={name}
            className="text-site-muted mt-[3px] hidden shrink-0 [[data-site-look]_&]:block"
        >
            <path d={FACT_ICON[name]} />
        </svg>
    );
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
 *
 * Under a look, the date, with whom, where and what was paid each carry
 * their mark (board FTA-Bookings C). The marks are drawn by CSS only under
 * `[data-site-look]`, so Classic's account reads as it always did.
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
    const facts = (
        [
            [bookingSpan(row), "when"],
            [
                row.visit
                    ? `Visit ${row.visit.number} of ${row.visit.of}`
                    : null,
                null,
            ],
            [row.staff ? `With ${row.staff}` : null, "who"],
            [bookingWhere(row, where), "where"],
            [
                row.state === "cancelled" ? null : paidText(row.paid, place),
                "paid",
            ],
            [row.cancelledLate ? "Cancelled late" : null, null],
        ] as const
    ).filter((f): f is readonly [string, keyof typeof FACT_ICON | null] =>
        Boolean(f[0]),
    );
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
                {facts.map(([fact, icon]) => (
                    <li
                        key={fact}
                        className="flex min-w-0 items-start gap-2.5 break-words"
                    >
                        {icon ? <FactIcon name={icon} /> : null}
                        <span className="min-w-0">{fact}</span>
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

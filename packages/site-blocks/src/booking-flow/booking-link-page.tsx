"use client";

import type { LookId } from "@saroh/block-contract";
import Link from "next/link";
import { useState } from "react";

import { BookingCancelSheet } from "../account/booking-cancel-sheet";
import type {
    CancelResult,
    MoveResult,
    TimesResult,
} from "../account/bookings-api";
import { bookingSpan, cancelledText } from "../account/bookings-model";
import { bookingWhen } from "../account/model";
import { TimesSheet } from "../account/move-sheet";
import { ctaClasses } from "../blocks/cta";
import { frontButton } from "../blocks/look-front";
import { SitePageMessage } from "../site-page-message";
import type { BookingLink } from "./booking-link";

export interface BookingLinkApi {
    times: () => Promise<TimesResult>;
    move: (startAt: string) => Promise<MoveResult>;
    cancel: () => Promise<CancelResult>;
}

type Open = "move" | "cancel" | null;

/** The cancel sheet as FD-VG3-2A words it on this page. */
function cancelWords(place: "place" | "booking") {
    return {
        title: `Cancel your ${place}?`,
        confirm: `Cancel my ${place}`,
        keep: `Keep my ${place}`,
    };
}

/** " To ask about it, call …", where the business shows a phone. */
function askThem(link: BookingLink): string {
    return link.phone ? ` To ask about it, call ${link.phone}.` : "";
}

/** Who cancelled it and when, never put on the customer unless they did. */
function cancelledWords(link: BookingLink, place: string): string {
    const on = link.cancelledAt
        ? ` on ${bookingWhen(link.cancelledAt, link.booking.timezone).split(",")[0]}`
        : "";
    if (link.cancelledBy === "BUSINESS") {
        return `${link.business || "The business"} cancelled this ${place}${on}.${askThem(link)}`;
    }
    return link.cancelledBy === "CUSTOMER"
        ? `You cancelled this ${place}${on}. Nothing more to do.`
        : `This ${place} was cancelled${on}. Nothing more to do.`;
}

/**
 * The reminder's Move and Cancel page (DEC-314, board FD-VG3-2A), at
 * `/b/‹token›` on the business's own site, in its own look (`--site-*`
 * only): the booking, its free-cancel rule, and Move to another time and
 * Cancel my place, each in the account's own sheets. Past the free-cancel
 * time it says so: Keep my place, and Free up my place anyway unless the
 * business hides Cancel. Opening it, or `?do=move` / `?do=cancel` from the
 * email's buttons, only opens a sheet: nothing changes until a button in
 * it is pressed. Started, already cancelled, or cancelled by the business,
 * it says that instead.
 */
export function BookingLinkPage({
    link,
    look,
    api,
    initial = null,
}: {
    link: BookingLink;
    /** Folio, Quiet or Live (DEC-172); absent is Classic. */
    look?: LookId;
    api: BookingLinkApi;
    /** The sheet the email's button asked for; opening it changes nothing. */
    initial?: Open;
}) {
    const row = link.booking;
    const isClass = row.kind === "class";
    // What they hold: a place in a class, or a booking of their own.
    const place = isClass ? "place" : "booking";
    const late = row.cancel?.late ?? row.move === "call";
    const canMove = row.move === "sheet" || row.move === "page";
    const canCancel =
        row.cancel !== null && !(late && link.afterFreeCancel === "HIDE");
    const [open, setOpen] = useState<Open>(
        link.state === "open"
            ? initial === "move" && canMove
                ? "move"
                : initial === "cancel" && canCancel
                  ? "cancel"
                  : null
            : null,
    );
    const [done, setDone] = useState<
        | { kind: "moved"; words: string }
        | { kind: "cancelled"; words: string }
        | null
    >(null);

    const primary = look ? frontButton(look, "fill") : ctaClasses("primary");
    const secondary = look
        ? frontButton(look, "link")
        : ctaClasses("secondary");
    const eyebrow = [link.business, link.who].filter(Boolean).join(" · ");
    const signIn = (
        <>
            This link opens only this booking. To see all your bookings,{" "}
            <Link href="/account" className="underline">
                sign in with a code
            </Link>
            .
        </>
    );

    if (done) {
        return (
            <SitePageMessage
                look={look}
                eyebrow={eyebrow}
                title={done.kind === "moved" ? "Moved." : "Cancelled."}
                note={signIn}
                actions={
                    <Link href="/" data-site-primary="" className={primary}>
                        Back to {link.business || "the home page"}
                    </Link>
                }
            >
                {done.words}
            </SitePageMessage>
        );
    }

    if (link.state !== "open") {
        const ended = {
            started: {
                title: isClass
                    ? "This class has started"
                    : "This booking has started",
                body: isClass
                    ? "Links in a reminder work until the class starts. To book another, see the timetable."
                    : "Links in a reminder work until the booking starts. To book again, see the free times.",
                action: {
                    href: "/book",
                    label: isClass ? "See the timetable" : "See free times",
                },
            },
            cancelled: {
                title:
                    link.cancelledBy === "BUSINESS"
                        ? `Your ${place} is cancelled`
                        : "Already cancelled",
                body: cancelledWords(link, place),
                action: {
                    href: "/book",
                    label: isClass ? "Book another class" : "Book again",
                },
            },
            "class-cancelled": {
                title: isClass ? "This class is off" : "This booking is off",
                body: `${link.business} cancelled ${row.service} on ${bookingWhen(row.startAt, row.timezone).split(",")[0]}.${askThem(link)}`,
                action: { href: "/book", label: "Pick another time" },
            },
        }[link.state];
        return (
            <SitePageMessage
                look={look}
                eyebrow={eyebrow}
                title={ended.title}
                actions={
                    <Link
                        href={ended.action.href}
                        data-site-primary=""
                        className={primary}
                    >
                        {ended.action.label}
                    </Link>
                }
            >
                {ended.body}
            </SitePageMessage>
        );
    }

    const lateConfirm = isClass
        ? "Free up my place anyway"
        : "Cancel my booking anyway";
    const freeUntil = row.cancel?.freeUntil
        ? bookingWhen(row.cancel.freeUntil, row.timezone)
        : null;
    const rule = late
        ? link.afterFreeCancel === "HIDE"
            ? "The free-cancel time has passed. If you can't come, send the business a message."
            : isClass
              ? "The free-cancel time has passed, so the class counts as used either way. If you can't come, freeing your place lets someone waiting in."
              : "The free-cancel time has passed. If you can't come, cancelling lets someone else have the time."
        : freeUntil
          ? `Free to move or cancel until ${freeUntil}. A move keeps that time.`
          : null;
    const call =
        late && link.phone
            ? ` Moving online has closed; to move, call ${link.phone}.`
            : "";

    return (
        <>
            <SitePageMessage
                look={look}
                eyebrow={eyebrow}
                title={late ? "Too late to cancel free" : row.service}
                note={signIn}
                actions={
                    late ? (
                        <>
                            <Link
                                href="/"
                                data-site-primary=""
                                className={primary}
                            >
                                {`Keep my ${place}`}
                            </Link>
                            {canCancel ? (
                                <button
                                    type="button"
                                    className={secondary}
                                    onClick={() => setOpen("cancel")}
                                >
                                    {lateConfirm}
                                </button>
                            ) : null}
                        </>
                    ) : (
                        <>
                            {canMove ? (
                                <button
                                    type="button"
                                    data-site-primary=""
                                    className={primary}
                                    onClick={() => setOpen("move")}
                                >
                                    Move to another time
                                </button>
                            ) : null}
                            {canCancel ? (
                                <button
                                    type="button"
                                    className={canMove ? secondary : primary}
                                    onClick={() => setOpen("cancel")}
                                >
                                    {`Cancel my ${place}`}
                                </button>
                            ) : null}
                        </>
                    )
                }
            >
                {late ? `${row.service}, ` : ""}
                {bookingSpan(row)}
                {row.staff ? `, with ${row.staff}` : ""}. {rule}
                {call}
            </SitePageMessage>
            <TimesSheet
                open={open === "move"}
                title={`Move ${row.service}`}
                lead={
                    row.staff
                        ? `Same ${row.kind === "class" ? "class" : "service"}, with ${row.staff}.`
                        : `Same ${row.kind === "class" ? "class" : "service"}.`
                }
                load={api.times}
                cta={(label) => `Move to ${label}`}
                confirm={(startAt) => api.move(startAt).then(asMoveDone)}
                onDone={(label) =>
                    setDone({
                        kind: "moved",
                        words: `Your ${place} is now ${label}. Your old ${isClass ? "place" : "time"} is free for someone else.`,
                    })
                }
                onClose={() => setOpen(null)}
                businessName={link.business}
            />
            <BookingCancelSheet
                row={open === "cancel" ? row : null}
                cancel={() => api.cancel()}
                onDone={(result) =>
                    setDone({
                        kind: "cancelled",
                        // The heading already says "Cancelled.".
                        words: `Your ${isClass ? "place" : "time"} is free for someone else. ${cancelledText(result).replace(/^Cancelled\.\s*/, "")}`.trim(),
                    })
                }
                onClose={() => setOpen(null)}
                words={
                    late
                        ? { ...cancelWords(place), confirm: lateConfirm }
                        : cancelWords(place)
                }
                onMove={canMove && !late ? () => setOpen("move") : null}
            />
        </>
    );
}

function asMoveDone(
    r: MoveResult,
): { ok: true; told?: boolean } | { ok: false; message: string } {
    if (r.ok) return { ok: true, told: r.told };
    return {
        ok: false,
        message: "message" in r ? r.message : "That didn't go through.",
    };
}

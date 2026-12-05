"use client";

import { useEffect, useState } from "react";

import type { LookId } from "@saroh/block-contract";

import { daysUrl } from "../booking-flow/api";
import { dateIn, dateText, isBookingDays, timeIn } from "../booking-flow/model";
import { timeWords } from "../lib/clock";
import { cn } from "../lib/utils";
import { useQrSource, withQrSource } from "../qr-source";
import { SiteLink } from "../site-link";
import type { Slot } from "./booking";
import { frontButton } from "./look-front";
import type { PublicService } from "./service-words";
import { formatDuration, servicePriceWords } from "./service-words";
import { focusRing, serviceHref } from "./services-cards";

/**
 * The Services `nextOpen` layout (5 Dec boards, Services E): a row a
 * service, with its name, how long it takes and its price, its next open
 * time and Book. The time is read in the browser from the same days read
 * the booking block and the booking page use, so the cached page never
 * claims one; it links into the booking page at that time. A service with
 * nothing open in the two weeks says so, as the booking block does, with
 * Ask beside it, and keeps Book. Book follows the section's "Show a Book
 * button" (`showBook`); its words, the nothing-open line and Ask are the
 * merchant's when set (5 Dec).
 *
 * `slots` are sample open times (previews, tests): every service gets the
 * first, drawn in the visitor's zone, linking nowhere.
 */

/** Said on a row with nothing open, as the booking block says it. */
export const NOTHING_OPEN = "No open times in the next two weeks";

type NextState =
    | { kind: "loading" }
    /** `zone` is the business's; null for samples (the visitor's). */
    | { kind: "ready"; slot: Slot | null; zone: string | null }
    | { kind: "error" };

function visitorZone(): string {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
        return "UTC";
    }
}

/** One service's first open time, from its days read. */
async function readNext(
    apiUrl: string,
    siteId: string,
    serviceId: string,
): Promise<NextState> {
    try {
        const res = await fetch(daysUrl(apiUrl, siteId, serviceId), {
            headers: { accept: "application/json" },
        });
        // 404/410: the service can't be booked online, so nothing is open.
        if (res.status === 404 || res.status === 410) {
            return { kind: "ready", slot: null, zone: null };
        }
        if (!res.ok) return { kind: "error" };
        const body: unknown = await res.json().catch(() => null);
        if (!isBookingDays(body)) return { kind: "error" };
        const first = body.days
            .filter((d) => d.open)
            .flatMap((d) => d.starts)
            .find((s) => s.placesLeft === null || s.placesLeft > 0);
        return {
            kind: "ready",
            slot: first ? { startAt: first.startAt, endAt: first.endAt } : null,
            zone: body.timezone,
        };
    } catch {
        return { kind: "error" };
    }
}

const fill =
    "inline-flex min-h-11 w-full items-center justify-center rounded-[var(--site-radius)] bg-site-accent px-5 text-[15px] font-semibold text-site-accent-fg";

const chip =
    "border-site-border text-site-fg inline-flex min-h-11 items-center gap-2 rounded-[var(--site-radius)] border px-3.5 text-[15px] tabular-nums";

export function ServicesNextOpen({
    services,
    showPrices,
    showDescriptions,
    label,
    showBook = true,
    nothingOpen,
    askLabel,
    bookHref,
    askHref,
    look,
    apiUrl,
    siteId,
    slots,
}: {
    services: PublicService[];
    showPrices: boolean;
    showDescriptions: boolean;
    /** The merchant's button words; null keeps "Book". */
    label: string | null;
    /** "Show a Book button": false draws no Book on any row. */
    showBook?: boolean;
    /** The merchant's line for nothing open; absent, `NOTHING_OPEN`. */
    nothingOpen?: string;
    /** The merchant's words for Ask; absent, "Ask". */
    askLabel?: string;
    bookHref?: string;
    /** The enquiry form, for Ask beside a service with nothing open. */
    askHref?: string | null;
    look?: LookId;
    apiUrl: string;
    siteId?: string | null;
    slots?: Slot[];
}) {
    const source = useQrSource();
    const words = label ?? "Book";
    const ids = services.map((s) => s.id).join(",");
    const reads = slots === undefined && typeof siteId === "string";
    const [next, setNext] = useState<Record<string, NextState>>({});

    useEffect(() => {
        if (!reads || !ids || typeof siteId !== "string") return;
        let active = true;
        // shortcut: one days read per service; a services-wide "next open"
        // read on the API would be one request, if lists grow long.
        for (const id of ids.split(",")) {
            void readNext(apiUrl, siteId, id).then((state) => {
                if (active) setNext((was) => ({ ...was, [id]: state }));
            });
        }
        return () => {
            active = false;
        };
    }, [reads, ids, apiUrl, siteId]);

    const stateOf = (id: string): NextState | null =>
        slots !== undefined
            ? { kind: "ready", slot: slots[0] ?? null, zone: null }
            : reads
              ? (next[id] ?? { kind: "loading" })
              : null;

    return (
        <ul
            data-services-next-open=""
            className="border-site-border mt-8 border-t"
        >
            {services.map((service) => {
                const price = showPrices ? servicePriceWords(service) : null;
                const facts = [formatDuration(service.durationMinutes), price]
                    .filter(Boolean)
                    .join(", ");
                const state = stateOf(service.id);
                return (
                    <li
                        key={service.id}
                        className={
                            showBook
                                ? "border-site-border text-site-fg grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 border-b py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,15rem)_9.5rem] sm:gap-x-8"
                                : "border-site-border text-site-fg grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 border-b py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,15rem)] sm:gap-x-8"
                        }
                    >
                        <div className="col-span-full min-w-0 sm:col-span-1">
                            <h3 className="font-site-heading text-[calc(1.375rem*var(--site-heading-scale))] font-semibold leading-tight tracking-[-0.01em]">
                                {service.name}
                            </h3>
                            <p className="text-site-muted mt-1 text-[15px] tabular-nums">
                                {facts}
                            </p>
                            {showDescriptions && service.description ? (
                                <p className="text-site-body mt-1 whitespace-pre-line text-[15px] leading-relaxed">
                                    {service.description}
                                </p>
                            ) : null}
                        </div>
                        <div className="min-w-0">
                            <NextTime
                                state={state}
                                service={service}
                                bookHref={bookHref}
                                askHref={askHref}
                                source={source}
                                nothingOpen={nothingOpen ?? NOTHING_OPEN}
                                askLabel={askLabel}
                            />
                        </div>
                        {!showBook ? null : bookHref ? (
                            <SiteLink
                                href={serviceHref(bookHref, service.id, source)}
                                aria-label={`${words}: ${service.name}`}
                                className={
                                    look
                                        ? frontButton(look, "outline")
                                        : cn(
                                              fill,
                                              "cursor-pointer transition-[opacity,transform] hover:opacity-90 active:scale-[0.98]",
                                              focusRing,
                                          )
                                }
                            >
                                {words}
                            </SiteLink>
                        ) : (
                            // The editor's canvas has no booking page: the
                            // words show, and go nowhere.
                            <span
                                className={
                                    look ? frontButton(look, "outline") : fill
                                }
                            >
                                {words}
                            </span>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

function NextTime({
    state,
    service,
    bookHref,
    askHref,
    source,
    nothingOpen,
    askLabel,
}: {
    state: NextState | null;
    service: PublicService;
    bookHref?: string;
    askHref?: string | null;
    source: string | null;
    nothingOpen: string;
    askLabel?: string;
}) {
    // Nowhere to read from (no site): nothing is claimed.
    if (state === null) return null;
    if (state.kind === "loading") {
        return (
            <span role="status" className="text-site-muted text-[14px]">
                Checking open times…
            </span>
        );
    }
    if (state.kind === "error") {
        return (
            <span className="text-site-muted text-[14px]">
                Open times didn&apos;t load.
            </span>
        );
    }
    if (state.slot === null) {
        return (
            <span data-booking-none="" className="text-site-muted text-[14px]">
                {nothingOpen}
                {/* The default's full stop, its own text as it always was. */}
                {nothingOpen === NOTHING_OPEN ? "." : null}{" "}
                {askHref ? (
                    <SiteLink
                        href={askHref}
                        aria-label={
                            askLabel
                                ? `${askLabel}: ${service.name}`
                                : `Ask about ${service.name}`
                        }
                        className={cn(
                            "text-site-accent-text inline-flex min-h-11 items-center rounded-sm font-semibold underline underline-offset-4 hover:no-underline",
                            focusRing,
                        )}
                    >
                        {askLabel ?? "Ask"}
                    </SiteLink>
                ) : null}
            </span>
        );
    }
    const zone = state.zone ?? visitorZone();
    const date = dateIn(state.slot.startAt, zone);
    const when = `${dateText(date, true)}, ${timeWords(state.slot.startAt, zone)}`;
    // Only the business's own times link, and only where there is a page.
    const href =
        bookHref && state.zone
            ? withQrSource(
                  `${bookHref}?service=${encodeURIComponent(service.id)}` +
                      `&date=${date}` +
                      `&start=${encodeURIComponent(timeIn(state.slot.startAt, state.zone))}`,
                  source,
              )
            : undefined;
    const body = (
        <>
            <svg
                aria-hidden="true"
                width={16}
                height={16}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                strokeLinecap="round"
                className="shrink-0"
            >
                <path d="M4 7h16v13H4zM4 11h16M8 4v4M16 4v4" />
            </svg>
            {when}
        </>
    );
    return href ? (
        <a
            href={href}
            aria-label={`Book ${service.name}, next open ${when}`}
            data-next-open=""
            className={cn(
                chip,
                "hover:border-site-fg cursor-pointer",
                focusRing,
            )}
        >
            {body}
        </a>
    ) : (
        <span
            aria-label={`Next open ${when}`}
            data-next-open=""
            className={chip}
        >
            {body}
        </span>
    );
}

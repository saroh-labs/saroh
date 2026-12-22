"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { LookId, RenderedServicesList } from "@saroh/block-contract";
import { resolveVariant } from "@saroh/block-contract";

import { destructiveAlertClasses } from "../alert";
import { DEFAULT_API_URL } from "../api-url";
import { quietFill } from "../booking-flow/styles";
import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import type { LookProps } from "../look-context";
import { LookIcon } from "../look-icons";
import { useQrSource } from "../qr-source";
import type { Slot } from "./booking";
import { CtaButton, ctaClasses } from "./cta";
import {
    LAYOUT_SECTION,
    layoutButton,
    layoutH2,
    SectionHead,
} from "./layout-kit";
import { FrontCta, LookEyebrow } from "./look-front";
import type { PublicService, ServicesFeed } from "./service-words";
import {
    formatDuration,
    isPublicService,
    servicePriceWords,
} from "./service-words";
import {
    focusRing,
    NoTimesYet,
    ServiceBook,
    ServiceCards,
} from "./services-cards";
import { SeeAllServices } from "./services-look";
import { ServicesMenu } from "./services-menu";
import { ServicesNextOpen } from "./services-next-open";
import { ServicePhotoCards } from "./services-photo-cards";

export {
    formatDuration,
    formatPrice,
    servicePriceWords,
} from "./service-words";
export type { PublicService, ServicesFeed } from "./service-words";

/**
 * `servicesList` v1 — the merchant's real Services, read live (#255).
 *
 * The section stores only which services, in what order. Names, durations and
 * prices come from the public endpoint when the page is viewed:
 *
 *   GET ${NEXT_PUBLIC_API_URL}/public/sites/:siteId/services?ids=a,b,c
 *
 * which returns only the site's own business's services that may still be
 * offered (active, not deleted, Appointments not switched off), in the order
 * asked for (07 B-L2). With no site to ask through, it lists none. So:
 * - a service deleted or archived after publish is simply absent;
 * - none left: the block renders NOTHING — a heading over an empty list, or a
 *   "Book now" for services that no longer exist, would promise what the
 *   business cannot keep;
 * - the request fails: the block's own error state, with a retry, like booking.
 *
 * A Book page is the exception, because it IS the way to book: `/book` hands
 * this list what the booking flow offers (`feed`, `lib/book-page-offer.ts` in
 * saroh.app), so the stored ids narrow it only when a merchant chose some, and
 * no service the flow offers is out of reach.
 *
 * `services` skips the fetch. The catalog and the snapshot tests pass sample
 * services through it, because fixture ids belong to no real Service.
 *
 * Drawn from `--site-*` only; gate G2 fails the build otherwise.
 */

type LoadState =
    | { kind: "loading" }
    | { kind: "ready"; services: PublicService[] }
    | { kind: "error" };

/** How long the first failed read waits before its one quiet retry. */
const RETRY_AFTER_MS = 800;

export default function ServicesListSection({
    content,
    apiUrl = DEFAULT_API_URL,
    siteId,
    services,
    feed,
    bookHref: siteBookHref,
    slots,
    look,
    isOwnerPreview,
}: LookProps & {
    content: RenderedServicesList;
    /** Base URL of the public API. See {@link DEFAULT_API_URL}. */
    apiUrl?: string;
    /** The site, whose own services are read; absent, none are. */
    siteId?: string | null;
    /** Sample services to draw instead of fetching (catalog, tests). */
    services?: PublicService[];
    /** Sample open times for the Next open layout (previews, tests). */
    slots?: Slot[];
    /** What the page that serves the site read for it (a Book page). */
    feed?: ServicesFeed;
    /**
     * The site's booking page (U19), on a live site only: each service links
     * to it, opened on that service. A preview has no `/book`.
     */
    bookHref?: string;
}) {
    const source = useQrSource();
    // "Show a Book button" off (A5): no service carries its own Book.
    const bookHref = content.showBook === false ? undefined : siteBookHref;
    const given = feed?.services ?? services;
    const moreHref = feed?.moreHref ?? null;
    const askHref = feed?.askHref ?? null;
    const [state, setState] = useState<LoadState>(
        given ? { kind: "ready", services: given } : { kind: "loading" },
    );
    const ids = content.serviceIds.join(",");
    // The ids on screen now, so a retry that lands late cannot overwrite them.
    const idsRef = useRef(ids);
    useEffect(() => {
        idsRef.current = ids;
    }, [ids]);

    const load = useCallback(async (): Promise<LoadState> => {
        if (!ids || typeof siteId !== "string") {
            return { kind: "ready", services: [] };
        }
        try {
            const res = await fetch(
                `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/services?ids=${encodeURIComponent(ids)}`,
                { headers: { accept: "application/json" } },
            );
            if (!res.ok) return { kind: "error" };
            const body: unknown = await res.json().catch(() => null);
            // Narrowed, not cast (#264): a wrong shape is an error state, not
            // a crash that takes the page down.
            if (!Array.isArray(body) || !body.every(isPublicService)) {
                return { kind: "error" };
            }
            return { kind: "ready", services: body };
        } catch {
            return { kind: "error" };
        }
    }, [apiUrl, siteId, ids]);

    useEffect(() => {
        if (given) return;
        let active = true;
        let again: ReturnType<typeof setTimeout> | undefined;
        void load().then((next) => {
            if (!active) return;
            if (next.kind !== "error") {
                setState(next);
                return;
            }
            // One quiet second try before the error: a blip (a cold API, a
            // busy editor drawing the block several times) flashed "couldn't
            // load our services" before the next draw showed them (22 Nov).
            again = setTimeout(() => {
                void load().then((retried) => {
                    if (active) setState(retried);
                });
            }, RETRY_AFTER_MS);
        });
        return () => {
            active = false;
            clearTimeout(again);
        };
    }, [given, load]);

    const retry = () => {
        const asked = ids;
        setState({ kind: "loading" });
        void load().then((next) => {
            if (idsRef.current === asked) setState(next);
        });
    };

    if (state.kind === "ready" && state.services.length === 0) return null;
    /*
     * The `cards` look (DEC-237) is the older "Show as: Cards" (G16): with
     * no variant it resolves to `cards` (`variants.ts`), and the default
     * look still honours it, since both could be picked before. Every
     * other look wins over `layout`. Nothing on a live page moves.
     */
    const variant = resolveVariant("servicesList", content);
    const cards =
        variant === "cards" ||
        (variant === "default" && content.layout === "cards");
    const menu = variant === "menu";
    // Each row's next open time, read in the browser (5 Dec boards).
    const nextOpen = variant === "nextOpen";
    // One appointment, one price (template polish).
    if (variant === "priceCard") {
        return (
            <PriceCardSection
                content={content}
                state={state}
                retry={retry}
                bookHref={bookHref}
                moreHref={moreHref}
                look={look}
            />
        );
    }

    const showPrices = content.showPrices !== false;
    const showDescriptions = content.showDescriptions !== false;
    const label = said(content.buttonLabel);

    return (
        <section className={LAYOUT_SECTION}>
            {/* Every look draws the board's rows (DEC-295, FTS-Services A),
                in its own tokens; a look adds only its eyebrow. */}
            {look ? (
                <LookEyebrow content={content} look={look} className="mb-3" />
            ) : null}
            <SectionHead
                look={look}
                title={
                    content.heading ? (
                        <EditableText field="heading">
                            {content.heading}
                        </EditableText>
                    ) : null
                }
                intro={
                    content.intro ? (
                        <EditableText field="intro">
                            {content.intro}
                        </EditableText>
                    ) : null
                }
                end={
                    moreHref ? (
                        <SeeAllServices href={moreHref} look={look} />
                    ) : null
                }
            />

            {state.kind === "loading" ? (
                // The list's own shape while it is read, so the section
                // holds its place and nothing under it jumps.
                <div
                    role="status"
                    aria-label="Loading services"
                    data-services-loading=""
                    className="border-site-border mt-8 border-t"
                >
                    {[0, 1, 2].map((i) => (
                        <div
                            key={i}
                            aria-hidden="true"
                            className="border-site-border grid gap-2.5 border-b py-5"
                        >
                            <span
                                className={cn(
                                    "block h-4 w-2/5 rounded",
                                    quietFill,
                                )}
                            />
                            <span
                                className={cn(
                                    "block h-3 w-3/4 rounded",
                                    quietFill,
                                )}
                            />
                        </div>
                    ))}
                </div>
            ) : state.kind === "error" ? (
                <div className="mt-8">
                    <p role="alert" className={destructiveAlertClasses}>
                        We couldn&apos;t load our services right now. Please try
                        again shortly.
                    </p>
                    <button
                        type="button"
                        onClick={retry}
                        className={layoutButton(look, "outline", "mt-3")}
                    >
                        Try again
                    </button>
                </div>
            ) : variant === "photoCards" ? (
                <>
                    <ServicePhotoCards
                        content={content}
                        services={state.services}
                        label={label}
                        bookHref={bookHref}
                        look={look}
                        isOwnerPreview={isOwnerPreview}
                    />
                    <ListFoot content={content} look={look} />
                </>
            ) : cards ? (
                <>
                    <ServiceCards
                        services={state.services}
                        showPrices={showPrices}
                        showDescriptions={showDescriptions}
                        label={label}
                        bookHref={bookHref}
                        askHref={askHref}
                        look={look}
                    />
                    <ListFoot content={content} look={look} />
                </>
            ) : nextOpen ? (
                <>
                    <ServicesNextOpen
                        services={state.services}
                        showPrices={showPrices}
                        showDescriptions={showDescriptions}
                        label={label}
                        showBook={content.showBook !== false}
                        nothingOpen={said(content.nothingOpenText) ?? undefined}
                        askLabel={said(content.askLabel) ?? undefined}
                        bookHref={bookHref}
                        askHref={askHref}
                        look={look}
                        apiUrl={apiUrl}
                        siteId={siteId}
                        slots={slots}
                    />
                    <ListFoot content={content} look={look} />
                </>
            ) : menu ? (
                <>
                    <ServicesMenu
                        content={content}
                        services={state.services}
                        bookHref={bookHref}
                        askHref={askHref}
                        look={look}
                    />
                    <ListFoot content={content} look={look} />
                </>
            ) : (
                <>
                    <ul className="border-site-border mt-8 border-t md:mt-10">
                        {state.services.map((service) => {
                            const price = showPrices
                                ? servicePriceWords(service)
                                : null;
                            const words = label ?? "Book";
                            const book = (
                                <>
                                    {words}
                                    <span className="md:hidden">
                                        <LookIcon name="arrow" size={16} />
                                    </span>
                                </>
                            );
                            return (
                                <li
                                    key={service.id}
                                    // The board's row (DEC-295): the name and
                                    // its line, how long with a clock, the
                                    // price and an outline Book in columns
                                    // at a desk; on a phone the price and
                                    // Book keep to the right of the name.
                                    className="border-site-border grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 border-b py-[18px] md:grid-cols-[minmax(0,1fr)_110px_110px_120px] md:items-center md:gap-x-7 md:py-6"
                                >
                                    <div className="col-start-1 row-start-1 min-w-0 md:col-start-auto md:row-start-auto">
                                        <h3 className="font-site-heading text-site-fg text-[calc(1.3125rem*var(--site-heading-scale))] font-semibold leading-tight [overflow-wrap:anywhere] md:text-[calc(1.625rem*var(--site-heading-scale))]">
                                            {service.name}
                                        </h3>
                                        {showDescriptions &&
                                        service.description ? (
                                            <p className="text-site-muted mt-0.5 whitespace-pre-line text-[15px] leading-relaxed md:text-[16px]">
                                                {service.description}
                                            </p>
                                        ) : null}
                                        <NoTimesYet
                                            service={service}
                                            askHref={askHref}
                                        />
                                    </div>
                                    <span className="text-site-body col-start-1 row-start-2 inline-flex items-center gap-1.5 text-[15px] tabular-nums md:col-start-auto md:row-start-auto md:text-[16px]">
                                        <LookIcon name="clock" size={18} />
                                        {formatDuration(
                                            service.durationMinutes,
                                        )}
                                    </span>
                                    <span className="text-site-fg col-start-2 row-start-1 whitespace-nowrap text-right text-[17px] font-semibold tabular-nums md:col-start-auto md:row-start-auto md:text-left">
                                        {price}
                                    </span>
                                    {/* The editor's canvas has no booking
                                    page: the merchant's words show, and go
                                    nowhere. */}
                                    {bookHref || label ? (
                                        <ServiceBook
                                            bookHref={bookHref}
                                            serviceId={service.id}
                                            source={source}
                                            ariaLabel={
                                                label
                                                    ? `${label}: ${service.name}`
                                                    : `Book ${service.name}`
                                            }
                                            linkClassName={cn(
                                                BOOK_IN_ROW,
                                                "md:hover:border-site-fg cursor-pointer hover:underline active:opacity-70 md:hover:no-underline",
                                                focusRing,
                                            )}
                                            className={BOOK_IN_ROW}
                                        >
                                            {book}
                                        </ServiceBook>
                                    ) : null}
                                </li>
                            );
                        })}
                    </ul>
                    <ListFoot content={content} look={look} />
                </>
            )}
        </section>
    );
}

/**
 * A row's Book: "Book →" in the accent on a phone, an outline button
 * 44px tall at a desk (the board's `.btn.sec`).
 */
const BOOK_IN_ROW =
    "text-site-accent-text col-start-2 row-start-2 inline-flex min-h-11 items-center justify-end gap-1 justify-self-end rounded-[var(--site-radius)] text-[15px] font-semibold underline-offset-4 md:col-start-auto md:row-start-auto md:w-full md:justify-center md:justify-self-auto md:border md:border-site-border md:px-5 md:text-[16px] md:text-site-fg";

/** Under the list: the merchant's button. */
function ListFoot({
    content,
    look,
}: {
    content: RenderedServicesList;
    look?: LookId;
}) {
    if (!content.cta) return null;
    return (
        <div className="mt-8">
            {look ? (
                <FrontCta content={content.cta} look={look} />
            ) : (
                <CtaButton content={content.cta} />
            )}
        </div>
    );
}

/** A value with something in it, else null: an empty string says nothing. */
function said(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}

/**
 * The `priceCard` look (template polish), as the dietician design sets out
 * its one consultation: on the left the heading, the intro and what the
 * appointment includes (rows under a label, hairlines between); on the
 * right a card for the first service still offered — its name, its price
 * set large in the heading face with "for 45 minutes", the merchant's mode
 * line, a full-width button and their follow-up line. The price and the
 * duration are always the service's own, read live; the lines around them
 * are the merchant's words. With no price set the card says how long it
 * takes and nothing about cost. On a phone the card follows the words.
 */
function PriceCardSection({
    content,
    state,
    retry,
    bookHref,
    moreHref,
    look,
}: {
    content: RenderedServicesList;
    state: LoadState;
    retry: () => void;
    bookHref?: string;
    moreHref: string | null;
    look?: LookId;
}) {
    const heading = said(content.heading);
    const intro = said(content.intro);
    const includes = (content.includes ?? [])
        .map((line) => line.trim())
        .filter(Boolean);
    const includesLabel = said(content.includesLabel);
    const words = heading !== null || intro !== null || includes.length > 0;
    const service = state.kind === "ready" ? state.services[0] : undefined;

    const card =
        state.kind === "loading" ? (
            <p className="text-site-muted text-sm">Loading…</p>
        ) : state.kind === "error" ? (
            <div>
                <p role="alert" className={destructiveAlertClasses}>
                    We couldn&apos;t load this right now. Please try again
                    shortly.
                </p>
                <button
                    type="button"
                    onClick={retry}
                    className={cn(ctaClasses("secondary"), "mt-3")}
                >
                    Try again
                </button>
            </div>
        ) : service ? (
            <PriceCard
                content={content}
                service={service}
                bookHref={bookHref}
                look={look}
            />
        ) : null;

    return (
        <section className="text-site-fg mx-auto w-full max-w-screen-xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]">
            <div
                className={
                    words
                        ? "grid items-start gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,380px)] md:gap-16"
                        : "max-w-[380px]"
                }
            >
                {words ? (
                    <div className="min-w-0">
                        {heading ? (
                            <h2 data-site-title="" className={layoutH2(look)}>
                                <EditableText field="heading">
                                    {heading}
                                </EditableText>
                            </h2>
                        ) : null}
                        {intro ? (
                            <p className="text-site-body mt-4 max-w-[var(--site-measure,62ch)] whitespace-pre-line text-[17px] leading-relaxed">
                                <EditableText field="intro">
                                    {intro}
                                </EditableText>
                            </p>
                        ) : null}
                        {includes.length > 0 ? (
                            <div className="mt-7">
                                {includesLabel ? (
                                    <p className="text-site-fg mb-2 text-[15px] font-semibold">
                                        {includesLabel}
                                    </p>
                                ) : null}
                                <ul aria-label={includesLabel ?? undefined}>
                                    {includes.map((line, i) => (
                                        <li
                                            key={i}
                                            className="text-site-body flex gap-2.5 py-1.5 text-[16px] leading-snug"
                                        >
                                            <LookIcon
                                                name="check"
                                                look={look}
                                                size={20}
                                            />
                                            {line}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ) : null}
                    </div>
                ) : null}
                <div className="min-w-0">
                    {card}
                    {moreHref ? (
                        <SeeAllServices
                            href={moreHref}
                            look={look}
                            className="mt-3"
                        />
                    ) : null}
                </div>
            </div>
        </section>
    );
}

function PriceCard({
    content,
    service,
    bookHref,
    look,
}: {
    content: RenderedServicesList;
    service: PublicService;
    bookHref?: string;
    look?: LookId;
}) {
    const source = useQrSource();
    const price =
        content.showPrices !== false ? servicePriceWords(service) : null;
    const duration = formatDuration(service.durationMinutes);
    const mode = said(content.modeLine);
    const followUp = said(content.followUpLine);
    const words = said(content.buttonLabel) ?? "Book";
    const button = layoutButton(look, "fill", "w-full justify-center");
    return (
        <div
            data-price-card=""
            className={
                look
                    ? "border-site-border bg-site-surface rounded-site-s border p-6"
                    : "border-site-border bg-site-surface rounded-site-s border p-6 sm:p-10"
            }
        >
            <h3 className="font-site-heading text-site-fg text-[calc(1.625rem*var(--site-heading-scale))] font-semibold leading-tight">
                {service.name}
            </h3>
            {price ? (
                <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
                    <span className="font-site-heading text-[calc(3.5rem*var(--site-heading-scale))] font-normal tabular-nums leading-none tracking-[-0.02em]">
                        {price}
                    </span>
                    <span className="text-site-muted text-[16px]">
                        for {duration}
                    </span>
                </p>
            ) : (
                <p className="font-site-heading mt-3 text-[calc(1.5rem*var(--site-heading-scale))] font-medium">
                    {duration}
                </p>
            )}
            {mode ? (
                <p className="text-site-body mt-2 text-[14px]">{mode}</p>
            ) : null}
            <div className="mt-5">
                {content.cta ? (
                    <CtaButton content={content.cta} />
                ) : (
                    <ServiceBook
                        bookHref={bookHref}
                        serviceId={service.id}
                        source={source}
                        ariaLabel={`${words}: ${service.name}`}
                        linkClassName={cn(
                            button,
                            "cursor-pointer transition-[opacity,transform] duration-100 ease-out hover:opacity-90 active:scale-[0.98]",
                            focusRing,
                        )}
                        className={button}
                    >
                        {words}
                    </ServiceBook>
                )}
            </div>
            {followUp ? (
                <p className="text-site-muted mt-3 text-[13px] leading-relaxed">
                    {followUp}
                </p>
            ) : null}
        </div>
    );
}

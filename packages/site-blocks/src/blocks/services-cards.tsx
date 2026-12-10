"use client";

import type { LookId } from "@saroh/block-contract";

import { cn } from "../lib/utils";
import { LookIcon } from "../look-icons";
import { useQrSource, withQrSource } from "../qr-source";
import { SiteLink } from "../site-link";
import { layoutButton } from "./layout-kit";
import { frontButton } from "./look-front";
import type { PublicService } from "./service-words";
import { formatDuration, servicePriceWords } from "./service-words";

export const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

/*
 * The design's card button: the merchant's accent, the site's radius.
 * 38px under a mouse, 44px under a finger.
 */
const cardButton = layoutButton(
    undefined,
    "outline",
    "min-h-11 shrink-0 whitespace-nowrap px-5 text-[15px]",
);

/**
 * The booking page, opened on one service. On a page a QR code's scan
 * opened, the link carries the scan's tag on (`qr-source.ts`).
 */
export function serviceHref(
    bookHref: string,
    serviceId: string,
    source: string | null,
): string {
    return withQrSource(
        `${bookHref}?service=${encodeURIComponent(serviceId)}`,
        source,
    );
}

/**
 * A service's Book: a link to the booking page opened on it, or, with no
 * booking page (the editor's canvas), the same words going nowhere.
 */
export function ServiceBook({
    bookHref,
    serviceId,
    source,
    ariaLabel,
    className,
    linkClassName,
    children,
}: {
    bookHref?: string;
    serviceId: string;
    source: string | null;
    ariaLabel: string;
    /** The words' classes when they go nowhere. */
    className: string;
    linkClassName: string;
    children: React.ReactNode;
}) {
    return bookHref ? (
        <SiteLink
            href={serviceHref(bookHref, serviceId, source)}
            aria-label={ariaLabel}
            className={linkClassName}
        >
            {children}
        </SiteLink>
    ) : (
        <span className={className}>{children}</span>
    );
}

/** Said under a service with nothing free soon; Book stays beside it. */
export const NO_TIMES_YET = "No times yet";

/**
 * "No times yet · Ask" (BLOCK-MAP §3, Services SO): the service has no time
 * free this fortnight, so a visitor is offered the enquiry form as well as
 * Book. Nothing when the read doesn't say so.
 */
export function NoTimesYet({
    service,
    askHref,
}: {
    service: PublicService;
    askHref?: string | null;
}) {
    if (service.noTimesSoon !== true) return null;
    return (
        <span data-no-times="" className="text-site-muted text-[13px]">
            {NO_TIMES_YET} ·{" "}
            {askHref ? (
                <SiteLink
                    href={askHref}
                    aria-label={`Ask about ${service.name}`}
                    className={cn(
                        "text-site-accent-text coarse:min-h-11 inline-flex items-center rounded-sm font-semibold underline underline-offset-4 hover:no-underline max-[699px]:min-h-11",
                        focusRing,
                    )}
                >
                    Ask
                </SiteLink>
            ) : (
                "Ask"
            )}
        </span>
    );
}

/**
 * The `cards` look (DEC-237), which is also the older "Show as: Cards"
 * (G16): the services side by side, as the Customer Site design draws a
 * Book page — how long, the name, a line about it, the price and a button
 * that opens the booking page on that service. Content that chose cards
 * before the look existed resolves to it (`variants.ts`), so it draws as
 * it always did.
 */
export function ServiceCards({
    services,
    showPrices,
    showDescriptions,
    label,
    bookHref,
    askHref,
    look,
}: {
    services: PublicService[];
    showPrices: boolean;
    showDescriptions: boolean;
    /** The merchant's button words; null keeps "Book". */
    label: string | null;
    bookHref?: string;
    /** The enquiry form, for a service with no times soon. */
    askHref?: string | null;
    /** Under a look, a card takes the look's card corner, not its button's. */
    look?: LookId;
}) {
    const source = useQrSource();
    const words = label ?? "Book";
    return (
        <ul
            // Fills the row (DEC-295): two services take half each, never
            // a row with an empty column; four or more sit four across.
            className="mt-8 grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))] md:mt-10 md:gap-7"
        >
            {services.map((service) => {
                const price = showPrices ? servicePriceWords(service) : null;
                return (
                    <li
                        key={service.id}
                        className={
                            look
                                ? "border-site-border bg-site-surface text-site-fg rounded-site-s grid min-w-0 content-start gap-2.5 overflow-hidden border p-5"
                                : "border-site-border bg-site-surface text-site-fg grid min-w-0 grid-rows-[auto_auto_1fr_auto] gap-2.5 overflow-hidden rounded-[var(--site-radius)] border p-6"
                        }
                    >
                        <span className="text-site-muted inline-flex items-center gap-1.5 text-[15px]">
                            <LookIcon name="clock" look={look} size={16} />
                            {formatDuration(service.durationMinutes)}
                        </span>
                        <h3 className="font-site-heading text-[calc(1.375rem*var(--site-heading-scale))] font-semibold leading-tight [overflow-wrap:anywhere]">
                            {service.name}
                        </h3>
                        {showDescriptions && service.description ? (
                            <p className="text-site-muted whitespace-pre-line text-[15px] leading-normal [text-wrap:pretty]">
                                {service.description}
                            </p>
                        ) : (
                            <span />
                        )}
                        <span className="mt-2 flex items-center gap-3">
                            <span className="flex-1 text-[17px] font-semibold tabular-nums">
                                {price}
                            </span>
                            <ServiceBook
                                bookHref={bookHref}
                                serviceId={service.id}
                                source={source}
                                ariaLabel={`${words}: ${service.name}`}
                                linkClassName={
                                    // Under a look, one filled button a
                                    // view: a card's Book is quiet.
                                    look
                                        ? frontButton(look, "quiet")
                                        : cn(
                                              cardButton,
                                              "cursor-pointer transition-[opacity,transform] hover:opacity-90 active:scale-[0.98]",
                                              focusRing,
                                          )
                                }
                                className={
                                    look
                                        ? frontButton(look, "quiet")
                                        : cardButton
                                }
                            >
                                {words}
                            </ServiceBook>
                        </span>
                        <NoTimesYet service={service} askHref={askHref} />
                    </li>
                );
            })}
        </ul>
    );
}

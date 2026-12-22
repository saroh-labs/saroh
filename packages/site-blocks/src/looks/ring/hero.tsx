"use client";

import type { RenderedHero } from "@saroh/block-contract";
import { sectionFrameOf } from "@saroh/block-contract";

import type { PublicToday } from "../../blocks/on-today";
import { todayHref } from "../../blocks/on-today";
import type { PublicService } from "../../blocks/service-words";
import { EditableText } from "../../editable-text";
import { cn } from "../../lib/utils";
import { SiteLink } from "../../site-link";
import {
    clockParts,
    clockWords,
    placesWords,
    useNextClass,
    useServices,
} from "../ironworks/data";
import { Arrow, Clock, photoOf, said } from "../ironworks/parts";
import { RgImg } from "./parts";

/**
 * Ring's opening (board 1): the photo cut on a slant beside a red wedge,
 * the headline set huge with its starred words in the red, its line and
 * two buttons; the next class to book in a pill bottom left (on a phone,
 * a line under the buttons), from the day's own read. Under it, the
 * classes named in a row between red dots (the board's strip), still.
 */
export function RingHero({
    content,
    level,
    priority,
    bookHref,
    siteId,
    apiUrl,
    today,
    now,
    stripIds,
    services,
}: {
    content: RenderedHero;
    level: 1 | 2;
    priority: boolean;
    bookHref?: string;
    siteId?: string | null;
    apiUrl: string;
    today?: PublicToday;
    now?: Date;
    /** The classes the page lists, for the strip; absent, no strip. */
    stripIds?: readonly string[];
    services?: PublicService[];
}) {
    const image = photoOf(content.image);
    const eyebrow = sectionFrameOf(content).eyebrow;
    const line = said(content.subheading);
    const next = useNextClass({ given: today, siteId, apiUrl, now });
    const nextHref = next && bookHref ? todayHref(bookHref, next) : null;
    const Heading = level === 1 ? "h1" : "h2";
    const at = next ? clockParts(next.time) : null;
    // "7" for 7:00, as the board's disc; the minutes only when it has some.
    const hour = at?.t.replace(/:00$/, "");
    const places =
        next && next.placesLeft !== null ? placesWords(next.placesLeft) : null;
    return (
        <>
            <section className="rg rg-hero" aria-label="Welcome">
                <span className="rg-wedge" aria-hidden="true" />
                <div className="rg-pbox rg-hero-pic">
                    {image ? (
                        <RgImg
                            image={image}
                            place={priority ? "first-hero" : "below"}
                            sizes="(max-width: 1023px) 100vw, 760px"
                            className="rg-kb"
                        />
                    ) : null}
                </div>
                <div className="rg-hero-body">
                    {eyebrow ? (
                        <span className="lb rg-hero-eyebrow">{eyebrow}</span>
                    ) : null}
                    <Heading className="d rg-w">
                        <EditableText field="heading">
                            {content.heading}
                        </EditableText>
                    </Heading>
                    {line ? (
                        <p className="rg-hero-line rg-fd">
                            <EditableText field="subheading">
                                {line}
                            </EditableText>
                        </p>
                    ) : null}
                    {content.cta || content.secondaryCta ? (
                        <div className="rg-hero-go rg-fd">
                            {content.cta ? (
                                <SiteLink
                                    href={content.cta.href}
                                    className="rg-btn rg-br rg-big"
                                    data-site-primary=""
                                >
                                    {content.cta.label}
                                    <Arrow />
                                </SiteLink>
                            ) : null}
                            {content.secondaryCta ? (
                                <SiteLink
                                    href={content.secondaryCta.href}
                                    className="rg-btn rg-bo rg-big"
                                >
                                    {content.secondaryCta.label}
                                </SiteLink>
                            ) : null}
                        </div>
                    ) : null}
                    {next ? (
                        <NextLink href={nextHref} className="rg-next-phone">
                            <Clock />
                            {`Next: ${next.serviceName} · ${clockWords(next.time).replace(":00", "")}${
                                places ? ` · ${places}` : ""
                            }`}
                        </NextLink>
                    ) : null}
                </div>
                {next && at ? (
                    <NextLink href={nextHref} className="rg-next rg-card rg-fd">
                        <span
                            className={cn(
                                "d rg-next-t",
                                hour !== at.t ? null : "rg-long",
                            )}
                            aria-hidden="true"
                        >
                            {hour}
                            <small>{at.ap}</small>
                        </span>
                        <span className="rg-next-words">
                            <span>
                                <span className="sr-only">
                                    {`${clockWords(next.time)}. `}
                                </span>
                                {`Next: ${next.serviceName}${nextHref ? " · Book" : ""}`}
                            </span>
                            <span className="mk">
                                {[
                                    next.staffName
                                        ? `Coach ${next.staffName}`
                                        : null,
                                    places,
                                ]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </span>
                        </span>
                    </NextLink>
                ) : null}
            </section>
            {stripIds ? (
                <Strip
                    ids={stripIds}
                    services={services}
                    siteId={siteId}
                    apiUrl={apiUrl}
                />
            ) : null}
        </>
    );
}

function NextLink({
    href,
    className,
    children,
}: {
    href: string | null;
    className: string;
    children: React.ReactNode;
}) {
    return href ? (
        <SiteLink href={href} className={className}>
            {children}
        </SiteLink>
    ) : (
        <p className={className}>{children}</p>
    );
}

/**
 * The classes in a still row between red dots, said over until the row
 * runs past the screen's edge as the board's does. It names nothing the
 * page does not say again below, so it is hidden from a reader.
 */
function Strip({
    ids,
    services,
    siteId,
    apiUrl,
}: {
    ids: readonly string[];
    services?: PublicService[];
    siteId?: string | null;
    apiUrl: string;
}) {
    const read = useServices({ ids, given: services, siteId, apiUrl });
    if (read.status !== "ready" || read.data.length < 2) return null;
    const names = read.data.map((s) => s.name);
    const row = Array.from(
        { length: Math.max(12, names.length) },
        (_, i) => names[i % names.length],
    );
    return (
        <div className="rg rg-ticker" aria-hidden="true">
            {row.flatMap((name, i) => [
                <span key={`n${i}`} className="d">
                    {name}
                </span>,
                <i key={`m${i}`} />,
            ])}
        </div>
    );
}

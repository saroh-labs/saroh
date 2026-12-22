"use client";

import type { RenderedHero } from "@saroh/block-contract";
import { sectionFrameOf } from "@saroh/block-contract";

import type { PublicToday } from "../../blocks/on-today";
import { todayHref } from "../../blocks/on-today";
import type { PublicService } from "../../blocks/service-words";
import { EditableText } from "../../editable-text";
import { SiteLink } from "../../site-link";
import { clockWords, placesWords, useNextClass, useServices } from "./data";
import { Arrow, Clock, IwImg, photoOf, said } from "./parts";

/**
 * Ironworks' opening (board 1): the photo edge to edge in black and white
 * under the board's two washes, the eyebrow, the headline set huge, its
 * line and two buttons low on the left; the next class to book bottom
 * right (on a phone, a line under the buttons), from the day's own read.
 * Under it on a desk, the classes named in a row (the board's strip),
 * still, never a loop.
 */
export function IronworksHero({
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
    return (
        <>
            <section className="iw iw-hero" aria-label="Welcome">
                {image ? (
                    <IwImg
                        image={image}
                        place={priority ? "first-hero" : "below"}
                        sizes="100vw"
                        className="iw-hero-img iw-kb"
                    />
                ) : null}
                <div className="iw-wash1" aria-hidden="true" />
                <div className="iw-wash2" aria-hidden="true" />
                <div className="iw-hero-body">
                    {eyebrow ? <span className="lb">{eyebrow}</span> : null}
                    <Heading className="d iw-w">
                        <EditableText field="heading">
                            {content.heading}
                        </EditableText>
                    </Heading>
                    {line ? (
                        <p className="iw-hero-line iw-fd">
                            <EditableText field="subheading">
                                {line}
                            </EditableText>
                        </p>
                    ) : null}
                    {content.cta || content.secondaryCta ? (
                        <div className="iw-hero-go iw-fd">
                            {content.cta ? (
                                <SiteLink
                                    href={content.cta.href}
                                    className="iw-btn iw-bv iw-big"
                                    data-site-primary=""
                                >
                                    {content.cta.label}
                                    <Arrow />
                                </SiteLink>
                            ) : null}
                            {content.secondaryCta ? (
                                <SiteLink
                                    href={content.secondaryCta.href}
                                    className="iw-btn iw-bo iw-big"
                                >
                                    {content.secondaryCta.label}
                                </SiteLink>
                            ) : null}
                        </div>
                    ) : null}
                    {next ? (
                        <NextLink href={nextHref} className="iw-next-phone">
                            <Clock />
                            {`Next: ${next.serviceName} · ${clockWords(next.time)}${
                                next.placesLeft !== null
                                    ? ` · ${placesWords(next.placesLeft)}`
                                    : ""
                            }`}
                        </NextLink>
                    ) : null}
                </div>
                {next ? (
                    <NextLink href={nextHref} className="iw-next iw-fd">
                        <span className="lb">
                            {nextHref ? "Next class · Book" : "Next class"}
                        </span>
                        <span className="d">{clockWords(next.time)}</span>
                        <span className="iw-next-line">
                            {[
                                next.serviceName,
                                next.staffName
                                    ? `Coach ${next.staffName}`
                                    : null,
                                next.placesLeft !== null
                                    ? placesWords(next.placesLeft)
                                    : null,
                            ]
                                .filter(Boolean)
                                .join(" · ")}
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

/** The classes in a still row between square marks (desk only). */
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
    const names = read.data.slice(0, 4).map((s) => s.name);
    return (
        <div className="iw iw-strip" aria-hidden="true">
            {names.flatMap((name, i) => [
                ...(i > 0 ? [<i key={`m${i}`} />] : []),
                <span key={name} className="d">
                    {name}
                </span>,
            ])}
        </div>
    );
}

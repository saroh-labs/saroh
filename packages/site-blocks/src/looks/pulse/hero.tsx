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
    clockWords,
    placesWords,
    useNextClass,
    useServices,
} from "../ironworks/data";
import { Arrow, photoOf, said } from "../ironworks/parts";
import { Bolt, Duo } from "./parts";

/**
 * Pulse's opening (board 2): the photo edge to edge in the look's two
 * colours under a wash from the left, the eyebrow, the headline set huge,
 * its line and two buttons low on the left; the next class to book as a
 * card top right (on a phone, a tag over the headline), from the day's own
 * read. Under it, the classes named in a still row (the board's ticker,
 * never a loop).
 */
export function PulseHero({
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
    /** The classes the page lists, for the row; absent, no row. */
    stripIds?: readonly string[];
    services?: PublicService[];
}) {
    const image = photoOf(content.image);
    const eyebrow = sectionFrameOf(content).eyebrow;
    const line = said(content.subheading);
    const next = useNextClass({ given: today, siteId, apiUrl, now });
    const nextHref = next && bookHref ? todayHref(bookHref, next) : null;
    const places =
        next && next.placesLeft !== null ? placesWords(next.placesLeft) : null;
    const Heading = level === 1 ? "h1" : "h2";
    return (
        <>
            <section className="pz pz-hero" aria-label="Welcome">
                <Duo
                    image={image}
                    sizes="100vw"
                    priority={priority}
                    className="pz-fill pz-kb"
                />
                <div className="pz-wash" aria-hidden="true" />
                {next ? (
                    <NextLink href={nextHref} className="pz-next pz-lift">
                        <Bolt />
                        <span>
                            <span className="lb">Next class</span>
                            <span className="pz-next-name">
                                {`${next.serviceName} · ${clockWords(next.time)}`}
                            </span>
                            <span className="pz-next-line">
                                {[places, nextHref ? "Book" : null]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </span>
                        </span>
                    </NextLink>
                ) : null}
                <div className="pz-hero-body">
                    {next ? (
                        <NextLink
                            href={nextHref}
                            className="pz-tag pz-next-phone"
                        >
                            <Bolt size={14} />
                            {`Next: ${next.serviceName} ${clockWords(next.time)}${
                                places ? ` · ${places}` : ""
                            }`}
                        </NextLink>
                    ) : null}
                    {eyebrow ? (
                        <p className="lb pz-pk pz-hero-eyebrow pz-in-up">
                            {eyebrow}
                        </p>
                    ) : null}
                    <Heading className="d pz-rise">
                        <EditableText field="heading">
                            {content.heading}
                        </EditableText>
                    </Heading>
                    {line ? (
                        <p className="pz-hero-line pz-in-up">
                            <EditableText field="subheading">
                                {line}
                            </EditableText>
                        </p>
                    ) : null}
                    {content.cta || content.secondaryCta ? (
                        <div className="pz-hero-go pz-in-up">
                            {content.cta ? (
                                <SiteLink
                                    href={content.cta.href}
                                    className="pz-btn pz-bp"
                                    data-site-primary=""
                                >
                                    {content.cta.label}
                                    <Arrow />
                                </SiteLink>
                            ) : null}
                            {content.secondaryCta ? (
                                <SiteLink
                                    href={content.secondaryCta.href}
                                    className="pz-btn pz-bo"
                                >
                                    {content.secondaryCta.label}
                                </SiteLink>
                            ) : null}
                        </div>
                    ) : null}
                </div>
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
 * The classes named in one still row, cut at the edge as the board's
 * ticker is at rest; said twice only to fill a wide screen, the second
 * time to no one.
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
    return (
        <div className="pz pz-strip" aria-hidden="true">
            {[0, 1, 2].map((turn) => (
                <div key={turn} className={cn(turn > 0 && "pz-strip-more")}>
                    {names.map((name) => (
                        <span key={name} className="d">
                            {name} <span>/</span>
                        </span>
                    ))}
                </div>
            ))}
        </div>
    );
}

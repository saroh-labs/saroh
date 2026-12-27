"use client";

import type { RenderedHero } from "@saroh/block-contract";
import { sectionFrameOf } from "@saroh/block-contract";
import type { ReactNode } from "react";

import type { PublicToday, PublicTodayItem } from "../../blocks/on-today";
import { todayHref } from "../../blocks/on-today";
import type { PublicService } from "../../blocks/service-words";
import { EditableText } from "../../editable-text";
import { SiteLink } from "../../site-link";
import { HeroLink, useClassesHrefs } from "../classes-link";
import type { LookWords } from "../kit";
import { cx, WORDS } from "../kit";
import { useKit } from "../kit-scope";
import { placesWords, useNextClass, useServices } from "./data";
import { Arrow, Clock, headlineLength, IwImg, photoOf, said } from "./parts";

/**
 * Ironworks' opening (board 1): the photo edge to edge in black and white
 * under the board's two washes, the eyebrow, the headline set huge, its
 * line and two buttons low on the left; the next class to book bottom
 * right (on a phone, a line under the buttons), from the day's own read.
 * Under it on a desk, the classes named in a row (the board's strip),
 * sliding on its own (`Strip`).
 */
/** What a look's opening is drawn from. */
export interface LookHeroProps {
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
}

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
}: LookHeroProps) {
    const image = photoOf(content.image);
    const next = useNextClass({ given: today, siteId, apiUrl, now });
    const nextHref = next && bookHref ? todayHref(bookHref, next) : null;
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
                <HeroBody
                    content={content}
                    level={level}
                    next={next}
                    nextHref={nextHref}
                />
                {next ? (
                    <NextLink href={nextHref} className="iw-next iw-fd">
                        <span className="lb">
                            {nextHref ? WORDS.nextClassBook : WORDS.nextClass}
                        </span>
                        <span className="d">{WORDS.clock(next.time)}</span>
                        <span className="iw-next-line">
                            {`${next.serviceName} · ${whoAndPlaces(next, WORDS)}`.replace(
                                / · $/,
                                "",
                            )}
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

/** "Coach Meera K. · 4 places left", with what the read gives. */
export function whoAndPlaces(next: PublicTodayItem, words: LookWords): string {
    return [
        next.staffName ? words.coach(next.staffName) : null,
        next.placesLeft !== null ? placesWords(next.placesLeft) : null,
    ]
        .filter(Boolean)
        .join(" · ");
}

/**
 * The opening's words, in the order every board sets them: the small
 * label, the headline, its line, the two buttons, and on a phone the next
 * class as a line under them.
 */
export function HeroBody({
    content,
    level,
    next,
    nextHref,
    nextTag,
}: {
    content: RenderedHero;
    level: 1 | 2;
    next: PublicTodayItem | null;
    nextHref: string | null;
    /** A look's own next class for a phone, in place of the line here. */
    nextTag?: ReactNode;
}) {
    const kit = useKit();
    const eyebrow = sectionFrameOf(content).eyebrow;
    const line = said(content.subheading);
    const Heading = level === 1 ? "h1" : "h2";
    return (
        <div className={cx(kit, "iw-hero-body")}>
            {eyebrow ? <span className="lb">{eyebrow}</span> : null}
            <Heading
                className={cx(kit, "d iw-w")}
                data-len={headlineLength(content.heading)}
            >
                <EditableText field="heading">{content.heading}</EditableText>
            </Heading>
            {line ? (
                <p className={cx(kit, "iw-hero-line iw-fd")}>
                    <EditableText field="subheading">{line}</EditableText>
                </p>
            ) : null}
            {content.cta || content.secondaryCta ? (
                <div className={cx(kit, "iw-hero-go iw-fd")}>
                    {content.cta ? (
                        <HeroLink
                            href={content.cta.href}
                            className={cx(kit, "iw-btn iw-bv iw-big")}
                            data-site-primary=""
                        >
                            {content.cta.label}
                            <Arrow />
                        </HeroLink>
                    ) : null}
                    {content.secondaryCta ? (
                        <HeroLink
                            href={content.secondaryCta.href}
                            className={cx(kit, "iw-btn iw-bo iw-big")}
                        >
                            {content.secondaryCta.label}
                        </HeroLink>
                    ) : null}
                </div>
            ) : null}
            {nextTag !== undefined ? (
                nextTag
            ) : next ? (
                <NextLink href={nextHref} className={cx(kit, "iw-next-phone")}>
                    <Clock />
                    {`Next: ${next.serviceName} · ${kit.words.clock(next.time)}${
                        next.placesLeft !== null
                            ? ` · ${placesWords(next.placesLeft)}`
                            : ""
                    }`}
                </NextLink>
            ) : null}
        </div>
    );
}

export function NextLink({
    href,
    className,
    children,
}: {
    href: string | null;
    className: string;
    children: ReactNode;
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
 * The classes in a row between the look's marks, sliding left on its own
 * (`../strip.ts`: the one loop, stopped under the pointer, by a focused
 * name and for less motion). A run is the names said over until it would
 * fill the screen; the second run is the copy that makes the row endless,
 * hidden from a screen reader and holding no link.
 */
export function Strip({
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
    const kit = useKit();
    const read = useServices({ ids, given: services, siteId, apiUrl });
    const { classes } = useClassesHrefs();
    if (read.status !== "ready" || read.data.length < 2) return null;
    const all = read.data.map((s) => s.name);
    const names = kit.stripRuns
        ? Array.from(
              { length: Math.max(12, all.length) },
              (_, i) => all[i % all.length],
          )
        : all.slice(0, 4);
    const run = (copy: boolean) => (
        <div
            className={cx(kit, "iw-strip-run")}
            aria-hidden={copy ? "true" : undefined}
        >
            {names.flatMap((name, i) => [
                copy || !classes ? (
                    <span key={`n${i}`} className="d">
                        {name}
                    </span>
                ) : (
                    <SiteLink key={`n${i}`} href={classes} className="d">
                        {name}
                    </SiteLink>
                ),
                ...(i < names.length - 1 || kit.stripRuns
                    ? [<i key={`m${i}`} aria-hidden="true" />]
                    : []),
            ])}
        </div>
    );
    return (
        <div className={cx(kit, "iw iw-strip")}>
            {run(false)}
            {run(true)}
        </div>
    );
}

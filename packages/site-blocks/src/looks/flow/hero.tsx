"use client";

import type { RenderedHero } from "@saroh/block-contract";
import { sectionFrameOf } from "@saroh/block-contract";

import type { PublicToday } from "../../blocks/on-today";
import { todayHref } from "../../blocks/on-today";
import type { PublicService } from "../../blocks/service-words";
import { EditableText } from "../../editable-text";
import { SiteLink } from "../../site-link";
import { clockWords, useNextClass, useServices } from "../ironworks/data";
import { Arrow, Clock, FlImg, photoOf, said } from "./parts";

/**
 * Flow's opening (board 1): the photo edge to edge under the board's wash,
 * the place in small capitals and the headline set huge low on the left,
 * its line, two round buttons and the next class to book low on the right
 * (under the headline on a phone). Under it, the classes named in a still
 * italic row on the accent.
 */
export function FlowHero({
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
    const nextWords = next
        ? `Next: ${next.serviceName}, ${clockWords(next.time)}${
              next.placesLeft !== null && next.placesLeft > 0
                  ? ` · ${next.placesLeft} ${next.placesLeft === 1 ? "place" : "places"}`
                  : ""
          }`
        : null;
    return (
        <>
            <section className="fl fl-hero" aria-label="Welcome">
                {image ? (
                    <FlImg
                        image={image}
                        place={priority ? "first-hero" : "below"}
                        sizes="100vw"
                        className="fl-cover fl-kb"
                    />
                ) : null}
                <div className="fl-wash" aria-hidden="true" />
                <div className="fl-hero-body">
                    <div className="fl-hero-left">
                        {eyebrow ? (
                            <span className="fl-hero-eb">{eyebrow}</span>
                        ) : null}
                        <Heading className="fr fl-rise">
                            <EditableText field="heading">
                                {content.heading}
                            </EditableText>
                        </Heading>
                    </div>
                    <div className="fl-hero-side">
                        {line ? (
                            <p>
                                <EditableText field="subheading">
                                    {line}
                                </EditableText>
                            </p>
                        ) : null}
                        {content.cta || content.secondaryCta ? (
                            <div className="fl-go">
                                {content.cta ? (
                                    <SiteLink
                                        href={content.cta.href}
                                        className="fl-btn"
                                        data-site-primary=""
                                    >
                                        {content.cta.label}
                                        <Arrow />
                                    </SiteLink>
                                ) : null}
                                {content.secondaryCta ? (
                                    <SiteLink
                                        href={content.secondaryCta.href}
                                        className="fl-btn2 fl-on-dark"
                                    >
                                        {content.secondaryCta.label}
                                    </SiteLink>
                                ) : null}
                            </div>
                        ) : null}
                        {nextWords ? (
                            nextHref ? (
                                <SiteLink href={nextHref} className="fl-next">
                                    <Clock />
                                    {nextWords}
                                </SiteLink>
                            ) : (
                                <p className="fl-next">
                                    <Clock />
                                    {nextWords}
                                </p>
                            )
                        ) : null}
                    </div>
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

/** The classes in a still italic row, a dot between (the board's strip). */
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
    const names = read.data.slice(0, 5).map((s) => s.name);
    return (
        <div className="fl fl-strip" aria-hidden="true">
            {names.flatMap((name, i) => [
                ...(i > 0 ? [<span key={`d${i}`}>·</span>] : []),
                <span key={name}>{name}</span>,
            ])}
        </div>
    );
}

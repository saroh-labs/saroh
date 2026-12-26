"use client";

import { todayHref } from "../../blocks/on-today";
import { cn } from "../../lib/utils";
import { clockParts, useNextClass } from "../ironworks/data";
import type { LookHeroProps } from "../ironworks/hero";
import { HeroBody, NextLink, Strip, whoAndPlaces } from "../ironworks/hero";
import { IwImg, photoOf } from "../ironworks/parts";
import { useKit } from "../kit-scope";

/**
 * Ring's opening (board 1): the photo cut on a slant beside a red wedge,
 * the headline set huge with its starred words in the red, its line and
 * two buttons; the next class to book in a pill bottom left (on a phone,
 * a line under the buttons), from the day's own read. Under it, the
 * classes named in a row between red dots (the board's strip), still.
 */
export function RingHero(props: LookHeroProps) {
    const kit = useKit();
    const image = photoOf(props.content.image);
    const next = useNextClass({ ...props, given: props.today });
    const nextHref =
        next && props.bookHref ? todayHref(props.bookHref, next) : null;
    const at = next ? clockParts(next.time) : null;
    // "7" for 7:00, as the board's disc; the minutes only when it has some.
    const hour = at?.t.replace(/:00$/, "");
    return (
        <>
            <section className="rg rg-hero" aria-label="Welcome">
                <span className="rg-wedge" aria-hidden="true" />
                <div className="rg-pbox rg-hero-pic">
                    {image ? (
                        <IwImg
                            image={image}
                            place={props.priority ? "first-hero" : "below"}
                            sizes="(max-width: 1023px) 100vw, 760px"
                        />
                    ) : null}
                </div>
                <HeroBody
                    content={props.content}
                    level={props.level}
                    next={next}
                    nextHref={nextHref}
                />
                {next && at ? (
                    <NextLink href={nextHref} className="rg-next rg-card rg-fd">
                        <span
                            className={cn(
                                "d rg-next-t",
                                hour === at.t && "rg-long",
                            )}
                            aria-hidden="true"
                        >
                            {hour}
                            <small>{at.ap}</small>
                        </span>
                        <span className="rg-next-words">
                            <span>
                                <span className="sr-only">{`${at.t} ${at.ap}. `}</span>
                                {`Next: ${next.serviceName}${nextHref ? " · Book" : ""}`}
                            </span>
                            <span className="mk">
                                {whoAndPlaces(next, kit.words)}
                            </span>
                        </span>
                    </NextLink>
                ) : null}
            </section>
            {props.stripIds ? (
                <Strip
                    ids={props.stripIds}
                    services={props.services}
                    siteId={props.siteId}
                    apiUrl={props.apiUrl}
                />
            ) : null}
        </>
    );
}

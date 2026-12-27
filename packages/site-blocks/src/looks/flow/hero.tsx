"use client";

import { todayHref } from "../../blocks/on-today";
import { clockWords, useNextClass } from "../ironworks/data";
import type { LookHeroProps } from "../ironworks/hero";
import { HeroBody, NextLink, Strip } from "../ironworks/hero";
import { Clock, FlImg, photoOf } from "./parts";

/**
 * Flow's opening (board 1): the photo edge to edge under the board's wash,
 * the place in small capitals and the headline set huge low on the left,
 * its line, two round buttons and the next class to book low on the right
 * (under the headline on a phone). Under it, the classes named in a still
 * italic row on the accent. The words and buttons are the shared body
 * (`HeroBody`); the sheet lays them out as the board does.
 */
export function FlowHero(props: LookHeroProps) {
    const image = photoOf(props.content.image);
    const next = useNextClass({ ...props, given: props.today });
    const nextHref =
        next && props.bookHref ? todayHref(props.bookHref, next) : null;
    const places = next?.placesLeft ?? 0;
    return (
        <>
            <section className="fl fl-hero" aria-label="Welcome">
                {image ? (
                    <FlImg
                        image={image}
                        place={props.priority ? "first-hero" : "below"}
                        sizes="100vw"
                        className="fl-cover fl-kb"
                    />
                ) : null}
                <div className="fl-wash" aria-hidden="true" />
                <HeroBody
                    content={props.content}
                    level={props.level}
                    next={null}
                    nextHref={null}
                />
                {next ? (
                    <NextLink href={nextHref} className="fl-next">
                        <Clock />
                        {`Next: ${next.serviceName}, ${clockWords(next.time)}${
                            places > 0
                                ? ` · ${places} ${places === 1 ? "place" : "places"}`
                                : ""
                        }`}
                    </NextLink>
                ) : null}
            </section>
            {props.stripIds ? <Strip {...props} ids={props.stripIds} /> : null}
        </>
    );
}

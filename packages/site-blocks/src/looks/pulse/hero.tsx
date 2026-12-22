"use client";

import { todayHref } from "../../blocks/on-today";
import { clockWords, placesWords, useNextClass } from "../ironworks/data";
import type { LookHeroProps } from "../ironworks/hero";
import { HeroBody, NextLink, Strip } from "../ironworks/hero";
import { photoOf } from "../ironworks/parts";
import { Bolt, Duo } from "./parts";

/**
 * Pulse's opening (board 2): the photo edge to edge in the look's two
 * colours under a wash from the left, the label, the headline set huge,
 * its line and two buttons low on the left; the next class to book as a
 * card top right (on a phone, a tag over the headline), from the day's own
 * read. Under it, the classes named in a still row (the board's ticker,
 * never a loop).
 */
export function PulseHero(props: LookHeroProps) {
    const next = useNextClass({ ...props, given: props.today });
    const nextHref =
        next && props.bookHref ? todayHref(props.bookHref, next) : null;
    return (
        <>
            <section className="pz pz-hero" aria-label="Welcome">
                <Duo
                    image={photoOf(props.content.image)}
                    sizes="100vw"
                    priority={props.priority}
                    className="pz-fill"
                />
                <div className="pz-wash" aria-hidden="true" />
                {next ? (
                    <NextLink href={nextHref} className="pz-next pz-card">
                        <Bolt />
                        <span>
                            <span className="lb">Next class</span>
                            <span className="pz-next-name">
                                {`${next.serviceName} · ${clockWords(next.time)}`}
                            </span>
                            <span className="pz-next-line">
                                {[
                                    next.placesLeft !== null
                                        ? placesWords(next.placesLeft)
                                        : null,
                                    nextHref ? "Book" : null,
                                ]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </span>
                        </span>
                    </NextLink>
                ) : null}
                <HeroBody
                    {...props}
                    next={next}
                    nextHref={nextHref}
                    // The board's phone tag: the bolt, and the class in short.
                    nextTag={
                        next ? (
                            <NextLink href={nextHref} className="pz-next-phone">
                                <Bolt size={14} />
                                {`Next: ${next.serviceName} ${clockWords(next.time)}${
                                    next.placesLeft !== null &&
                                    next.placesLeft > 0
                                        ? ` · ${next.placesLeft} ${next.placesLeft === 1 ? "place" : "places"}`
                                        : ""
                                }`}
                            </NextLink>
                        ) : null
                    }
                />
            </section>
            {props.stripIds ? <Strip {...props} ids={props.stripIds} /> : null}
        </>
    );
}

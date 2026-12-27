"use client";

import { EditableText } from "../../editable-text";
import { HeroLink } from "../classes-link";
import type { LookHeroProps } from "../ironworks/hero";
import {
    Arrow,
    headlineLength,
    IwImg,
    photoOf,
    said,
} from "../ironworks/parts";

/**
 * Club's opening (board 1): the photo edge to edge under the board's wash,
 * the headline set huge in the serif low on the page, then a hairline and
 * under it the line on the left and the two buttons on the right (stacked
 * on a phone). No next class and no strip: its board draws neither.
 */
export function ClubHero({ content, level, priority }: LookHeroProps) {
    const image = photoOf(content.image);
    const line = said(content.subheading);
    const Heading = level === 1 ? "h1" : "h2";
    const { cta, secondaryCta: second } = content;
    return (
        <section className="cl cl-hero" aria-label="Welcome">
            {image ? (
                <IwImg
                    image={image}
                    place={priority ? "first-hero" : "below"}
                    sizes="100vw"
                    className="cl-hero-img"
                />
            ) : null}
            <div className="cl-wash" aria-hidden="true" />
            <div className="cl-hero-body">
                <Heading
                    className="cl-hero-h"
                    data-len={headlineLength(content.heading)}
                >
                    <EditableText field="heading">
                        {content.heading}
                    </EditableText>
                </Heading>
                {line || cta || second ? (
                    <div className="cl-hero-row">
                        <p>
                            {line ? (
                                <EditableText field="subheading">
                                    {line}
                                </EditableText>
                            ) : null}
                        </p>
                        <div className="cl-hero-go">
                            {cta ? (
                                <HeroLink
                                    href={cta.href}
                                    className="cl-btn"
                                    data-site-primary=""
                                >
                                    {cta.label}
                                    <Arrow />
                                </HeroLink>
                            ) : null}
                            {second ? (
                                <HeroLink
                                    href={second.href}
                                    className="cl-btn cl-bo"
                                >
                                    {second.label}
                                </HeroLink>
                            ) : null}
                        </div>
                    </div>
                ) : null}
            </div>
        </section>
    );
}

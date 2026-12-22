"use client";

import type { RenderedHero } from "@saroh/block-contract";

import { EditableText } from "../../editable-text";
import { SiteLink } from "../../site-link";
import { photoOf, said } from "../ironworks/parts";
import { Arrow, ClImg } from "./parts";

/**
 * Club's opening (board 1): the photo edge to edge under the board's wash,
 * the headline set huge in the serif low on the page, then a hairline and
 * under it the line on the left and the two buttons on the right (stacked
 * on a phone).
 */
export function ClubHero({
    content,
    level,
    priority,
}: {
    content: RenderedHero;
    level: 1 | 2;
    priority: boolean;
}) {
    const image = photoOf(content.image);
    const line = said(content.subheading);
    const Heading = level === 1 ? "h1" : "h2";
    return (
        <section className="cl cl-hero" aria-label="Welcome">
            {image ? (
                <ClImg
                    image={image}
                    place={priority ? "first-hero" : "below"}
                    sizes="100vw"
                    className="cl-hero-img"
                />
            ) : null}
            <div className="cl-wash" aria-hidden="true" />
            <div className="cl-hero-body">
                <Heading className="cl-hero-h">
                    <EditableText field="heading">
                        {content.heading}
                    </EditableText>
                </Heading>
                {line || content.cta || content.secondaryCta ? (
                    <div className="cl-hero-row">
                        {line ? (
                            <p>
                                <EditableText field="subheading">
                                    {line}
                                </EditableText>
                            </p>
                        ) : (
                            <span />
                        )}
                        <div className="cl-hero-go">
                            {content.cta ? (
                                <SiteLink
                                    href={content.cta.href}
                                    className="cl-btn"
                                    data-site-primary=""
                                >
                                    {content.cta.label}
                                    <Arrow />
                                </SiteLink>
                            ) : null}
                            {content.secondaryCta ? (
                                <SiteLink
                                    href={content.secondaryCta.href}
                                    className="cl-btn2"
                                >
                                    {content.secondaryCta.label}
                                </SiteLink>
                            ) : null}
                        </div>
                    </div>
                ) : null}
            </div>
        </section>
    );
}

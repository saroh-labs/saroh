"use client";

import { useState } from "react";

import { SiteLink } from "../../site-link";
import { Arrow, IwImg, StarText, said } from "../ironworks/parts";
import type { LookCoachesProps } from "../ironworks/sections";
import { coachesOf } from "../ironworks/sections";
import { Round } from "../kit-scope";

/**
 * Club's coaches (board 7, "People who know your name"): the names set
 * large in the serif down the left, each with what they coach, and beside
 * them the photo, name and line of the one under the pointer or the
 * finger (on a phone the photo comes first). No thumbnails and no second
 * button, as the board draws it.
 */
export function ClubCoaches({ content, bookHref }: LookCoachesProps) {
    const all = coachesOf(content);
    const [at, setAt] = useState(0);
    if (all.length === 0) return null;
    const coach = all[Math.min(at, all.length - 1)];
    const title = said(content.title);
    const first = coach.name.trim().split(/\s+/)[0] ?? coach.name;
    return (
        <section className="cl cl-pad cl-coaches" aria-label="Coaches">
            <Round content={content} />
            {title ? (
                <h2 className="d cl-h2">
                    <StarText field="title" text={title} />
                </h2>
            ) : null}
            <div className="cl-cgrid">
                {/* Buttons, not list items: the look's dress sets `#coaches li`. */}
                <div className="cl-clist">
                    {all.map((c, i) => {
                        const show = () => setAt(i);
                        return (
                            <button
                                key={i}
                                type="button"
                                className="cl-cn"
                                aria-current={i === at}
                                onPointerEnter={show}
                                onFocus={show}
                                onClick={show}
                            >
                                <span className="d">{c.name}</span>
                                {c.role ? (
                                    <span className="lb">{c.role}</span>
                                ) : null}
                            </button>
                        );
                    })}
                </div>
                <figure className="cl-cfig">
                    <div className="cl-pic">
                        {coach.image ? (
                            <IwImg
                                image={coach.image}
                                sizes="(max-width: 1023px) 100vw, 40vw"
                                alt={coach.image.alt ?? `Coach ${coach.name}`}
                            />
                        ) : null}
                    </div>
                    <figcaption>
                        <p className="lb">
                            {[coach.name, coach.role]
                                .filter(Boolean)
                                .join(" · ")}
                        </p>
                        {coach.bio ? (
                            <p className="d cl-bio">{coach.bio}</p>
                        ) : null}
                        {bookHref ? (
                            <SiteLink
                                href={bookHref}
                                className="cl-ul cl-arrowlink"
                            >
                                {`Book with ${first}`}
                                <Arrow />
                            </SiteLink>
                        ) : null}
                    </figcaption>
                </figure>
            </div>
        </section>
    );
}

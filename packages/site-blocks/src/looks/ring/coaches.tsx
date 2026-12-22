"use client";

import { useState } from "react";

import { Lightbox } from "../../blocks/lightbox";
import { SiteLink } from "../../site-link";
import { IwImg, StarText, said } from "../ironworks/parts";
import type { LookCoachesProps } from "../ironworks/sections";
import { coachesOf } from "../ironworks/sections";
import { Round } from "../kit-scope";

/**
 * Ring's coaches (board 8, "In your corner"): a card a coach, staggered,
 * the photo with a red slab across its foot for the name and what they
 * coach. A card opens the coach's photo and line; Book goes to booking.
 */
export function RingCoaches({ content, bookHref }: LookCoachesProps) {
    const coaches = coachesOf(content);
    const [open, setOpen] = useState<number | null>(null);
    if (coaches.length === 0) return null;
    // The photos a coach's card opens, in the coaches' order.
    const shown = coaches.flatMap((c, i) =>
        c.image
            ? [
                  {
                      ...c.image,
                      alt: c.image.alt ?? `Coach ${c.name}`,
                      caption: [c.name, c.role, c.bio]
                          .filter(Boolean)
                          .join(" · "),
                      coach: i,
                  },
              ]
            : [],
    );
    const title = said(content.title);
    return (
        <section className="rg rg-pad rg-coaches" aria-label="Coaches">
            <div className="rg-in">
                <Round content={content} />
                {title ? (
                    <h2 className="d rg-h2">
                        <StarText field="title" text={title} />
                    </h2>
                ) : null}
                <ul className="rg-cgrid">
                    {coaches.map((c, i) => {
                        const at = shown.findIndex((p) => p.coach === i);
                        const card = (
                            <>
                                <span className="rg-pbox">
                                    {c.image ? (
                                        <IwImg
                                            image={c.image}
                                            sizes="(max-width: 1023px) 100vw, 33vw"
                                            alt={
                                                c.image.alt ?? `Coach ${c.name}`
                                            }
                                        />
                                    ) : null}
                                </span>
                                <span className="rg-slab">
                                    <span className="d">{c.name}</span>
                                    {c.role ? <span>{c.role}</span> : null}
                                </span>
                            </>
                        );
                        return (
                            <li key={i}>
                                {at >= 0 ? (
                                    <button
                                        type="button"
                                        className="rg-coach"
                                        onClick={() => setOpen(at)}
                                    >
                                        {card}
                                    </button>
                                ) : (
                                    <div className="rg-coach">{card}</div>
                                )}
                            </li>
                        );
                    })}
                </ul>
                {bookHref || shown.length > 0 ? (
                    <div className="rg-cgo">
                        {bookHref ? (
                            <SiteLink href={bookHref} className="rg-btn rg-bv">
                                Book with a coach
                            </SiteLink>
                        ) : null}
                        {shown.length > 0 ? (
                            <button
                                type="button"
                                className="rg-btn rg-bo"
                                onClick={() => setOpen(0)}
                            >
                                Meet the coaches
                            </button>
                        ) : null}
                    </div>
                ) : null}
            </div>
            <Lightbox
                photos={shown}
                index={open}
                look="live"
                onIndex={setOpen}
                onClose={() => setOpen(null)}
            />
        </section>
    );
}

"use client";

import { useState } from "react";

import { Lightbox } from "../../blocks/lightbox";
import { StarText, said } from "../ironworks/parts";
import type { LookCoachesProps } from "../ironworks/sections";
import { coachesOf } from "../ironworks/sections";
import { Round } from "../kit-scope";
import { Duo } from "./parts";

/** "Zumba. Turns a Monday morning into the best part of the week." */
function coachLine(role?: string, bio?: string): string | null {
    const r = said(role);
    const b = said(bio);
    if (r && b) return `${/[.!?]$/.test(r) ? r : `${r}.`} ${b}`;
    return r ?? b;
}

/**
 * Pulse's coaches (board 9, "The people who set the beat"): a tall photo
 * a coach in the look's two colours, the name under it with its last word
 * in the accent, then what they teach. A card opens the coach's portrait;
 * on a phone the cards run sideways.
 */
export function PulseCoaches({ content }: LookCoachesProps) {
    const coaches = coachesOf(content).map((c) => {
        const words = c.name.trim().split(/\s+/);
        return {
            ...c,
            line: coachLine(c.role, c.bio),
            first: words.length > 1 ? words.slice(0, -1).join(" ") : c.name,
            last: words.length > 1 ? words[words.length - 1] : null,
        };
    });
    const [open, setOpen] = useState<number | null>(null);
    if (coaches.length === 0) return null;
    const portraits = coaches.filter((c) => c.image !== null);
    const title = said(content.title);
    const intro = said(content.intro);
    return (
        <section className="pz pz-coaches" aria-label="Coaches">
            <div className="pz-in">
                <Round content={content} />
                <div className="pz-head">
                    {title ? (
                        <h2 className="d pz-h2">
                            <StarText field="title" text={title} />
                        </h2>
                    ) : null}
                    {intro ? <p className="mk">{intro}</p> : null}
                </div>
            </div>
            <ul className="pz-in pz-cgrid">
                {coaches.map((c, i) => {
                    const card = (
                        <>
                            <Duo
                                image={c.image}
                                alt={c.image?.alt ?? `Portrait of ${c.name}`}
                                sizes="(max-width: 1023px) 262px, 25vw"
                            />
                            <span className="d pz-cname">
                                {c.first}
                                {c.last ? <span> {c.last}</span> : null}
                            </span>
                            {c.line ? (
                                <span className="pz-cline">{c.line}</span>
                            ) : null}
                        </>
                    );
                    return (
                        <li key={i}>
                            {c.image ? (
                                <button
                                    type="button"
                                    className="pz-coach pz-card"
                                    onClick={() =>
                                        setOpen(portraits.indexOf(c))
                                    }
                                >
                                    {card}
                                </button>
                            ) : (
                                <div className="pz-coach">{card}</div>
                            )}
                        </li>
                    );
                })}
            </ul>
            {coaches.length > 1 ? (
                <p className="lb pz-swipe">{`Swipe for all ${coaches.length}`}</p>
            ) : null}
            <Lightbox
                photos={portraits.map((c) => ({
                    ...c.image,
                    src: c.image?.src ?? "",
                    alt: c.image?.alt ?? `Portrait of ${c.name}`,
                    caption: [c.name, c.line].filter(Boolean).join(" · "),
                }))}
                index={open}
                look="live"
                onIndex={setOpen}
                onClose={() => setOpen(null)}
            />
        </section>
    );
}

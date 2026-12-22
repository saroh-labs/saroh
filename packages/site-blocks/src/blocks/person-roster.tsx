"use client";

import type { LookId, RenderedPerson } from "@saroh/block-contract";
import { useState } from "react";

import { Emphasised } from "../lib/emphasis";
import { cn } from "../lib/utils";
import { CtaButton } from "./cta";
import { LAYOUT_SECTION, layoutH2 } from "./layout-kit";
import { FRONT_RING, FrontCta, said } from "./look-front";
import { Face } from "./person-face";
import { personMembers } from "./person-statement";

/**
 * People's `roster` layout (DEC-317, the Ironworks and Club boards' "The
 * coaches"): everyone's name set large in a ruled list, what they do beside
 * it, and one big photo with the chosen person's words. Pointing at a name,
 * focusing it or choosing it shows theirs; the first is shown to start.
 * Each name is a toggle button inside its heading, so the list reads as
 * the team's names and a keyboard reaches every one. On a phone the photo
 * leads and the names follow.
 */
export function PersonRoster({
    content,
    siteLook,
}: {
    content: RenderedPerson;
    siteLook?: LookId;
}) {
    const members = personMembers(content);
    const [at, setAt] = useState(0);
    const title = said(content.title);
    const Title = content.asTitle ? "h1" : "h2";
    // PersonSection draws nothing without a name, so there is one.
    const shown = members[Math.min(at, members.length - 1)];
    const name = said(shown.name) ?? "";
    const role = said(shown.role);
    const bio = said(shown.bio);

    return (
        <section
            data-person-roster=""
            className={cn("text-site-fg", LAYOUT_SECTION)}
        >
            {title ? (
                <Title data-site-title="" className={layoutH2(siteLook)}>
                    <Emphasised text={title} />
                </Title>
            ) : null}
            <div
                className={cn(
                    "grid gap-10 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-16",
                    title && "mt-8 md:mt-14",
                )}
            >
                <ul className="border-site-fg/30 border-t max-md:order-2">
                    {members.map((m, i) => {
                        const on = i === at;
                        const mRole = said(m.role);
                        return (
                            <li
                                key={i}
                                className="border-site-fg/30 flex flex-wrap items-baseline justify-between gap-x-4 border-b py-3 md:py-4"
                            >
                                <h3 className="min-w-0">
                                    <button
                                        type="button"
                                        aria-pressed={on}
                                        onClick={() => setAt(i)}
                                        onMouseEnter={() => setAt(i)}
                                        onFocus={() => setAt(i)}
                                        className={cn(
                                            "font-site-heading cursor-pointer text-left text-[calc(2rem*var(--site-heading-scale))] leading-[1] [overflow-wrap:anywhere] md:text-[calc(2.75rem*var(--site-heading-scale))]",
                                            "transition-colors duration-[var(--site-motion-base,140ms)]",
                                            on
                                                ? "text-site-fg"
                                                : "text-site-muted hover:text-site-fg",
                                            FRONT_RING,
                                        )}
                                    >
                                        {said(m.name)}
                                    </button>
                                </h3>
                                {mRole ? (
                                    <span className="text-site-muted text-[12px] font-bold uppercase tracking-[0.14em]">
                                        {mRole}
                                    </span>
                                ) : null}
                            </li>
                        );
                    })}
                </ul>
                <div aria-live="polite" className="min-w-0 max-md:order-1">
                    <Face
                        name={name}
                        image={shown.image}
                        sizes="(min-width: 768px) 40vw, 100vw"
                        shape="aspect-[4/5]"
                        type="text-[calc(7rem*var(--site-heading-scale))]"
                    />
                    <p className="text-site-muted mt-5 text-[12px] font-bold uppercase tracking-[0.14em]">
                        {[name, role].filter(Boolean).join(" · ")}
                    </p>
                    {bio ? (
                        <p className="text-site-body mt-2 max-w-[48ch] whitespace-pre-line text-[17px] leading-relaxed [overflow-wrap:anywhere]">
                            {bio}
                        </p>
                    ) : null}
                    {content.cta ? (
                        <div className="mt-6 max-sm:[&>*]:w-full">
                            {siteLook ? (
                                <FrontCta
                                    content={content.cta}
                                    look={siteLook}
                                />
                            ) : (
                                <CtaButton content={content.cta} />
                            )}
                        </div>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

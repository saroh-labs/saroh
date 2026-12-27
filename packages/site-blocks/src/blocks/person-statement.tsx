import type { RenderedPerson } from "@saroh/block-contract";

import { withElement } from "../element-theme";
import { Emphasised } from "../lib/emphasis";
import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import { initialsOf, said } from "./look-front";

/**
 * The block's own person first, then `people`: those with a name, as the
 * merchant wrote them. Every person layout lists the team from here.
 */
export function personMembers(content: RenderedPerson) {
    return [
        {
            image: content.image,
            name: content.name,
            role: content.role,
            bio: content.bio,
        },
        ...(content.people ?? []),
    ].filter((m) => said(m.name) !== null);
}

/**
 * People's `statement` layout (U4, board FTT-People D, the distilled take):
 * one sentence about the team set large on the left (`intro`, else the
 * section's title), and beside it everyone in a row each: a round photo,
 * or their initials in the circle, the name with what they do, and a line.
 * The block's own person first, then `people`. On a phone the sentence
 * leads and the rows follow.
 *
 * With both a title and an intro, the intro is the heading and the title
 * is left out, as the board sets it (it still names the section in the
 * editor). The rows' names are `h3`s under the section's `h2`.
 */
export function PersonStatement({
    content,
    look,
}: {
    content: RenderedPerson;
    look: boolean;
}) {
    const members = personMembers(content);
    const title = said(content.title);
    const intro = said(content.intro);
    const Title = content.asTitle ? "h1" : "h2";
    const statement =
        "font-site-heading text-site-fg text-balance text-[calc(clamp(1.75rem,2.6vw_+_1rem,3.25rem)*var(--site-heading-scale))] font-semibold leading-[1.12] tracking-[-0.015em] [overflow-wrap:anywhere]";
    return (
        <section
            data-person-layout="statement"
            className="text-site-fg mx-auto w-full max-w-screen-xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]"
        >
            <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-20">
                <div className="min-w-0">
                    {title || intro ? (
                        <Title className={statement}>
                            <Emphasised text={intro ?? title ?? ""} />
                        </Title>
                    ) : null}
                </div>
                <ul className="border-site-border border-b">
                    {members.map((m, i) => {
                        const src = said(m.image?.src);
                        const name = said(m.name) ?? "";
                        const role = said(m.role);
                        const bio = said(m.bio);
                        return (
                            <li
                                key={i}
                                className="border-site-border grid grid-cols-[56px_minmax(0,1fr)] items-center gap-4 border-t py-5 sm:grid-cols-[72px_minmax(0,1fr)] sm:gap-6 sm:py-6"
                            >
                                {src ? (
                                    <img
                                        src={src}
                                        alt={m.image?.alt ?? ""}
                                        {...withElement(
                                            "image",
                                            m.image,
                                            siteImage("below", {
                                                src,
                                                width: m.image?.width,
                                                placeholder:
                                                    m.image?.placeholder,
                                                widths: m.image?.widths,
                                                sizes: "72px",
                                            }),
                                        )}
                                        className="bg-site-surface aspect-square w-full rounded-full object-cover"
                                    />
                                ) : (
                                    <span
                                        aria-hidden="true"
                                        data-statement-initials=""
                                        className={cn(
                                            "bg-site-accent text-site-accent-fg font-site-heading grid aspect-square w-full select-none place-items-center rounded-full text-[20px] font-medium sm:text-[26px]",
                                            look && "border-site-border border",
                                        )}
                                    >
                                        {initialsOf(name)}
                                    </span>
                                )}
                                <div className="min-w-0">
                                    <h3 className="font-site-body text-[17px] font-semibold leading-snug [overflow-wrap:anywhere] sm:text-[19px]">
                                        {name}
                                        {role ? (
                                            <span className="text-site-muted font-site-body block font-normal sm:ml-2 sm:inline">
                                                {role}
                                            </span>
                                        ) : null}
                                    </h3>
                                    {bio ? (
                                        <p className="text-site-muted mt-1 whitespace-pre-line text-[15px] leading-relaxed [overflow-wrap:anywhere] sm:text-[17px]">
                                            {bio}
                                        </p>
                                    ) : null}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
}

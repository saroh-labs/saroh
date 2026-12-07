import type { LookId } from "@saroh/block-contract";

import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import { SiteLink } from "../site-link";
import { LAYOUT_SECTION, layoutButton, layoutH2 } from "./layout-kit";

/** One post as the layout draws it; the section works the words out. */
export interface LeadTwoPost {
    key: string;
    href: string;
    title: string;
    /** "2 Apr 2026", or "Not published" behind a preview token. */
    date: string;
    dateTime: string | null;
    excerpt: string | null;
    image: string | null;
    /** "4 min read", from the body; null with none to count. */
    minutes: string | null;
}

const FOCUS =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

function Meta({ post }: { post: LeadTwoPost }) {
    return (
        <span className="text-site-muted text-[14px]">
            {post.dateTime ? (
                <time dateTime={post.dateTime}>{post.date}</time>
            ) : (
                post.date
            )}
            {post.minutes ? `, ${post.minutes}` : null}
        </span>
    );
}

/**
 * The Journal's `leadTwo` layout (5 Dec board FTB-Journal D): the newest
 * post large with its photo, date and line; the next two beside it as
 * rows with a square photo. All posts sits by the heading on a desk and
 * as a button under the posts on a phone. A post with no photo is drawn
 * by its words, with no empty frame.
 */
export function JournalLeadTwo({
    look,
    title,
    posts,
    indexHref,
    indexLabel = "All posts",
}: {
    look?: LookId;
    title: string;
    posts: LeadTwoPost[];
    indexHref: string;
    /** The link to every post's words; the section's own, or "All posts". */
    indexLabel?: string;
}) {
    if (posts.length === 0) return null;
    const [lead, ...rest] = posts;
    return (
        <section
            data-journal-lead-two=""
            className={cn(LAYOUT_SECTION, "text-site-fg grid gap-10")}
        >
            <div className="flex items-end justify-between gap-6">
                <h2 data-site-title="" className={layoutH2(look)}>
                    {title}
                </h2>
                <SiteLink
                    href={indexHref}
                    className={cn(
                        "text-site-fg hidden min-h-11 shrink-0 items-center font-semibold underline underline-offset-4 min-[700px]:inline-flex",
                        FOCUS,
                    )}
                >
                    {indexLabel}
                </SiteLink>
            </div>
            <div className="grid gap-10 min-[1000px]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] min-[1000px]:items-start min-[1000px]:gap-14">
                <SiteLink
                    href={lead.href}
                    className={cn(
                        "group grid content-start gap-4 rounded-[var(--site-radius)]",
                        FOCUS,
                    )}
                >
                    {lead.image ? (
                        <img
                            src={lead.image}
                            alt=""
                            {...siteImage("below", {
                                src: lead.image,
                                sizes: "(min-width: 1000px) 58vw, 100vw",
                            })}
                            className="rounded-site-photo aspect-[4/3] w-full object-cover min-[1000px]:aspect-[16/11]"
                        />
                    ) : null}
                    <Meta post={lead} />
                    <span className="font-site-heading text-[calc(1.875rem*var(--site-heading-scale))] leading-tight [overflow-wrap:anywhere] group-hover:underline min-[1000px]:text-[calc(2.5rem*var(--site-heading-scale))]">
                        {lead.title}
                    </span>
                    {lead.excerpt ? (
                        <span className="text-site-body text-[18px] leading-relaxed">
                            {lead.excerpt}
                        </span>
                    ) : null}
                </SiteLink>
                {rest.length > 0 ? (
                    <ul className="grid">
                        {rest.map((post, i) => (
                            <li
                                key={post.key}
                                className={cn(
                                    "border-site-border",
                                    i > 0 && "border-t pt-5",
                                    i < rest.length - 1 && "pb-5",
                                )}
                            >
                                <SiteLink
                                    href={post.href}
                                    className={cn(
                                        "group grid items-start gap-5 rounded-[var(--site-radius)]",
                                        post.image &&
                                            "grid-cols-[96px_minmax(0,1fr)] min-[480px]:grid-cols-[160px_minmax(0,1fr)]",
                                        FOCUS,
                                    )}
                                >
                                    {post.image ? (
                                        <img
                                            src={post.image}
                                            alt=""
                                            {...siteImage("below", {
                                                src: post.image,
                                                sizes: "160px",
                                            })}
                                            className="rounded-site-photo aspect-square w-full object-cover"
                                        />
                                    ) : null}
                                    <span className="grid content-start gap-2">
                                        <Meta post={post} />
                                        <span className="font-site-heading text-[calc(1.375rem*var(--site-heading-scale))] leading-snug [overflow-wrap:anywhere] group-hover:underline">
                                            {post.title}
                                        </span>
                                    </span>
                                </SiteLink>
                            </li>
                        ))}
                    </ul>
                ) : null}
            </div>
            <SiteLink
                href={indexHref}
                className={layoutButton(
                    look,
                    "outline",
                    "justify-self-start min-[700px]:hidden",
                )}
            >
                {indexLabel}
            </SiteLink>
        </section>
    );
}

import type { RenderedProjects } from "@saroh/block-contract";
import { isSafeHref } from "@saroh/block-contract";

import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import { SiteLink } from "../site-link";
import { said } from "./look-front";

/**
 * Projects' `caseRows` layout (U4, board FTT-Projects E, recommended): each
 * project a wide card, the brief beside a large picture. The year over the
 * title, the line about it, then what was done (`role`), who it was for
 * (`client`) and how big it was (`size`) as labelled rows, and the link.
 * The photo on the right on a desk and first on a phone; a project with no
 * photo takes the card's width, with no gap where one would be.
 */
type Project = RenderedProjects["items"][number];

/** The section's own words for the rows' labels; absent, the defaults. */
type CaseLabels = Pick<
    RenderedProjects,
    "roleLabel" | "clientLabel" | "sizeLabel"
>;

export function ProjectCaseRows({
    items,
    linkWords,
    labels,
}: {
    items: readonly Project[];
    linkWords: string;
    labels?: CaseLabels;
}) {
    return (
        <ul data-projects-layout="caseRows" className="grid gap-6">
            {items.map((item, i) => (
                <li key={i} className="min-w-0">
                    <CaseRow
                        item={item}
                        linkWords={linkWords}
                        labels={labels}
                    />
                </li>
            ))}
        </ul>
    );
}

function CaseRow({
    item,
    linkWords,
    labels,
}: {
    item: Project;
    linkWords: string;
    labels?: CaseLabels;
}) {
    const src = said(item.image?.src);
    const title = said(item.title) ?? "";
    const client = said(item.client);
    const size = said(item.size);
    // Who it was for and how big, on one row when both are set (FTT-Projects E).
    const facts = [
        [said(labels?.roleLabel) ?? "What we did", said(item.role)],
        [
            said(labels?.clientLabel) ?? "For",
            client && size ? `${client}, ${size}` : client,
        ],
        [said(labels?.sizeLabel) ?? "Size", client ? null : size],
    ].filter((f): f is [string, string] => f[1] !== null);
    const link = said(item.link);
    const href = link && isSafeHref(link) ? link : null;
    return (
        <article
            className={cn(
                "border-site-border bg-site-surface text-site-fg grid overflow-hidden rounded-[calc(var(--site-radius)*1.4)] border",
                src && "md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]",
            )}
        >
            {src ? (
                // The photo covers its column, so every card is as tall as
                // its words (or 360px), whatever the photo's own shape.
                <div className="bg-site-bg relative aspect-[16/10] md:order-last md:aspect-auto md:min-h-[360px]">
                    <img
                        src={src}
                        alt={item.image?.alt ?? ""}
                        {...siteImage("below", {
                            src,
                            width: item.image?.width,
                            placeholder: item.image?.placeholder,
                            widths: item.image?.widths,
                            sizes: "(min-width: 768px) 58vw, 100vw",
                        })}
                        className="absolute inset-0 h-full w-full object-cover"
                    />
                </div>
            ) : null}
            <div className="flex min-w-0 flex-col p-5 sm:p-8 lg:p-12">
                {said(item.year) ? (
                    <p className="text-site-muted text-[14px]">
                        {said(item.year)}
                    </p>
                ) : null}
                <h3 className="font-site-heading mt-1 text-balance text-[calc(clamp(1.5rem,1.4vw_+_1rem,2.125rem)*var(--site-heading-scale))] font-semibold leading-[1.12] tracking-[-0.015em] [overflow-wrap:anywhere]">
                    {title}
                </h3>
                {said(item.summary) ? (
                    <p className="text-site-body mt-3 whitespace-pre-line text-[15.5px] leading-relaxed [overflow-wrap:anywhere]">
                        {said(item.summary)}
                    </p>
                ) : null}
                {said(item.meta) ? (
                    <p className="font-site-mono text-site-muted mt-2 text-[12.5px] [overflow-wrap:anywhere]">
                        {said(item.meta)}
                    </p>
                ) : null}
                {facts.length > 0 ? (
                    <dl className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 text-[15px] md:mt-auto md:pt-8">
                        {facts.map(([label, value]) => (
                            <div key={label} className="contents">
                                <dt className="font-semibold">{label}</dt>
                                <dd className="text-site-muted [overflow-wrap:anywhere]">
                                    {value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                ) : null}
                {href ? (
                    <SiteLink
                        href={href}
                        rel={
                            /^https?:\/\//i.test(href) ? "noopener" : undefined
                        }
                        className="text-site-accent-text focus-visible:ring-site-accent mt-5 inline-flex min-h-11 items-center gap-1 self-start rounded-[var(--site-radius)] text-[15px] font-semibold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2"
                    >
                        {linkWords}
                        <span className="sr-only">: {title}</span>
                        <span aria-hidden="true">→</span>
                    </SiteLink>
                ) : null}
            </div>
        </article>
    );
}

import type { RenderedProjects } from "@saroh/block-contract";
import { isSafeHref } from "@saroh/block-contract";

import { cn } from "../lib/utils";
import { SiteLink } from "../site-link";

/**
 * The Projects block's `rows` layout (board FTT-Projects D, DEC-295): work
 * listed like a CV, hairline rows, no photos and no boxes. Three columns
 * from the tablet width up — the year in the heading face, then the work
 * (its title in the body face, the line about it, a meta line), then the
 * role — and on a phone the year above the work. A link follows the
 * title: a web address's host, or the block's words. Drawn from `--site-*`
 * only (gate G2).
 */

type Project = RenderedProjects["items"][number];

function said(value: string | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}

const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

/** What a link shows: a web address's host, else the block's own words. */
export function linkText(href: string, fallback: string): string {
    if (!/^https?:\/\//i.test(href)) return fallback;
    try {
        return new URL(href).host.replace(/^www\./, "");
    } catch {
        return fallback;
    }
}

export function ProjectRows({
    items,
    linkWords,
}: {
    items: Project[];
    /** The words on a link that is not a web address. */
    linkWords: string;
}) {
    return (
        <ol className="border-site-border border-b">
            {items.map((item, i) => {
                const title = said(item.title) ?? "";
                const year = said(item.year);
                const role = said(item.role);
                const summary = said(item.summary);
                const meta = said(item.meta);
                const href = said(item.link);
                const link = href && isSafeHref(href) ? href : null;
                return (
                    <li
                        key={i}
                        className="border-site-border text-site-fg grid gap-x-8 gap-y-1 border-t py-5 md:grid-cols-[140px_minmax(0,1fr)_260px] md:py-7"
                    >
                        <span className="font-site-heading text-[calc(1.125rem*var(--site-heading-scale))] tabular-nums leading-snug md:text-[calc(1.375rem*var(--site-heading-scale))]">
                            {year}
                        </span>
                        <div className="grid min-w-0 content-start gap-1.5">
                            <h3 className="font-site-body text-[18px] font-semibold leading-snug [overflow-wrap:anywhere] md:text-[20px]">
                                {title}
                                {link ? (
                                    <SiteLink
                                        href={link}
                                        rel={
                                            /^https?:\/\//i.test(link)
                                                ? "noopener"
                                                : undefined
                                        }
                                        className={cn(
                                            "text-site-muted ml-3 rounded-[var(--site-radius)] text-[15px] font-normal underline underline-offset-4",
                                            focusRing,
                                        )}
                                    >
                                        {linkText(link, linkWords)}
                                        <span className="sr-only">
                                            : {title}
                                        </span>
                                    </SiteLink>
                                ) : null}
                            </h3>
                            {summary ? (
                                <p className="text-site-muted whitespace-pre-line text-[15px] leading-relaxed [overflow-wrap:anywhere] [text-wrap:pretty] md:text-[17px]">
                                    {summary}
                                </p>
                            ) : null}
                            {meta ? (
                                <p className="text-site-muted text-[15px] [overflow-wrap:anywhere]">
                                    {meta}
                                </p>
                            ) : null}
                        </div>
                        {role ? (
                            <span className="text-site-muted text-[15px] md:pt-0.5 md:text-[17px]">
                                {role}
                            </span>
                        ) : null}
                    </li>
                );
            })}
        </ol>
    );
}

/**
 * "5 projects across 8 years": how many, and the span of the four-digit
 * years in their `year` fields when there are two years or more between
 * them. Counted from the projects shown, never typed.
 */
export function projectsCount(items: readonly Project[]): string | null {
    const n = items.length;
    if (n === 0) return null;
    const what = n === 1 ? "One project" : `${n} projects`;
    const years = items.flatMap((item) =>
        Array.from((item.year ?? "").matchAll(/\b(1[89]\d\d|2\d\d\d)\b/g)).map(
            (m) => Number(m[1]),
        ),
    );
    if (years.length === 0) return what;
    const span = Math.max(...years) - Math.min(...years) + 1;
    return span >= 2 ? `${what} across ${span} years` : what;
}

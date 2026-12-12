import type { RenderedProjects } from "@saroh/block-contract";
import { isSafeHref, resolveVariant } from "@saroh/block-contract";

import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import type { LookProps } from "../look-context";
import { SiteLink } from "../site-link";
import { LAYOUT_SECTION, layoutH2 } from "./layout-kit";
import { PhotoBrief } from "./no-photo";
import { ProjectCaseRows } from "./projects-case-rows";
import { RhythmGallery } from "./projects-rhythm";
import { ProjectRows, projectsCount } from "./projects-rows";

/**
 * `projects` v1 — the merchant's own work (K11, DEC-070): a photo, a title, a
 * line about it and a link to more.
 *
 * A static block (KTD-13): everything it draws was typed by the merchant, so
 * it reads nothing live and has no loading or failed state.
 *
 * DEC-295 (10 Dec 2026) moved the four older layouts to their boards
 * (FTT-Projects A–D), every heading at the section size:
 *
 * - `cards`: three across, no box: the photo, what it was for (`meta`),
 *   the title (the link, when there is one) and the line about it;
 * - `list`: one project a row between hairlines, the photo on the left,
 *   the words and "Read about it" beside it;
 * - `rhythm` (`projects-rhythm.tsx`) and `rows` (`projects-rows.tsx`).
 *
 * A project with no photo but a brief (KTD-5) shows the brief where the
 * photo goes (`PhotoBrief`) in the owner's preview; a visitor never sees
 * a brief, and a project with no photo draws without a gap. An
 * optional count beside the title ("5 projects across 8 years") is counted
 * from the projects shown.
 *
 * A link carries the project's title for a screen reader, so three of them
 * on a page aren't three identical links. A link to another site opens in
 * the same tab, with `rel="noopener"`. The link is re-checked here, rather
 * than trusting that the snapshot was written by today's contract.
 *
 * Everything is drawn from the `--site-*` layer (gate G2) and set in the
 * site's faces (G7): merchant sites never inherit Saroh's brand.
 */

/** The words on a project's link. */
export const PROJECTS_LINK = "View project";

/** The list's and case rows' link words (boards B, E); editable too. */
export const CASE_ROWS_LINK = "Read about it";

const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

const linkClasses = cn(
    "text-site-fg mt-2 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[var(--site-radius)] text-[15px] font-semibold underline decoration-1 underline-offset-[5px] transition-opacity active:opacity-70",
    focusRing,
);

type Project = RenderedProjects["items"][number];

/** Text a merchant actually wrote, or null for blank. */
function said(value: string | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}

/** A link that is safe to draw, or null. */
function safeLink(value: string | undefined): string | null {
    const href = said(value);
    return href && isSafeHref(href) ? href : null;
}

function external(href: string): "noopener" | undefined {
    return /^https?:\/\//i.test(href) ? "noopener" : undefined;
}

export default function ProjectsSection({
    content,
    look: siteLook,
    isOwnerPreview = false,
}: LookProps & {
    content: RenderedProjects;
}) {
    // Briefs are the owner's notes: drawn in their preview only (KTD-5).
    const shown = Array.isArray(content.items)
        ? isOwnerPreview
            ? content.items
            : content.items.map(({ imageBrief: _brief, ...item }) => item)
        : [];
    const items = shown.filter((item) => said(item.title) !== null);
    if (items.length === 0) return null;
    const look = resolveVariant("projects", content);
    const list = look === "list";
    const linkWords =
        said(content.linkLabel) ??
        (look === "rows" ? PROJECTS_LINK : CASE_ROWS_LINK);
    const title = said(content.title);
    // Words over the photo (DEC-090): the cards look only; a row keeps its
    // words beside the photo, where there is room for them.
    const over = !list && content.captionPlacement === "over";
    // A count beside the title (template polish), from the projects shown.
    const count = content.showCount ? projectsCount(items) : null;
    const gap =
        look === "caseRows"
            ? "mb-3.5"
            : list || look === "rows"
              ? "mb-6 md:mb-10"
              : "mb-7 md:mb-12";
    const heading = title ? (
        <h2
            data-site-title=""
            className={cn(!count && gap, layoutH2(siteLook))}
        >
            {title}
        </h2>
    ) : null;
    const header = count ? (
        <div
            className={cn(
                "flex flex-wrap items-end justify-between gap-x-6 gap-y-1.5",
                gap,
            )}
        >
            {heading}
            <span
                data-project-count=""
                className="text-site-muted text-[15px] md:text-[17px]"
            >
                {count}
            </span>
        </div>
    ) : (
        heading
    );

    if (look === "rhythm" || look === "rows") {
        return (
            <section className={LAYOUT_SECTION}>
                {header}
                {look === "rhythm" ? (
                    <RhythmGallery items={items} over={over} />
                ) : (
                    <ProjectRows items={items} linkWords={linkWords} />
                )}
            </section>
        );
    }
    if (look === "caseRows") {
        const intro = said(content.intro);
        return (
            <section className={LAYOUT_SECTION}>
                {header}
                {intro ? (
                    <p className="text-site-body -mt-1.5 mb-6 max-w-[60ch] text-[17px] leading-relaxed">
                        {intro}
                    </p>
                ) : null}
                <ProjectCaseRows
                    items={items}
                    linkWords={linkWords}
                    labels={content}
                />
            </section>
        );
    }

    return (
        <section className={LAYOUT_SECTION}>
            {header}
            <ul
                className={
                    list
                        ? "border-site-border border-b"
                        : "grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"
                }
            >
                {items.map((item, i) => (
                    <li key={i} className="min-w-0">
                        {list ? (
                            <ProjectRow item={item} linkWords={linkWords} />
                        ) : (
                            <ProjectCard
                                item={item}
                                over={over}
                                linkWords={linkWords}
                            />
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** A project's photo, or its brief where the photo will go; else nothing. */
export function ProjectPhoto({
    item,
    sizes,
    className,
}: {
    item: Project;
    sizes: string;
    /** The frame's shape, shared by the photo and the brief. */
    className: string;
}) {
    const src = said(item.image?.src);
    if (src) {
        return (
            // A merchant's own photo, a plain <img> as every block's:
            // next/image would need each origin allowlisted.
            <img
                src={src}
                alt={item.image?.alt ?? ""}
                {...siteImage("below", {
                    src,
                    width: item.image?.width,
                    placeholder: item.image?.placeholder,
                    widths: item.image?.widths,
                    sizes,
                })}
                className={cn(
                    "bg-site-surface w-full rounded-[var(--site-radius-photo,var(--site-radius))] object-cover",
                    className,
                )}
            />
        );
    }
    const brief = said(item.imageBrief);
    return brief ? (
        <PhotoBrief
            brief={brief}
            className={cn(
                "rounded-[var(--site-radius-photo,var(--site-radius))]",
                className,
            )}
        />
    ) : null;
}

/** Whether a project has something in its photo's place. */
function hasPhoto(item: Project): boolean {
    return Boolean(said(item.image?.src) ?? said(item.imageBrief));
}

/**
 * A card (board FTT-Projects A): the photo, then what it was for, the
 * title and the line about it; no box. With a link, "Read about it".
 */
function ProjectCard({
    item,
    over,
    linkWords,
}: {
    item: Project;
    over: boolean;
    linkWords: string;
}) {
    const src = said(item.image?.src);
    if (over && src)
        return <ProjectPlate item={item} src={src} linkWords={linkWords} />;
    const meta = said(item.meta);
    const photo = hasPhoto(item);
    return (
        <article className="text-site-fg grid min-w-0 content-start">
            <ProjectPhoto
                item={item}
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                className="aspect-[6/5]"
            />
            {src ? <PhotoCaption text={item.caption} /> : null}
            {meta ? (
                <p
                    className={cn(
                        "text-site-muted text-[15px] leading-snug [overflow-wrap:anywhere]",
                        photo && "mt-4",
                    )}
                >
                    {meta}
                </p>
            ) : null}
            <ProjectTitle
                item={item}
                className={cn(
                    "text-[calc(1.375rem*var(--site-heading-scale))] leading-[1.2] md:text-[calc(1.5rem*var(--site-heading-scale))]",
                    meta ? "mt-1" : photo ? "mt-4" : null,
                )}
            />
            <Summary item={item} className="mt-2" />
            <MoreLink item={item} linkWords={linkWords} />
        </article>
    );
}

/**
 * A row (board FTT-Projects B): the photo on the left, what it was for,
 * the title, the line about it and "Read about it", between hairlines. On
 * a phone the photo sits above the words.
 */
function ProjectRow({ item, linkWords }: { item: Project; linkWords: string }) {
    const meta = said(item.meta);
    const photo = hasPhoto(item);
    return (
        <article
            className={cn(
                "border-site-border text-site-fg grid items-center gap-5 border-t py-6 md:py-8",
                photo &&
                    "sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-8 md:grid-cols-[280px_minmax(0,1fr)] md:gap-10",
            )}
        >
            <ProjectPhoto
                item={item}
                sizes="(min-width: 768px) 280px, (min-width: 640px) 200px, 100vw"
                className="aspect-[7/5]"
            />
            <div className="min-w-0">
                {said(item.image?.src) ? (
                    <PhotoCaption text={item.caption} />
                ) : null}
                {meta ? (
                    <p className="text-site-muted text-[15px] leading-snug [overflow-wrap:anywhere]">
                        {meta}
                    </p>
                ) : null}
                <h3
                    className={cn(
                        "font-site-heading text-[calc(1.5rem*var(--site-heading-scale))] font-semibold leading-[1.2] tracking-[-0.01em] [overflow-wrap:anywhere] md:text-[calc(1.75rem*var(--site-heading-scale))]",
                        meta && "mt-1",
                    )}
                >
                    {said(item.title)}
                </h3>
                <Summary item={item} className="mt-2 max-w-[60ch]" />
                <MoreLink item={item} linkWords={linkWords} />
            </div>
        </article>
    );
}

/** "Read about it →": the project's own page, named for a screen reader. */
function MoreLink({ item, linkWords }: { item: Project; linkWords: string }) {
    const href = safeLink(item.link);
    if (!href) return null;
    return (
        <SiteLink href={href} rel={external(href)} className={linkClasses}>
            {linkWords}
            <span className="sr-only">: {said(item.title)}</span>
            <span aria-hidden="true">→</span>
        </SiteLink>
    );
}

/** The project's title. */
function ProjectTitle({
    item,
    className,
}: {
    item: Project;
    className?: string;
}) {
    return (
        <h3
            className={cn(
                "font-site-heading font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]",
                className,
            )}
        >
            {said(item.title)}
        </h3>
    );
}

function Summary({ item, className }: { item: Project; className?: string }) {
    const summary = said(item.summary);
    return summary ? (
        <p
            className={cn(
                "text-site-muted whitespace-pre-line text-[15px] leading-relaxed [overflow-wrap:anywhere] [text-wrap:pretty] md:text-[17px]",
                className,
            )}
        >
            {summary}
        </p>
    ) : null;
}

/**
 * A card whose title and caption sit over its photo (DEC-090), on a band of
 * a fixed 66px: one line each, an ellipsis past it, the page colour on a
 * scrim of the text colour. What does not fit a band follows below.
 */
function ProjectPlate({
    item,
    src,
    linkWords,
}: {
    item: Project;
    src: string;
    linkWords: string;
}) {
    const caption = said(item.caption);
    const meta = said(item.meta);
    return (
        <article className="text-site-fg grid h-full min-w-0 content-start gap-2">
            <div className="bg-site-surface relative overflow-hidden rounded-[var(--site-radius-photo,var(--site-radius))]">
                <img
                    src={src}
                    alt={item.image?.alt ?? ""}
                    {...siteImage("below", {
                        src,
                        width: item.image?.width,
                        placeholder: item.image?.placeholder,
                        widths: item.image?.widths,
                        sizes: "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
                    })}
                    className="aspect-[6/5] w-full object-cover"
                />
                <div
                    data-plate-band=""
                    className="from-site-fg/90 via-site-fg/85 to-site-fg/0 text-site-bg absolute inset-x-0 bottom-0 flex h-[66px] flex-col justify-end overflow-hidden bg-gradient-to-t px-3.5 pb-2.5"
                >
                    <ProjectTitle
                        item={item}
                        className="truncate text-[calc(0.9375rem*var(--site-heading-scale))] leading-tight"
                    />
                    {caption ? (
                        <p className="truncate text-[12.5px] leading-snug">
                            {caption}
                        </p>
                    ) : null}
                </div>
            </div>
            {meta ? (
                <p className="text-site-muted text-[15px] [overflow-wrap:anywhere]">
                    {meta}
                </p>
            ) : null}
            <Summary item={item} />
            <MoreLink item={item} linkWords={linkWords} />
        </article>
    );
}

/**
 * The line under a project's photo (U2): who took it, where. Drawn only
 * beside a photo, and as text: it is not the project's description.
 */
function PhotoCaption({ text }: { text?: string }) {
    const caption = said(text);
    if (!caption) return null;
    return (
        <p className="text-site-muted mt-2 text-[12.5px] leading-snug [overflow-wrap:anywhere]">
            {caption}
        </p>
    );
}

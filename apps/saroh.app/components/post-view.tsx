import { POST_BODY_BLOCKS, siteImage } from "@saroh/site-blocks";
import Link from "next/link";

/**
 * What this component needs of a post, which is less than either caller has.
 *
 * The live routes pass a `PublishedPost`, the preview routes a `PreviewPost`,
 * and both satisfy this. Two fields carry the difference: `publishedAt` is
 * null for a post that has never gone live, and `live` is absent on the live
 * site, where everything shown is live by definition.
 */
export interface PostViewModel {
    title: string;
    slug: string;
    excerpt?: string | null;
    content: string;
    image?: string | null;
    /** The cover's description (U17a). Absent: the cover is decorative. */
    imageAlt?: string | null;
    category?: { name: string; slug: string } | null;
    author?: string | null;
    publishedAt: string | null;
    live?: boolean;
}

/**
 * A site's writing, on the site (#232).
 *
 * Drawn in the merchant's own palette through the same `--site-*` custom
 * properties every section reads, so a post looks like the site it is on
 * rather than like a blog bolted to it.
 *
 * `content` is rendered with `dangerouslySetInnerHTML`, and that is safe for
 * exactly one reason: publish sanitized it through the same allowlist as
 * `richText.value` before writing the immutable snapshot. This component never
 * receives author input.
 */

/** One date, pinned to a locale and zone so server and client agree. */
export function postDate(iso: string): string {
    return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(new Date(iso));
}

/**
 * "Not published" — said once, in Saroh's own neutral, never the site's
 * palette. It is Saroh speaking about the post rather than part of the post,
 * the same distinction the preview bar makes, and it must stay legible on
 * whatever ground the merchant chose.
 */
function DraftChip() {
    return (
        <span className="inline-flex items-center rounded-full bg-neutral-900 px-2 py-0.5 text-[12px] font-medium text-neutral-100">
            Not published
        </span>
    );
}

/**
 * Minutes to read a post's body, at 200 words a minute and never under one
 * (board FTB-Journal-Post). Counted from the sanitised HTML with its tags
 * taken out, so a picture adds nothing.
 */
export function readingMinutes(html: string): number {
    const words = html
        .replace(/<[^>]*>/g, " ")
        .split(/\s+/)
        .filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
}

/** The author's initials for the byline mark: posts carry no author photo. */
function initials(name: string): string {
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => Array.from(word)[0] ?? "")
        .join("")
        .toUpperCase();
}

/**
 * One post, read top to bottom (board FTB-Journal-Post): the way back to all
 * posts, the title and its short description, who wrote it and when with the
 * minutes it takes, the cover wider than the text, then the body at the
 * site's reading measure. `basePath` draws the way back, named by the
 * journal page's own title (`backLabel`, the merchant's); the preview leaves
 * it out.
 */
export function PostArticle({
    post,
    basePath,
    backLabel,
}: {
    post: PostViewModel;
    basePath?: string;
    /** The journal page's title; absent or blank, "All posts". */
    backLabel?: string | null;
}) {
    const column =
        "mx-auto w-full max-w-[var(--site-measure,68ch)] px-5 sm:px-[var(--site-page-margin)]";
    return (
        <article className="w-full pb-[var(--site-section-padding)] pt-10 sm:pt-[var(--site-section-padding)]">
            <header className={`${column} grid gap-5`}>
                {basePath ? (
                    <Link
                        href={basePath}
                        className="inline-flex min-h-11 items-center gap-2 justify-self-start rounded-sm text-sm font-semibold text-site-fg underline decoration-site-border underline-offset-4 hover:decoration-site-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-fg"
                    >
                        <svg
                            aria-hidden="true"
                            className="size-4 shrink-0"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M19 12H5M11 6l-6 6 6 6" />
                        </svg>
                        {backLabel?.trim() ? backLabel.trim() : "All posts"}
                    </Link>
                ) : null}
                {post.category ? (
                    <p className="text-sm font-semibold text-site-body">
                        {post.category.name}
                    </p>
                ) : null}
                <h1 className="font-site-heading text-[calc(clamp(2.25rem,6vw_+_0.75rem,4rem)*var(--site-heading-scale))] font-bold leading-[1.05] tracking-tight text-site-fg [overflow-wrap:anywhere]">
                    {post.title}
                </h1>
                {post.excerpt ? (
                    <p className="text-lg text-site-body sm:text-xl">
                        {post.excerpt}
                    </p>
                ) : null}
                <div className="flex min-w-0 items-center gap-3.5">
                    {post.author ? (
                        <span
                            aria-hidden="true"
                            className="grid size-12 shrink-0 place-items-center rounded-b-[6px] rounded-t-full bg-site-accent font-site-heading text-lg text-site-accent-fg"
                        >
                            {initials(post.author)}
                        </span>
                    ) : null}
                    <div className="min-w-0 text-sm text-site-body">
                        {post.author ? (
                            <p className="font-semibold text-site-fg [overflow-wrap:anywhere]">
                                {post.author}
                            </p>
                        ) : null}
                        <p className="flex flex-wrap items-center gap-2">
                            {post.live === false ? <DraftChip /> : null}
                            <span>
                                {post.publishedAt ? (
                                    <time dateTime={post.publishedAt}>
                                        {postDate(post.publishedAt)}
                                    </time>
                                ) : (
                                    "Not dated yet"
                                )}
                                {`, ${readingMinutes(post.content)} minute read`}
                            </span>
                        </p>
                    </div>
                </div>
            </header>

            {post.image ? (
                <div className="mx-auto mt-8 w-full max-w-site-content sm:mt-14 sm:px-[var(--site-page-margin)]">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a merchant-supplied absolute URL, not a project asset */}
                    <img
                        src={post.image}
                        alt={post.imageAlt?.trim() ?? ""}
                        {...siteImage("above", {
                            src: post.image,
                            sizes: "(min-width: 1280px) 1280px, 100vw",
                        })}
                        className="h-[260px] w-full object-cover sm:h-[clamp(320px,43vw,620px)] sm:rounded-site-photo"
                    />
                </div>
            ) : null}

            <div
                /* The same prose treatment a richText section uses (#189),
                   so a post reads like the rest of the site rather than like
                   a second typography system: the merchant's own text colour
                   at 80%, never the plugin's greys. A pulled quote is the
                   page's one flourish, in the heading face. */
                className={`${column} prose mt-8 text-[length:var(--site-body-size,1rem)] sm:mt-14 ${POST_BODY_BLOCKS} prose-headings:font-site-heading prose-headings:text-site-fg prose-p:text-site-fg/80 prose-a:text-site-accent-text prose-blockquote:border-site-accent prose-blockquote:font-site-heading prose-blockquote:text-[1.375em] prose-blockquote:font-normal prose-blockquote:not-italic prose-blockquote:leading-snug prose-blockquote:text-site-fg prose-strong:text-site-fg prose-li:text-site-fg/80`}
                // Sanitized at publish — see the note above.
                dangerouslySetInnerHTML={{ __html: post.content }}
            />
        </article>
    );
}

/** A post either side of this one, in the index's order (newest first). */
export function postNeighbours<T extends { slug: string }>(
    posts: readonly T[],
    slug: string,
): { newer: T | null; older: T | null } {
    const at = posts.findIndex((post) => post.slug === slug);
    if (at < 0) return { newer: null, older: null };
    return { newer: posts[at - 1] ?? null, older: posts[at + 1] ?? null };
}

/**
 * Older and Newer under a post (U8, board FTB-Journal-Post): two cards side
 * by side on a desk, stacked on a phone, each a link to the next thing to
 * read. A missing side says so ("Nothing newer yet") rather than leaving a
 * hole or a dead link; an only post draws nothing.
 */
export function PostNeighbours({
    newer,
    older,
    basePath,
}: {
    newer: { title: string; slug: string } | null;
    older: { title: string; slug: string } | null;
    basePath: string;
}) {
    if (!newer && !older) return null;
    const card =
        "grid min-h-11 min-w-0 content-start gap-1.5 rounded-[calc(var(--site-radius)*1.4)] border border-site-border bg-site-surface p-6";
    const name =
        "font-site-heading text-[calc(1.25rem*var(--site-heading-scale))] leading-snug text-site-fg [overflow-wrap:anywhere]";
    const side = (
        post: { title: string; slug: string } | null,
        word: "Newer" | "Older",
    ) =>
        post ? (
            <Link
                href={`${basePath}/${post.slug}`}
                rel={word === "Newer" ? "prev" : "next"}
                className={`${card} hover:border-site-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-fg active:opacity-70`}
            >
                <span className="text-sm text-site-body">{word}</span>
                <span className={name}>{post.title}</span>
            </Link>
        ) : (
            <div className={`${card} opacity-70`}>
                <span className="text-sm text-site-body">{word}</span>
                <span className={name}>
                    {word === "Newer"
                        ? "Nothing newer yet"
                        : "Nothing older yet"}
                </span>
            </div>
        );
    return (
        <nav
            aria-label="More posts"
            className="mx-auto grid w-full max-w-[var(--site-measure,68ch)] gap-4 px-5 pb-[var(--site-section-padding)] sm:grid-cols-2 sm:gap-6 sm:px-[var(--site-page-margin)]"
        >
            {side(newer, "Newer")}
            {side(older, "Older")}
        </nav>
    );
}

/**
 * The index. Empty is a real state and says so plainly: a site that has turned
 * writing on but published nothing yet is normal, not broken.
 */
export function PostIndex({
    posts,
    basePath,
    title,
}: {
    posts: PostViewModel[];
    basePath: string;
    title: string;
}) {
    return (
        <div className="mx-auto w-full max-w-[68ch] px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]">
            <h1 className="font-site-heading text-[calc(2rem*var(--site-heading-scale))] font-bold tracking-tight text-site-fg">
                {title}
            </h1>

            {posts.length === 0 ? (
                <p className="mt-6 text-site-body">Nothing here yet.</p>
            ) : (
                <ul className="mt-8 grid gap-8">
                    {posts.map((post) => (
                        <li key={post.slug}>
                            <Link
                                href={`${basePath}/${post.slug}`}
                                className="group flex gap-4"
                            >
                                {/* The cover, where a reader is choosing what
                                    to read — the one place a picture earns its
                                    space more than in the article. A post
                                    without one keeps the full width rather
                                    than leaving a hole where a picture would
                                    have been. */}
                                {post.image ? (
                                    // eslint-disable-next-line @next/next/no-img-element -- a merchant-supplied absolute URL, not a project asset
                                    <img
                                        src={post.image}
                                        alt=""
                                        {...siteImage("below", {
                                            src: post.image,
                                            sizes: "160px",
                                        })}
                                        className="hidden aspect-[1.91/1] w-40 shrink-0 rounded-[var(--site-radius)] object-cover sm:block"
                                    />
                                ) : null}
                                <div className="min-w-0">
                                    <h2 className="font-site-heading text-[calc(1.35rem*var(--site-heading-scale))] font-semibold leading-snug text-site-fg group-hover:text-site-accent-text">
                                        {post.title}
                                    </h2>
                                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-site-body">
                                        {post.live === false ? (
                                            <DraftChip />
                                        ) : null}
                                        <span>
                                            {post.publishedAt ? (
                                                <time
                                                    dateTime={post.publishedAt}
                                                >
                                                    {postDate(post.publishedAt)}
                                                </time>
                                            ) : (
                                                "Not dated yet"
                                            )}
                                            {post.author
                                                ? ` · ${post.author}`
                                                : ""}
                                        </span>
                                    </p>
                                    {post.excerpt ? (
                                        <p className="mt-2 text-site-body">
                                            {post.excerpt}
                                        </p>
                                    ) : null}
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

import { cn } from "../lib/utils";
import { SiteLink } from "../site-link";
import { layoutButton } from "./layout-kit";

/**
 * The Journal's `lead` look (template polish), as the blog design opens: the
 * newest post on the page, a few paragraphs deep, rather than a card
 * pointing at it — its date, its title set large, its own excerpt, how long
 * it takes to read, its opening paragraphs and "Continue reading".
 *
 * The paragraphs are the post's own body, which the feed already carries,
 * cut to the first few and drawn as TEXT, never as markup: a tag the scan
 * misses shows as characters rather than running. The reading time is only
 * said when there is a body to count. Drawn from `--site-*` only; the accent
 * is used once, on the date.
 */

export interface LeadPost {
    href: string;
    title: string;
    /** "2 Apr 2026"; null behind a preview token for a post not yet out. */
    date: string | null;
    dateTime: string | null;
    /** The post's own excerpt, not one made from its body. */
    dek: string | null;
    /** "6 minute read", from the body's length. */
    minutes: string | null;
    /** Who wrote it; null, unsaid. */
    author?: string | null;
    paragraphs: string[];
}

const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

/** The lead's button words when the merchant set none (`continueLabel`). */
export const CONTINUE_READING = "Continue reading";

export function JournalLead({
    post,
    titled,
    continueLabel = CONTINUE_READING,
}: {
    /** The button to the whole post, in the merchant's words. */
    continueLabel?: string;
    post: LeadPost;
    /** True when the section draws a title of its own above, so this is h3. */
    titled: boolean;
}) {
    const Title = titled ? "h3" : "h2";
    // Board FTB-Journal C (DEC-295): the date and the reading time in a
    // line, the title set large, who wrote it, the excerpt and the opening
    // paragraphs, then Continue reading as the section's button.
    const meta = [post.minutes].filter(Boolean).join(", ");
    return (
        <article className="text-site-fg max-w-[var(--site-measure,42rem)]">
            {post.date || meta ? (
                <p className="text-site-muted text-[14px]">
                    {post.date ? (
                        post.dateTime ? (
                            <time dateTime={post.dateTime}>{post.date}</time>
                        ) : (
                            post.date
                        )
                    ) : null}
                    {post.date && meta ? ", " : null}
                    {meta}
                </p>
            ) : null}
            <Title className="font-site-heading mt-3 text-[calc(clamp(2.5rem,3vw_+_1.5rem,3.5rem)*var(--site-heading-scale))] font-semibold leading-[1.05] tracking-[-0.02em] [overflow-wrap:anywhere]">
                <SiteLink
                    href={post.href}
                    className={cn(
                        "rounded-[var(--site-radius)] underline-offset-[6px] hover:underline",
                        focusRing,
                    )}
                >
                    {post.title}
                </SiteLink>
            </Title>
            {post.author ? (
                <p className="text-site-fg mt-4 text-[15px] font-semibold">
                    {post.author}
                </p>
            ) : null}
            {post.dek ? (
                <p className="text-site-body mt-5 text-[18px] leading-relaxed [text-wrap:pretty]">
                    {post.dek}
                </p>
            ) : null}
            {post.paragraphs.length > 0 ? (
                <div className="mt-5 grid gap-4">
                    {post.paragraphs.map((text, i) => (
                        <p
                            key={i}
                            className="text-site-body text-[length:var(--site-body-size,1.0625rem)] leading-[1.7] [text-wrap:pretty]"
                        >
                            {text}
                        </p>
                    ))}
                </div>
            ) : null}
            <p className="mt-7">
                <SiteLink
                    href={post.href}
                    className={layoutButton(undefined, "fill")}
                >
                    {continueLabel}
                    <span className="sr-only">: {post.title}</span>
                </SiteLink>
            </p>
        </article>
    );
}

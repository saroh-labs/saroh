import type { RenderedRichText } from "@saroh/block-contract";

import { DESK_ONLY, PHONE_ONLY, phoneVersion } from "./phone-text";

/**
 * Text's `statement` layout (U4, board FTT-Text D, the overdrive take): the
 * same sanitized words, laid out by CSS alone so the markup is never cut
 * up. A heading before the first paragraph reads as a small label over it;
 * the first paragraph is set large in the heading face across the page;
 * everything after it sits under a hairline, in two columns on a desk and
 * one on a phone.
 *
 * The value was sanitized at publish (see `rich-text.tsx`'s safety note);
 * this draws it the same way.
 */
const STATEMENT =
    "text-site-fg grid gap-x-12 md:grid-cols-2 " +
    // A heading leading the text: the small label over the statement.
    "[&>:is(h1,h2,h3):first-child]:col-span-full [&>:is(h1,h2,h3):first-child]:font-site-body [&>:is(h1,h2,h3):first-child]:text-site-muted [&>:is(h1,h2,h3):first-child]:text-[15px] [&>:is(h1,h2,h3):first-child]:font-normal [&>:is(h1,h2,h3):first-child]:mb-3 " +
    // The first paragraph: the statement, across the page, ruled under.
    "[&>p:first-of-type]:col-span-full [&>p:first-of-type]:font-site-heading [&>p:first-of-type]:max-w-[22ch] [&>p:first-of-type]:text-balance [&>p:first-of-type]:text-[calc(clamp(1.875rem,3.4vw_+_1rem,3.625rem)*var(--site-heading-scale))] [&>p:first-of-type]:leading-[1.14] [&>p:first-of-type]:tracking-[-0.01em] [&>p:first-of-type]:text-site-fg [&>p:first-of-type]:mb-8 [&>p:first-of-type]:pb-8 md:[&>p:first-of-type]:mb-14 [&>p:first-of-type]:border-b [&>p:first-of-type]:border-site-border " +
    // The rest: quiet body text in the columns.
    "[&>*]:min-w-0 [&_p]:text-site-body [&_p]:text-[length:var(--site-body-size,1.0625rem)] [&_p]:leading-[1.65] [&>p+p]:mt-4 md:[&>p+p]:mt-0 [&_a]:text-site-accent-text [&_a]:underline [&_a]:underline-offset-4";

export function RichTextStatement({ content }: { content: RenderedRichText }) {
    const body = (value: string, only?: string) =>
        content.format === "html" ? (
            <div
                className={only ? `${only} ${STATEMENT}` : STATEMENT}
                // Sanitized at publish (rich-text.tsx's safety note).
                dangerouslySetInnerHTML={{ __html: value }}
            />
        ) : (
            <div className={only ? `${only} ${STATEMENT}` : STATEMENT}>
                <p className="whitespace-pre-wrap">{value}</p>
            </div>
        );
    const phoneBody = phoneVersion(content.phoneBody, content.value);
    return (
        <section
            data-text-layout="statement"
            className="mx-auto w-full max-w-screen-xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]"
        >
            {phoneBody === null ? (
                body(content.value)
            ) : (
                <>
                    {body(content.value, DESK_ONLY)}
                    {body(phoneBody, PHONE_ONLY)}
                </>
            )}
        </section>
    );
}

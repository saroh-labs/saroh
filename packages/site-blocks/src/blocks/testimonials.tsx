import type { RenderedTestimonials } from "@saroh/block-contract";
import { resolveVariant } from "@saroh/block-contract";
import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import type { LookProps } from "../look-context";
import { LAYOUT_SECTION, layoutH2 } from "./layout-kit";
import { Quote, TestimonialsLead } from "./testimonials-lead";
import LookTestimonials from "./testimonials-look";
import { TestimonialsPhoto } from "./testimonials-photo";
import { TestimonialsReviews } from "./testimonials-reviews";

/**
 * `testimonials` v1 — what customers said, under their names (#255).
 *
 * `<figure>` with a `<blockquote>` and a `<figcaption>`, so the quote and who
 * said it stay tied together for a screen reader. One column on a phone; at
 * most three side by side, the same cap `features` uses.
 *
 * Under a look (DEC-172, U6) it is the look's own (`testimonials-look.tsx`);
 * Classic is unchanged.
 *
 * Drawn from `--site-*` only; gate G2 fails the build otherwise.
 */
export default function TestimonialsSection({
    content,
    look,
    isOwnerPreview,
}: LookProps & {
    content: RenderedTestimonials;
}) {
    const variant = resolveVariant("testimonials", content);
    if (variant === "leadQuote") {
        return <TestimonialsLead content={content} look={look} />;
    }
    if (variant === "photo") {
        return (
            <TestimonialsPhoto
                content={content}
                look={look}
                isOwnerPreview={isOwnerPreview}
            />
        );
    }
    if (variant === "reviews") {
        return (
            <TestimonialsReviews
                content={content}
                look={look}
                isOwnerPreview={isOwnerPreview}
            />
        );
    }
    if (look) return <LookTestimonials content={content} look={look} />;
    // Board FTB-Proof A (DEC-295): three quotes across, no boxes, each with
    // its stars, the words in the heading face and who said it under a
    // hairline (the lead layout's `Quote`).
    return (
        <section
            className={cn(LAYOUT_SECTION, "text-site-fg grid gap-8 md:gap-10")}
        >
            {content.heading ? (
                <h2 data-site-title="" className={layoutH2()}>
                    <EditableText field="heading">
                        {content.heading}
                    </EditableText>
                </h2>
            ) : null}
            <ul className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-14">
                {content.items.map((item, i) => (
                    <li key={i} className="min-w-0">
                        <Quote item={item} />
                    </li>
                ))}
            </ul>
        </section>
    );
}

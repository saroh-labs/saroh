import type { LookId, RenderedTestimonials } from "@saroh/block-contract";

import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import { LAYOUT_SECTION, layoutH2, said } from "./layout-kit";
import { ReviewStars } from "./review-stars";

/**
 * What customers say, `reviews` layout (5 Dec board FTB-Proof D): reviews
 * customers wrote, with the average and how many beside them. The average
 * and the count are counted by the API's live read over the products the
 * picked reviews are of (`reviewSummary`, U3), never typed.
 *
 * With no published review there is no summary: a customer's page leaves
 * the section out, and the owner's preview says why.
 */
export function TestimonialsReviews({
    content,
    look,
    isOwnerPreview,
}: {
    content: RenderedTestimonials;
    look?: LookId;
    isOwnerPreview?: boolean;
}) {
    const summary = content.reviewSummary;
    const heading = said(content.heading) ? (
        <h2 data-site-title="" className={layoutH2(look)}>
            <EditableText field="heading">{content.heading ?? ""}</EditableText>
        </h2>
    ) : null;
    if (!summary || summary.count < 1) {
        if (!isOwnerPreview) return null;
        return (
            <section className={cn(LAYOUT_SECTION, "text-site-fg grid gap-6")}>
                {heading}
                <p
                    data-reviews-empty=""
                    className="border-site-border text-site-body rounded-[calc(var(--site-radius)*1.4)] border border-dashed p-5 text-[15px] leading-relaxed"
                >
                    Only you see this. No published reviews yet for what these
                    are about, so this section is left off your site until one
                    is.
                </p>
            </section>
        );
    }
    const average = Math.round(summary.average * 10) / 10;
    return (
        <section
            data-testimonials-reviews=""
            className={cn(
                LAYOUT_SECTION,
                "text-site-fg grid gap-10 min-[1000px]:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] min-[1000px]:items-start min-[1000px]:gap-20",
            )}
        >
            <div className="grid content-start gap-5">
                {heading}
                <p className="flex items-center gap-4">
                    <span
                        data-reviews-average=""
                        className="font-site-heading text-[56px] tabular-nums leading-none min-[1000px]:text-[72px]"
                    >
                        {average.toFixed(1)}
                    </span>
                    <span className="grid gap-1.5">
                        <ReviewStars rating={Math.round(summary.average)} />
                        <span className="text-site-muted text-[15px]">
                            from {summary.count}{" "}
                            {summary.count === 1 ? "review" : "reviews"}
                        </span>
                    </span>
                </p>
                <p className="text-site-muted text-[14px]">
                    {/* Fixed: it states the platform's rule (owner, 5 Dec). */}
                    Only customers who bought can review.
                </p>
            </div>
            <ul className="grid">
                {content.items.map((item, i) => (
                    <li key={i} className="border-site-border border-t py-7">
                        <figure className="grid gap-3">
                            <ReviewStars rating={item.rating} />
                            <blockquote className="text-site-fg whitespace-pre-line text-[18px] leading-relaxed [overflow-wrap:anywhere]">
                                {item.quote}
                            </blockquote>
                            <figcaption className="text-[15px]">
                                <b className="font-semibold">{item.name}</b>
                                {said(item.role) ? (
                                    <span className="text-site-muted">
                                        {" "}
                                        · {item.role}
                                    </span>
                                ) : null}
                            </figcaption>
                        </figure>
                    </li>
                ))}
            </ul>
        </section>
    );
}

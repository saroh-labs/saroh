import type { LookId, RenderedTestimonials } from "@saroh/block-contract";

import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import { LAYOUT_SECTION, layoutH2, said } from "./layout-kit";
import { ReviewStars } from "./review-stars";

type Item = RenderedTestimonials["items"][number];

/** One quote: its stars when rated, the words, and who said it. */
export function Quote({ item, lead = false }: { item: Item; lead?: boolean }) {
    return (
        <figure className="grid content-start gap-5">
            <ReviewStars rating={item.rating} />
            <blockquote
                className={cn(
                    "font-site-heading text-site-fg whitespace-pre-line [overflow-wrap:anywhere]",
                    lead
                        ? "text-[calc(1.75rem*var(--site-heading-scale))] leading-snug min-[1000px]:text-[calc(2.5rem*var(--site-heading-scale))]"
                        : "text-[calc(1.3125rem*var(--site-heading-scale))] leading-normal",
                )}
            >
                “{item.quote}”
            </blockquote>
            <figcaption className="border-site-border grid gap-0.5 border-t pt-5 text-[15px]">
                <b className="text-site-fg font-semibold">{item.name}</b>
                {said(item.role) ? (
                    <span className="text-site-muted">{item.role}</span>
                ) : null}
            </figcaption>
        </figure>
    );
}

/**
 * What customers say, `leadQuote` layout (5 Dec board FTB-Proof B): the
 * first quote large, the next ones beside it, so it reads as chosen, not
 * a grid. Stacked on a phone. `<figure>` keeps each quote with its name.
 */
export function TestimonialsLead({
    content,
    look,
}: {
    content: RenderedTestimonials;
    look?: LookId;
}) {
    if (content.items.length === 0) return null;
    const [lead, ...rest] = content.items;
    return (
        <section
            data-testimonials-lead=""
            className={cn(LAYOUT_SECTION, "text-site-fg grid gap-10")}
        >
            {said(content.heading) ? (
                <h2 data-site-title="" className={layoutH2(look)}>
                    <EditableText field="heading">
                        {content.heading ?? ""}
                    </EditableText>
                </h2>
            ) : null}
            <div className="grid gap-10 min-[1000px]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] min-[1000px]:items-start min-[1000px]:gap-20">
                <Quote item={lead} lead />
                {rest.length > 0 ? (
                    <div className="grid gap-10">
                        {rest.map((item, i) => (
                            <Quote key={i} item={item} />
                        ))}
                    </div>
                ) : null}
            </div>
        </section>
    );
}

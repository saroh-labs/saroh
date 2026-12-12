import type { LookId, RenderedTestimonials } from "@saroh/block-contract";
import { isSafeHref } from "@saroh/block-contract";

import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import { layoutButton, layoutH2, LayoutPhoto, said } from "./layout-kit";
import { OwnerPhotoNote } from "./no-photo";
import { Quote } from "./testimonials-lead";

/**
 * What customers say, `photo` layout (5 Dec board FTB-Proof C): one quote
 * beside a photo of what it praises, the photo first on a phone. Only the
 * first quote shows. With no photo the quote stands alone, and only the
 * owner's preview says a photo is missing. With a link and its words set,
 * an outline button under the quote goes to what it praises.
 */
export function TestimonialsPhoto({
    content,
    look,
    isOwnerPreview,
}: {
    content: RenderedTestimonials;
    look?: LookId;
    isOwnerPreview?: boolean;
}) {
    if (content.items.length === 0) return null;
    const item = content.items[0];
    const hasPhoto = !!content.image?.src;
    const href = said(content.link);
    const linkLabel = said(content.linkLabel);
    const link = href && linkLabel && isSafeHref(href) ? href : null;
    return (
        <section
            data-testimonials-photo=""
            className={cn(
                "text-site-fg w-full",
                hasPhoto
                    ? "grid min-[900px]:min-h-[560px] min-[900px]:grid-cols-2"
                    : "mx-auto max-w-3xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]",
            )}
        >
            {hasPhoto ? (
                <div className="h-[300px] min-[900px]:h-auto">
                    <LayoutPhoto
                        image={content.image}
                        sizes="(min-width: 900px) 50vw, 100vw"
                    />
                </div>
            ) : (
                <OwnerPhotoNote
                    isOwnerPreview={isOwnerPreview}
                    what={said(content.imageBrief)}
                    className="mb-8"
                />
            )}
            <div
                className={cn(
                    "grid content-center gap-6",
                    hasPhoto &&
                        "bg-site-surface px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)] min-[900px]:px-16",
                )}
            >
                {said(content.heading) ? (
                    <h2 data-site-title="" className={layoutH2(look)}>
                        <EditableText field="heading">
                            {content.heading ?? ""}
                        </EditableText>
                    </h2>
                ) : null}
                <Quote item={item} lead />
                {link ? (
                    <p>
                        <a
                            data-testimonials-link=""
                            href={link}
                            className={layoutButton(look, "outline")}
                        >
                            {linkLabel}
                        </a>
                    </p>
                ) : null}
            </div>
        </section>
    );
}

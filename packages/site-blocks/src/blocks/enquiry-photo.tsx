import { cn } from "../lib/utils";
import type { EnquiryFrameProps } from "./enquiry-split";
import { EnquiryHeading, FORM_CARD } from "./enquiry-split";
import { LayoutPhoto, said } from "./layout-kit";
import { OwnerPhotoNote } from "./no-photo";

/**
 * The enquiry's `photo` layout (5 Dec board FTB-Enquiry C): the form on a
 * card over a full-width photo, set to the right; on a phone the photo
 * sits above the card. With no photo the card stands alone, and only the
 * owner's preview says a photo is missing.
 */
export function EnquiryPhoto({
    content,
    look,
    isOwnerPreview,
    children,
}: EnquiryFrameProps) {
    const hasPhoto = !!content.image?.src;
    return (
        <section
            id="enquiry"
            data-enquiry-photo=""
            className={cn(
                "text-site-fg relative w-full scroll-mt-20",
                hasPhoto
                    ? "min-[900px]:min-h-[720px] min-[900px]:py-16"
                    : "mx-auto max-w-2xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]",
            )}
        >
            {hasPhoto ? (
                <div className="h-[280px] min-[900px]:absolute min-[900px]:inset-0 min-[900px]:h-auto">
                    <LayoutPhoto image={content.image} sizes="100vw" />
                </div>
            ) : (
                <OwnerPhotoNote
                    isOwnerPreview={isOwnerPreview}
                    what={said(content.imageBrief)}
                    className="mb-6"
                />
            )}
            <div
                className={cn(
                    hasPhoto &&
                        "px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)] min-[900px]:relative min-[900px]:ml-auto min-[900px]:max-w-[640px] min-[900px]:py-0",
                )}
            >
                <div className={cn(FORM_CARD, "bg-site-bg grid gap-6")}>
                    <EnquiryHeading content={content} look={look} />
                    {children}
                </div>
            </div>
        </section>
    );
}

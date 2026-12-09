import { cn } from "../lib/utils";
import type { EnquiryFrameProps } from "./enquiry-split";
import { EnquiryHeading, LAYOUT_SEND } from "./enquiry-split";
import { said } from "./layout-kit";

/**
 * The enquiry's `reason` layout (5 Dec board FTB-Enquiry D): one column
 * that starts with what the message is about. The owner's line over the
 * reasons ("Pick what it is about, so it reaches the right person") sits
 * under the heading; the form puts its choice fields first, as chips.
 */
export function EnquiryReason({ content, look, children }: EnquiryFrameProps) {
    return (
        <section
            id="enquiry"
            data-enquiry-reason=""
            className={cn(
                "text-site-fg mx-auto w-full max-w-3xl scroll-mt-20 px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]",
                LAYOUT_SEND,
            )}
        >
            <EnquiryHeading
                content={content}
                look={look}
                line={said(content.reasonLine) ?? said(content.description)}
            />
            {children}
        </section>
    );
}

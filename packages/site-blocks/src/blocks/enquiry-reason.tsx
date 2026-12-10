import { cn } from "../lib/utils";
import type { EnquiryFrameProps } from "./enquiry-split";
import { EnquiryHeading, LAYOUT_SEND } from "./enquiry-split";
import { LAYOUT_SECTION, said } from "./layout-kit";

/**
 * The one-column enquiry (boards FTB-Enquiry A and D, DEC-295): the
 * heading at the section size, the owner's line, then the form, in a
 * 680px column on the page's left edge, as every section's heading sits.
 */
function EnquiryColumn({
    content,
    look,
    line,
    mark,
    children,
}: EnquiryFrameProps & { line: string | null; mark: string }) {
    return (
        <section
            id="enquiry"
            {...{ [mark]: "" }}
            className={cn("text-site-fg scroll-mt-20", LAYOUT_SECTION)}
        >
            <div className={cn("max-w-[680px]", LAYOUT_SEND)}>
                <EnquiryHeading content={content} look={look} line={line} />
                {children}
            </div>
        </section>
    );
}

/**
 * The enquiry's `default` layout (board FTB-Enquiry A): the stacked form,
 * name and email side by side, under its heading and line.
 */
export function EnquiryDefault(props: EnquiryFrameProps) {
    return (
        <EnquiryColumn
            {...props}
            line={said(props.content.description)}
            mark="data-enquiry-default"
        />
    );
}

/**
 * The enquiry's `reason` layout (5 Dec board FTB-Enquiry D): one column
 * that starts with what the message is about. The owner's line over the
 * reasons ("Pick what it is about, so it reaches the right person") sits
 * under the heading; the form puts its choice fields first, as chips.
 */
export function EnquiryReason(props: EnquiryFrameProps) {
    return (
        <EnquiryColumn
            {...props}
            line={
                said(props.content.reasonLine) ??
                said(props.content.description)
            }
            mark="data-enquiry-reason"
        />
    );
}

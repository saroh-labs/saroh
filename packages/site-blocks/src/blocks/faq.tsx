import type { RenderedFaq } from "@saroh/block-contract";
import { resolveVariant } from "@saroh/block-contract";
import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import type { LookProps } from "../look-context";
import type { BusinessReach } from "../reach-links";
import { FaqAllOpen } from "./faq-all-open";
import { FaqBand } from "./faq-band";
import { FaqSplit, QuestionList } from "./faq-split";
import { LAYOUT_SECTION, layoutH2 } from "./layout-kit";

/**
 * `faq` v1 — questions and their answers (#255).
 *
 * Native `<details>`: each answer opens with a tap, a click or the keyboard,
 * with no JavaScript, and a visitor's find-in-page still reaches a closed
 * answer in browsers that support it. Answers keep the merchant's line breaks.
 *
 * Drawn from `--site-*` only; gate G2 fails the build otherwise.
 */
export default function FaqSection({
    content,
    look,
    reach,
    askHref,
}: LookProps & {
    content: RenderedFaq;
    /** The public contact read, for the ways to ask (U6). */
    reach?: BusinessReach | null;
    /** The page with the enquiry form, for Message. */
    askHref?: string | null;
}) {
    const variant = resolveVariant("faq", content);
    if (variant === "split") {
        return (
            <FaqSplit
                content={content}
                look={look}
                reach={reach}
                askHref={askHref}
            />
        );
    }
    if (variant === "allOpen")
        return <FaqAllOpen content={content} look={look} />;
    if (variant === "band") return <FaqBand content={content} reach={reach} />;
    // Board FTB-FAQ A (DEC-295): the heading at the section size, then the
    // questions as the split's rows, the first open, in an 820px column on
    // the page's left edge.
    return (
        <section className={cn(LAYOUT_SECTION, "text-site-fg")}>
            <div className="grid max-w-[820px] gap-8">
                {content.heading || content.intro ? (
                    <div className="grid gap-3">
                        {content.heading ? (
                            <h2 data-site-title="" className={layoutH2(look)}>
                                <EditableText field="heading">
                                    {content.heading}
                                </EditableText>
                            </h2>
                        ) : null}
                        {content.intro ? (
                            <p className="text-site-body text-[17px] leading-relaxed">
                                <EditableText field="intro">
                                    {content.intro}
                                </EditableText>
                            </p>
                        ) : null}
                    </div>
                ) : null}
                <QuestionList items={content.items} />
            </div>
        </section>
    );
}

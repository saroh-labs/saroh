import type { LookId, RenderedFaq } from "@saroh/block-contract";

import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import type { BusinessReach } from "../reach-links";
import { AskRow, canAsk, LAYOUT_SECTION, layoutH2, said } from "./layout-kit";

/**
 * Questions' `split` layout (5 Dec board FTB-FAQ B): the heading and its
 * line on the left with, when the section shows ways to ask, Call,
 * WhatsApp and Message under them, so a missing answer is not a dead end;
 * the questions on the right, the first one open. On a phone the ways to
 * ask follow the questions. Native `<details>`, as the stacked layout.
 */
export function FaqSplit({
    content,
    look,
    reach,
    askHref,
}: {
    content: RenderedFaq;
    look?: LookId;
    reach?: BusinessReach | null;
    askHref?: string | null;
}) {
    const intro = said(content.intro);
    const ask =
        content.showAsk === true && canAsk(reach, askHref) ? (
            // Under the heading on a desk, after the questions on a phone.
            <div className="grid gap-3 min-[1000px]:col-start-1 min-[1000px]:row-start-2">
                <p className="text-site-body text-[15px]">
                    {said(content.askLine) ?? "Not here? Ask us."}
                </p>
                <AskRow
                    reach={reach}
                    askHref={askHref}
                    look={look}
                    labels={content}
                />
            </div>
        ) : null;
    return (
        <section
            data-faq-split=""
            className={cn(
                LAYOUT_SECTION,
                "text-site-fg grid gap-8 min-[1000px]:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] min-[1000px]:grid-rows-[auto_1fr] min-[1000px]:items-start min-[1000px]:gap-x-20",
            )}
        >
            <div className="grid content-start gap-4">
                {said(content.heading) ? (
                    <h2 data-site-title="" className={layoutH2(look)}>
                        <EditableText field="heading">
                            {content.heading ?? ""}
                        </EditableText>
                    </h2>
                ) : null}
                {intro ? (
                    <p className="text-site-body text-[17px] leading-relaxed">
                        <EditableText field="intro">{intro}</EditableText>
                    </p>
                ) : null}
            </div>
            <div className="min-[1000px]:col-start-2 min-[1000px]:row-span-2 min-[1000px]:row-start-1">
                <QuestionList items={content.items} />
            </div>
            {ask}
        </section>
    );
}

/**
 * The questions as rows of `<details>`, the first open so the pattern
 * reads; each row at least 64px tall, its whole width the tap target. A
 * closed row's circle holds a plus, an open one's a minus.
 * `onBand`: drawn on the band colour, the questions in the heading type.
 */
export function QuestionList({
    items,
    onBand = false,
}: {
    items: RenderedFaq["items"];
    onBand?: boolean;
}) {
    const rule = onBand ? "border-site-cta-fg/30" : "border-site-border";
    return (
        <div className={cn("border-t", rule)}>
            {items.map((item, i) => (
                <details
                    key={i}
                    open={i === 0}
                    className={cn("group border-b", rule)}
                >
                    <summary
                        className={cn(
                            "flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 focus-visible:outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden",
                            onBand
                                ? "font-site-heading focus-visible:ring-site-cta-fg text-[calc(1.375rem*var(--site-heading-scale))] leading-snug"
                                : "text-site-fg focus-visible:ring-site-accent text-[17px] font-semibold leading-snug",
                        )}
                    >
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                            {item.question}
                        </span>
                        <span
                            aria-hidden="true"
                            className={cn(
                                "inline-flex size-10 shrink-0 items-center justify-center rounded-full border",
                                onBand
                                    ? "border-site-cta-fg/50"
                                    : "border-site-border text-site-muted",
                            )}
                        >
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={1.5}
                                strokeLinecap="round"
                                className="size-4"
                            >
                                <path d="M5 12h14" />
                                <path
                                    d="M12 5v14"
                                    className="group-open:hidden"
                                />
                            </svg>
                        </span>
                    </summary>
                    <p
                        className={cn(
                            "max-w-[68ch] whitespace-pre-line pb-6 text-[length:var(--site-body-size,16px)] leading-relaxed",
                            !onBand && "text-site-body",
                        )}
                    >
                        {item.answer}
                    </p>
                </details>
            ))}
        </div>
    );
}

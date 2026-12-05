import type { LookId, RenderedFaq } from "@saroh/block-contract";

import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import { LAYOUT_SECTION, layoutH2, said } from "./layout-kit";

/**
 * Questions' `allOpen` layout (5 Dec board FTB-FAQ C): every answer
 * showing, in up to three columns, nothing to tap. One column on a phone.
 */
export function FaqAllOpen({
    content,
    look,
}: {
    content: RenderedFaq;
    look?: LookId;
}) {
    const intro = said(content.intro);
    return (
        <section
            data-faq-all-open=""
            className={cn(LAYOUT_SECTION, "text-site-fg grid gap-10")}
        >
            {said(content.heading) || intro ? (
                <div className="grid max-w-[60ch] gap-3">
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
            ) : null}
            <dl className="grid gap-x-10 gap-y-10 min-[700px]:grid-cols-2 min-[1000px]:grid-cols-3">
                {content.items.map((item, i) => (
                    <div key={i} className="grid content-start gap-2.5">
                        <dt className="text-[17px] font-semibold leading-snug [overflow-wrap:anywhere]">
                            {item.question}
                        </dt>
                        <dd className="text-site-body whitespace-pre-line text-[16px] leading-relaxed">
                            {item.answer}
                        </dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

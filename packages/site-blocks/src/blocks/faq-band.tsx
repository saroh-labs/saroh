import type { LookId, RenderedFaq } from "@saroh/block-contract";

import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import type { BusinessReach } from "../reach-links";
import { SocialIcon } from "../social-icons";
import { ctaClasses } from "./cta";
import { QuestionList } from "./faq-split";
import { LAYOUT_BUTTON_SIZE, LAYOUT_H2_SIZE, said } from "./layout-kit";

/**
 * Questions' `band` layout (5 Dec board FTB-FAQ D): on the band colour
 * the closing band uses, so every word is drawn in the band's own text
 * colour; the heading and its line on the left, the questions set in the
 * heading type on the right. When the section shows ways to ask and the
 * business has WhatsApp, "Ask on WhatsApp" sits under the heading, filled
 * in the band's text colour with the WhatsApp mark.
 */
export function FaqBand({
    content,
    reach,
}: {
    content: RenderedFaq;
    look?: LookId;
    reach?: BusinessReach | null;
}) {
    const intro = said(content.intro);
    const whatsapp = content.showAsk === true ? reach?.whatsapp : null;
    return (
        <section
            data-site-ground="cta"
            data-faq-band=""
            className="bg-site-cta-bg text-site-cta-fg w-full py-[var(--site-section-padding)]"
        >
            <div className="mx-auto grid w-full max-w-screen-xl gap-8 px-5 sm:px-[var(--site-page-margin)] min-[1000px]:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] min-[1000px]:items-start min-[1000px]:gap-20">
                <div className="grid content-start gap-4">
                    {said(content.heading) ? (
                        <h2 data-site-title="" className={LAYOUT_H2_SIZE}>
                            <EditableText field="heading">
                                {content.heading ?? ""}
                            </EditableText>
                        </h2>
                    ) : null}
                    {intro ? (
                        <p className="text-[17px] leading-relaxed">
                            <EditableText field="intro">{intro}</EditableText>
                        </p>
                    ) : null}
                    {whatsapp ? (
                        <a
                            href={whatsapp}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={cn(
                                ctaClasses("primary", "band"),
                                LAYOUT_BUTTON_SIZE,
                                "gap-2 justify-self-start",
                            )}
                        >
                            <SocialIcon
                                network="whatsapp"
                                className="size-[18px]"
                            />
                            {said(content.whatsappLabel) ?? "Ask on WhatsApp"}
                        </a>
                    ) : null}
                </div>
                <QuestionList items={content.items} onBand />
            </div>
        </section>
    );
}

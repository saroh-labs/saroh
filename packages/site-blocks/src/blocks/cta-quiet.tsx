import type { ReactNode } from "react";

import { Emphasised } from "../lib/emphasis";

/**
 * The Big button's `quiet` layout (U4, board FTT-Cta E, the distilled
 * take): no band, the words and the button between a rule in the text
 * colour and a hairline, on the page. For a small ask, like a call. On a
 * phone the button goes under the words, full width.
 */
export function CtaQuiet({
    heading,
    text,
    button,
}: {
    heading: string;
    text: string | null;
    button: ReactNode;
}) {
    return (
        <section
            data-cta-layout="quiet"
            className="text-site-fg mx-auto w-full max-w-screen-xl px-5 py-[calc(var(--site-section-padding)*0.6)] sm:px-[var(--site-page-margin)]"
        >
            <div className="border-site-border border-t-site-fg flex flex-col gap-5 border-y py-6 md:flex-row md:items-center md:justify-between md:gap-8 md:py-8">
                <div className="min-w-0">
                    <h2 className="font-site-heading text-balance text-[calc(clamp(1.5rem,1.2vw_+_1.1rem,2rem)*var(--site-heading-scale))] font-semibold leading-[1.15] [overflow-wrap:anywhere]">
                        <Emphasised text={heading} />
                    </h2>
                    {text ? (
                        <p className="text-site-muted mt-1.5 text-pretty text-[17px] leading-relaxed">
                            {text}
                        </p>
                    ) : null}
                </div>
                <div className="shrink-0 [&>*]:min-h-12 [&>*]:w-full [&>*]:px-6 [&>*]:text-base md:[&>*]:w-auto">
                    {button}
                </div>
            </div>
        </section>
    );
}

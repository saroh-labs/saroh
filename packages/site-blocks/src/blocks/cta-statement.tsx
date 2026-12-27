import type { ReactNode } from "react";

import { Emphasised } from "../lib/emphasis";

/**
 * The Big button's `statement` layout (U4, board FTT-Cta D, the overdrive
 * take): the heading set huge between two hairlines on the page, the line
 * and a larger button under it, the button at the right on a desk. For a
 * closing ask of a few words ("Fresh flowers every Friday.").
 */
export function CtaStatement({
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
            data-cta-layout="statement"
            className="border-site-border text-site-fg w-full border-y py-[var(--site-section-padding)]"
        >
            <div className="mx-auto w-full max-w-screen-xl px-5 sm:px-[var(--site-page-margin)]">
                <h2 className="font-site-heading text-balance text-[calc(clamp(4rem,10vw_+_0.5rem,9.375rem)*var(--site-heading-scale))] font-semibold leading-[0.95] tracking-[-0.03em] [overflow-wrap:anywhere]">
                    <Emphasised text={heading} />
                </h2>
                <div className="mt-6 flex flex-col gap-6 md:mt-10 md:flex-row md:items-end md:justify-between md:gap-10">
                    {text ? (
                        <p className="text-site-body max-w-[52ch] text-pretty text-[17px] leading-relaxed md:text-[21px]">
                            {text}
                        </p>
                    ) : (
                        <span aria-hidden="true" />
                    )}
                    <div className="shrink-0 [&>*]:min-h-12 [&>*]:w-full [&>*]:px-8 [&>*]:text-[17px] md:[&>*]:min-h-14 md:[&>*]:w-auto">
                        {button}
                    </div>
                </div>
            </div>
        </section>
    );
}

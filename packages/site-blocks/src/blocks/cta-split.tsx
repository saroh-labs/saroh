import type { ReactNode } from "react";

import { Emphasised } from "../lib/emphasis";

/**
 * The Big button's `split` layout (U4, board FTT-Cta B, recommended): the
 * words on the band's left edge and a larger button on its right, on the
 * call-to-action colour. At 1440 a centred band leaves wide empty sides;
 * the split ties the heading left and the button right. On a phone it
 * stacks to heading, line and a full-width button.
 *
 * Also what `photo` draws when it has no photo yet (`needs`).
 */
export function CtaSplit({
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
            data-site-ground="cta"
            data-cta-layout="split"
            className="bg-site-cta-bg text-site-cta-fg w-full py-[var(--site-section-padding)]"
        >
            <div className="mx-auto grid w-full max-w-screen-xl items-center gap-7 px-5 sm:px-[var(--site-page-margin)] md:grid-cols-[minmax(0,1fr)_auto] md:gap-12">
                <div className="min-w-0">
                    <h2 className="font-site-heading text-balance text-[calc(clamp(2.125rem,3.6vw_+_1rem,3.25rem)*var(--site-heading-scale))] font-semibold leading-[1.05] tracking-[-0.02em] [overflow-wrap:anywhere]">
                        <Emphasised text={heading} />
                    </h2>
                    {text ? (
                        <p className="text-site-cta-fg/80 mt-3 max-w-[52ch] text-pretty text-[17px] leading-relaxed md:text-[20px]">
                            {text}
                        </p>
                    ) : null}
                </div>
                <div className="[&>*]:min-h-14 [&>*]:w-full [&>*]:px-8 [&>*]:text-[17px] md:[&>*]:w-auto">
                    {button}
                </div>
            </div>
        </section>
    );
}

import type { RenderedCtaSection } from "@saroh/block-contract";
import type { ReactNode } from "react";

import { withElement } from "../element-theme";
import { Emphasised } from "../lib/emphasis";
import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";

/**
 * The Big button's `photo` layout (U4, board FTT-Cta C): a card on the
 * page with the photo on one half and the words and button on the other.
 * On a phone the photo comes first. Drawn only with a photo; without one
 * the block draws `split` (`cta.tsx`).
 */
export function CtaPhoto({
    image,
    heading,
    text,
    button,
    look,
}: {
    image: NonNullable<RenderedCtaSection["image"]>;
    heading: string;
    text: string | null;
    button: ReactNode;
    look: boolean;
}) {
    return (
        <section
            data-cta-layout="photo"
            className="text-site-fg mx-auto w-full max-w-screen-xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]"
        >
            <div
                className={cn(
                    "bg-site-surface border-site-border grid overflow-hidden border md:grid-cols-2",
                    look
                        ? "rounded-site-photo"
                        : "rounded-[calc(var(--site-radius)*1.4)]",
                )}
            >
                <img
                    src={image.src}
                    alt={image.alt ?? ""}
                    width={image.width}
                    height={image.height}
                    {...withElement(
                        "image",
                        image,
                        siteImage("below", {
                            src: image.src,
                            width: image.width,
                            placeholder: image.placeholder,
                            widths: image.widths,
                            focus: image.focus,
                            sizes: "(min-width: 768px) 50vw, 100vw",
                        }),
                    )}
                    className="bg-site-bg aspect-[4/3] h-full w-full object-cover md:aspect-auto md:min-h-[440px]"
                />
                <div className="flex min-w-0 flex-col justify-center gap-4 p-6 sm:p-10 lg:p-16">
                    <h2 className="font-site-heading text-balance text-[calc(clamp(1.875rem,2.4vw_+_1rem,2.75rem)*var(--site-heading-scale))] font-semibold leading-[1.08] tracking-[-0.02em] [overflow-wrap:anywhere]">
                        <Emphasised text={heading} />
                    </h2>
                    {text ? (
                        <p className="text-site-body max-w-[48ch] text-pretty text-[17px] leading-relaxed md:text-[19px]">
                            {text}
                        </p>
                    ) : null}
                    <div className="mt-4 [&>*]:min-h-12 [&>*]:w-full [&>*]:px-6 [&>*]:text-base sm:[&>*]:w-auto">
                        {button}
                    </div>
                </div>
            </div>
        </section>
    );
}

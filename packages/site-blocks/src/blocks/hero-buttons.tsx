import type { RenderedHero } from "@saroh/block-contract";

import { cn } from "../lib/utils";
import type { CtaSurface } from "./cta";
import { CtaButton } from "./cta";

/**
 * Classic's hero headline sizes (FTT-Hero A-D, Q2 / DEC-295): 88px
 * centred and 76px beside a photo or a panel on a desk, 40-48px on a
 * phone, capped by a template's display size and times the heading scale.
 */
export const HERO_DISPLAY_CENTRED =
    "text-[calc(clamp(2.5rem,8vw_+_1rem,var(--site-display-size,5.5rem))*var(--site-heading-scale,1))]";
export const HERO_DISPLAY_BESIDE =
    "text-[calc(clamp(2.5rem,8vw_+_1rem,var(--site-display-size,4.75rem))*var(--site-heading-scale,1))]";

/** The hero's second way in, when it has both words and an address. */
export function heroSecondCta(
    content: RenderedHero,
): NonNullable<RenderedHero["secondaryCta"]> | null {
    const second = content.secondaryCta;
    return second?.label.trim() && second.href.trim() ? second : null;
}

/**
 * Classic's hero buttons (FTT-Hero A-C): the main one, and the second way
 * in as an outline beside it; one under the other at full width on a
 * phone. Nothing when the hero has neither.
 */
export function HeroButtons({
    content,
    surface,
    center = false,
    className,
}: {
    content: RenderedHero;
    surface: CtaSurface;
    /** Centred under a centred headline. */
    center?: boolean;
    className?: string;
}) {
    const second = heroSecondCta(content);
    if (!content.cta && !second) return null;
    return (
        <div
            className={cn(
                "flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap",
                center && "sm:justify-center",
                className,
            )}
        >
            {content.cta ? (
                <CtaButton content={content.cta} surface={surface} />
            ) : null}
            {second ? (
                <CtaButton
                    content={{ ...second, style: "secondary" }}
                    surface={surface}
                />
            ) : null}
        </div>
    );
}

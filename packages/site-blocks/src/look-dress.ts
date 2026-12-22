import type { SiteLookId } from "@saroh/block-contract";
import { isGymLook, LOOKS } from "@saroh/block-contract";

import { BUTTON, CARD, FILLED, IMAGE, LINK } from "./component-theme";

/**
 * A gym look's own rules (DEC-317), written by `SiteTheme` after the
 * look's tokens and the component rules: its display type, its hover
 * states and its entrance motion. Nothing for Classic or the three frames,
 * whose sheets stay byte for byte what they were.
 *
 * The blocks are not re-classed: each rule finds its element by the marks
 * and classes the blocks already write (`component-theme.ts`'s selectors),
 * and every colour is a `--site-*` role, so the business's palette holds.
 *
 * MOTION NEVER HIDES OR DELAYS CONTENT. Every entrance moves an element
 * (a transform) and never fades it: a section is readable at rest, in a
 * capture and in print (U8, the 17 Nov critique), and nothing moves on
 * scroll. Under `prefers-reduced-motion: reduce` nothing moves,
 * on hover or on entrance; a hover's colour change still shows.
 */
export function dressRules(at: string, look: SiteLookId | undefined): string {
    if (!isGymLook(look)) return "";
    const { components, display, hover, motion, tokens } = LOOKS[look];
    if (!display || !hover) return "";
    const px = (n: number) => `${n}px`;
    // The boards' headings at 390px wide, held in proportion to the screen
    // until they reach the desk's size.
    const phoneVw = (n: number) => `${+((n / 390) * 100).toFixed(2)}vw`;
    const stretch =
        display.stretch === undefined
            ? ""
            : `
                font-stretch: ${display.stretch}%;`;

    const caps =
        components.headings === "caps"
            ? `
                text-transform: uppercase;`
            : "";
    // A square look (Ironworks, Club) is square everywhere its board is:
    // every block's corners, a coach's arch included. A dot keeps its own.
    const square =
        tokens.radius === 0 && tokens.radiusPhoto === 0
            ? `
            ${at} :is([data-site-section], [data-site-header], [data-site-footer]) [class*="rounded"]:not([class*="size-"]) {
                border-radius: 0;
            }`
            : "";
    // The board's tight leading is the display line's; a section heading
    // that wraps on a phone keeps a line of its own height.
    const type = `
            ${at} [data-site-section] :is(h1, h2) {
                font-weight: ${display.weight};${stretch}
                line-height: ${Math.max(display.leading, 1)};
                letter-spacing: ${display.tracking}em;${caps}
            }
            ${at} [data-site-section] h1 {
                line-height: ${display.leading};
            }${square}
            ${at} [data-site-section] h1:not(.sr-only) {
                font-size: clamp(2.75rem, ${phoneVw(display.heroPhone)}, ${px(display.heroSize)});
            }
            ${at} [data-site-section] h2 {
                font-size: clamp(2rem, ${phoneVw(display.sectionPhone)}, ${px(display.sectionSize)});
            }`;

    const button =
        hover.button === "invert"
            ? `
                ${at} [data-site-section] ${FILLED}:hover {
                    background-color: hsl(var(--site-fg));
                    border-color: hsl(var(--site-fg));
                    color: hsl(var(--site-bg));
                }`
            : `
                ${at} [data-site-section] ${BUTTON}:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 10px 24px -12px hsl(var(--site-fg) / 0.45);
                }`;
    const card =
        hover.card === "offset"
            ? `
                ${at} [data-site-section] ${CARD}:hover {
                    transform: translate(-4px, -4px);
                    box-shadow: 8px 8px 0 hsl(var(--site-fg));
                }`
            : hover.card === "lift"
              ? `
                ${at} [data-site-section] ${CARD}:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 18px 40px -20px hsl(var(--site-fg) / 0.5);
                }`
              : "";
    const zoom = hover.imageZoom
        ? `
                ${at} [data-site-section] :is(a, .overflow-hidden):hover ${IMAGE} {
                    transform: scale(1.04);
                }`
        : "";
    const underline = hover.underlineGrow
        ? `
            ${at} [data-site-section] ${LINK} {
                text-decoration-line: none;
                background: linear-gradient(currentColor, currentColor) 0 100% / 0 2px no-repeat;
            }
            ${at} [data-site-section] ${LINK}:hover {
                background-size: 100% 2px;
            }`
        : "";

    // Hover moves only for a pointer that hovers and a visitor who has
    // not asked for less; the button's colours change for everyone.
    const moves = `
            @media (hover: hover) and (prefers-reduced-motion: no-preference) {
                ${at} [data-site-section] :is(${BUTTON}, ${CARD}) {
                    transition: transform ${motion.base}ms var(--site-ease), box-shadow ${motion.base}ms var(--site-ease), background-color ${motion.base}ms var(--site-ease), color ${motion.base}ms var(--site-ease);
                }
                ${at} [data-site-section] ${IMAGE} {
                    transition: transform ${motion.slow}ms var(--site-ease);
                }
                ${at} [data-site-section] ${LINK} {
                    transition: background-size ${motion.slow}ms var(--site-ease);
                }${hover.button === "lift" ? button : ""}${card}${zoom}
            }${hover.button === "invert" ? button : ""}`;

    // The page's heading and its words and buttons rise into place as it
    // opens. Transforms only, so nothing is ever unseen while it waits, and
    // nothing is tied to the scroll (DEC-172 holds that for every look).
    const entrance = `
            @keyframes site-dress-rise {
                from {
                    transform: translateY(${px(motion.rise)});
                }
            }
            @media (prefers-reduced-motion: no-preference) {
                ${at} [data-site-section] h1:not(.sr-only) {
                    animation: site-dress-rise ${motion.ceiling}ms var(--site-ease) backwards;
                }
                ${at} [data-site-section]:has(h1:not(.sr-only)) :is(p, ${BUTTON}) {
                    animation: site-dress-rise ${motion.ceiling}ms var(--site-ease) ${motion.fast}ms backwards;
                }
            }`;

    // A band's links and marks read in the band's own text: an accent that
    // names its own text (Ironworks' lime) would sit unreadable on chalk.
    const bands = `
            ${at} [data-site-band="inverse"] {
                --site-accent-text: var(--site-band-paper);
            }
            ${at} [data-site-band="accent"] {
                --site-accent-text: var(--site-band-accent-fg);
            }`;

    return `${type}${bands}${underline}${moves}${entrance}`;
}

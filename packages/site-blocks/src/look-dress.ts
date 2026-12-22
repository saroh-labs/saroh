import type { GymLookId, SiteLookId } from "@saroh/block-contract";
import { isGymLook, LOOKS } from "@saroh/block-contract";

import { BUTTON, CARD, FILLED, IMAGE, LINK } from "./component-theme";
import { CLUB_CSS, clubChrome, clubRoot } from "./looks/club/styles";
import { FLOW_CSS, flowChrome, flowRoot } from "./looks/flow/styles";
import {
    IRONWORKS_CSS,
    ironworksChrome,
    ironworksRoot,
} from "./looks/ironworks/styles";
import { PULSE_CSS, pulseChrome, pulseRoot } from "./looks/pulse/styles";
import { RING_CSS, ringChrome, ringRoot } from "./looks/ring/styles";

/**
 * A band's colours, as a section marked with it takes them; also what a
 * gym look's alternating grounds write (`look-dress.ts`).
 */
export const BAND_TOKENS = {
    surface: `
                --site-bg: var(--site-band-card);
                --site-surface: var(--site-band-paper);`,
    inverse: `
                --site-bg: var(--site-band-ink);
                --site-surface: var(--site-band-ink);
                --site-fg: var(--site-band-paper);
                --site-body: var(--site-band-paper);
                --site-muted: var(--site-band-paper);
                --site-border: var(--site-band-paper);
                --site-accent: var(--site-band-paper);
                --site-accent-fg: var(--site-band-ink);
                --site-status: var(--site-band-status-inverse);
                --site-status-inverse: var(--site-band-status);`,
} as const;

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

    return `${type}${bands}${underline}${moves}${entrance}${boardRules(at, look)}`;
}

/** `clamp()` from a 390px phone's size up to the desk's. */
function boardSize(size: { phone: number; desk: number }, floor = 2): string {
    const vw = +((size.phone / 390) * 100).toFixed(2);
    return `clamp(${floor}rem, ${vw}vw, ${size.desk}px)`;
}

/**
 * The parts of a gym look's board that are layout, not type (DEC-317,
 * the 22 Dec review): the header's mark, menu and filled main button, the
 * first class free in two columns with a ticked list, the full-bleed
 * closing call, the footer's big mark, the numbers, coaches and quotes in
 * the display face, module page titles in it, and each look's photo
 * treatment. Found by the marks the blocks already write, so every word
 * stays the owner's and nothing changes for any other look.
 *
 * WORDS OVER A PHOTO READ AT 4.5:1. The hero's and the closing call's
 * wash is the hero's own ground, at least 72% where the words sit, which
 * holds the hero's ink at 4.5:1 over a white photo for every gym colourway
 * (`look-dress.test.tsx`).
 */
function boardRules(at: string, look: GymLookId): string {
    const look_ = LOOKS[look];
    const display = look_.display;
    if (!display) return "";
    const caps = look_.components.headings === "caps";
    const sec = "[data-site-section]";
    const face = `
                font-family: var(--site-font-heading);
                font-weight: ${display.weight};${
                    display.stretch === undefined
                        ? ""
                        : `
                font-stretch: ${display.stretch}%;`
                }
                letter-spacing: ${display.tracking}em;${
                    caps
                        ? `
                text-transform: uppercase;`
                        : ""
                }`;

    // The header and footer: the name as the board's mark, the menu in
    // the look's small type, never Live's pill band.
    const wordmark =
        display.wordmark.style === "spaced"
            ? `
                text-transform: uppercase;
                letter-spacing: 0.32em;
                font-weight: 500;`
            : display.wordmark.style === "italic"
              ? `
                font-style: italic;
                font-weight: 400;`
              : face;
    const chrome = `
            ${at} [data-site-header] [aria-label$=", home"] {${wordmark}
                line-height: 1;
            }
${
    display.wordmark.split
        ? `
            ${at} :is([data-site-header], [data-site-footer]) [data-site-wordmark-tag] {
                display: block;
                margin-top: 4px;
                font-family: var(--site-font-body);
                font-style: normal;
                font-stretch: 100%;
                font-size: 10px;
                font-weight: 700;
                letter-spacing: 0.24em;
                text-transform: uppercase;
            }`
        : ""
}
            ${at} [data-site-header] nav {
                background: transparent;
                gap: 28px;
            }
            ${at} [data-site-header] nav a {
                padding-inline: 0;
                background: transparent !important;
                color: hsl(var(--site-fg));
                font-size: ${display.wordmark.style === "spaced" ? "12px" : "15px"} !important;
                font-weight: ${caps ? 700 : 500} !important;${
                    caps || display.wordmark.style === "spaced"
                        ? `
                text-transform: uppercase;`
                        : ""
                }${
                    display.wordmark.style === "spaced"
                        ? `
                letter-spacing: 0.18em;`
                        : ""
                }
            }
            ${at} [data-site-header] nav a[aria-current="page"] {
                box-shadow: inset 0 -2px 0 hsl(var(--site-accent));
            }
            ${at} [data-site-footer] [data-site-footer-name] {${wordmark}
                font-size: ${display.wordmark.style === "spaced" ? "clamp(1.5rem, 6vw, 28px)" : boardSize({ phone: Math.round(display.sectionPhone * 0.8), desk: Math.round(display.sectionSize * 0.8) })};
                line-height: 0.9;
            }`;

    // Buttons: the board's small heavy capitals, or Club's spaced ones.
    const buttons =
        caps || display.wordmark.style === "spaced"
            ? `
            ${at} :is(${sec}, [data-site-header]) ${BUTTON} {
                text-transform: uppercase;
                font-weight: 800;
                font-size: 14px;
                letter-spacing: ${display.wordmark.style === "spaced" ? "0.16em" : "0.03em"};
            }`
            : "";

    // The first class free: the giant heading left, the words, a ticked
    // list and the button right, from 900px up; a ticked list everywhere.
    const first = `
            ${at} #first-class h2 {
                font-size: ${boardSize(display.first)};
            }
            ${at} #first-class ol {
                grid-template-columns: minmax(0, 1fr);
                gap: 0;
                margin-top: 28px;
                border-bottom: 1px solid hsl(var(--site-fg) / 0.35);
            }
${
    display.ticks
        ? `
            ${at} #first-class ol > li {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 14px 0;
                border-top: 1px solid hsl(var(--site-fg) / 0.35);
            }
            ${at} #first-class ol > li > span[aria-hidden] {
                display: none;
            }
            ${at} #first-class ol > li::before {
                content: "";
                flex: none;
                width: 16px;
                height: 16px;
                background: currentColor;
                -webkit-mask: ${TICK} center / contain no-repeat;
                mask: ${TICK} center / contain no-repeat;
            }
            ${at} #first-class ol > li > h3 {
                margin: 0;
                font-family: var(--site-font-body);
                font-size: 15px;
                font-weight: 600;
            }`
        : `
            ${at} #first-class ol > li {
                display: grid;
                grid-template-columns: 40px minmax(0, 1fr);
                align-items: baseline;
                padding: 16px 0;
            }
            ${at} #first-class ol > li > span[aria-hidden] {
                font-size: 28px;
            }
            ${at} #first-class ol > li > h3 {
                margin: 0;
            }`
}
            @media (min-width: 900px) {
                ${at} #first-class > section {
                    display: grid;
                    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
                    column-gap: 64px;
                    align-items: center;
                }
                ${at} #first-class > section > div:first-child,
                ${at} #first-class > section > div:first-child > div {
                    display: contents;
                }
                ${at} #first-class h2 {
                    grid-column: 1;
                    grid-row: 1 / span 3;
                    margin: 0;
                }
                ${at} #first-class > section > div:first-child p,
                ${at} #first-class ol,
                ${at} #first-class > section > div:last-child {
                    grid-column: 2;
                }
                ${at} #first-class > section > div:last-child {
                    margin-top: 28px;
                }
            }`;

    // The closing call: full bleed, the photo under the hero's own wash,
    // the giant headline over it.
    const closing = `
            ${at} [data-cta-layout="photo"] {
                max-width: none;
                padding: 0;
            }
            ${at} [data-cta-layout="photo"] > div {
                position: relative;
                isolation: isolate;
                display: grid;
                min-height: min(80vh, 720px);
                border: 0;
                border-radius: 0;
                background: hsl(var(--site-hero-bg));
                color: hsl(var(--site-hero-fg));
                --site-fg: var(--site-hero-fg);
                --site-body: var(--site-hero-fg);
            }
            ${at} [data-cta-layout="photo"] > div > img {
                position: absolute;
                inset: 0;
                z-index: -2;
                height: 100%;
                min-height: 0;
                aspect-ratio: auto;
            }
            ${at} [data-cta-layout="photo"] > div::after {
                content: "";
                position: absolute;
                inset: 0;
                z-index: -1;
                background: linear-gradient(to top, hsl(var(--site-hero-bg) / 0.92), hsl(var(--site-hero-bg) / 0.8) 60%, hsl(var(--site-hero-bg) / 0.72));
            }
            ${at} [data-cta-layout="photo"] > div > div {
                justify-content: flex-end;
                width: 100%;
                max-width: var(--site-content-width, 1280px);
                margin-inline: auto;
                padding: calc(var(--site-section-padding) * 1.5) var(--site-page-margin);
            }
            ${at} [data-cta-layout="photo"] h2 {
                font-size: ${boardSize(display.closing)};
                line-height: ${display.leading};
                max-width: 14ch;
            }`;

    // The hero: the wash is at least 72% where the words sit.
    const pulse = look === "pulse";
    const hero = `
            ${at} [data-hero-look="fullBleed"] > div > div {
                max-width: min(100%, 56rem);
            }
            ${at} [data-hero-look="fullBleed"] > div > div > p {
                max-width: 46ch;
            }
            ${at} [data-hero-look="fullBleed"] > span[aria-hidden] {
                background-image: linear-gradient(to top, hsl(var(--site-hero-bg) / 0.92), hsl(var(--site-hero-bg) / 0.78) 55%, hsl(var(--site-hero-bg) / ${pulse ? "0.6), hsl(var(--site-accent) / 0.55)" : "0.45)"});
            }${
                pulse
                    ? `
            @media (min-width: 900px) {
                ${at} [data-hero-look="fullBleed"] > span[aria-hidden] {
                    background-image: linear-gradient(to right, hsl(var(--site-hero-bg) / 0.92), hsl(var(--site-hero-bg) / 0.85) 65%, hsl(var(--site-accent) / 0.6));
                }
            }`
                    : ""
            }`;

    // The numbers, the coaches and the members' words in the display face.
    const faces = `
            ${at} [data-features-band] ul {
                column-gap: 24px;
            }
            ${at} [data-features-band] h3 {${face}
                font-size: clamp(3rem, ${+((display.numbers.phone / 390) * 100).toFixed(2)}vw, min(${display.numbers.desk}px, 9.5vw));
                line-height: 0.9;
                overflow-wrap: break-word;
            }
            ${at} #coaches li h3 {${face}
                font-size: ${boardSize({ phone: 32, desk: Math.round(display.sectionSize * 0.55) })};
                line-height: 0.95;
            }
            ${at} #coaches li {
                overflow: hidden;
            }
            ${at} :is([data-services-photo-cards] h3, [data-person-roster] h3 button, [data-timetable-days] [data-row-class]) {${face}
                line-height: 0.95;
            }
            ${at} [data-person-roster] h3 button {
                font-size: ${boardSize({ phone: 34, desk: Math.round(display.sectionSize * 0.5) })};
            }
            ${at} [data-testimonials-lead] > div > figure:first-child blockquote {${face}
                line-height: ${Math.max(display.leading, 1)};
                font-size: ${boardSize({ phone: 32, desk: Math.round(display.sectionSize * 0.55) })};
            }
            ${at} h1:not([data-site-section] h1):not(.sr-only) {${face}
                font-size: ${boardSize({ phone: display.sectionPhone, desk: display.sectionSize })};
                line-height: ${display.leading};
            }
            @media (hover: hover) and (prefers-reduced-motion: no-preference) {
                ${at} #coaches li img {
                    transition: transform ${look_.motion.slow}ms var(--site-ease);
                }
                ${at} #coaches li:hover img {
                    transform: scale(1.04);
                }
            }`;

    // Ironworks' photos are black and white, as its board's briefs say.
    const photos =
        look === "ironworks"
            ? `
            ${at} ${sec} img {
                filter: grayscale(1) contrast(1.05);
            }`
            : "";

    // Ring's day tabs are circles, as its board draws them: 64px in a row
    // that scrolls on a phone, 112px from 700px up.
    const dayTabs =
        look === "ring"
            ? `
            ${at} [data-timetable-days] [role="tablist"] {
                display: flex;
                gap: 8px;
                overflow-x: auto;
                /* Room for a tab's focus ring, which the scroll would clip. */
                margin: -4px;
                padding: 4px;
            }
            ${at} [data-timetable-days] [data-day-tab] {
                flex: none;
                width: 64px;
                aspect-ratio: 1;
                min-height: 0;
                padding: 0;
                border-radius: 999px;
                flex-direction: column;
                gap: 2px;
            }
            @media (min-width: 700px) {
                ${at} [data-timetable-days] [role="tablist"] {
                    flex-wrap: wrap;
                }
                ${at} [data-timetable-days] [data-day-tab] {
                    width: 112px;
                }
                ${at} [data-timetable-days] [data-day-tab] > span:last-child {
                    font-size: 44px;
                }
            }`
            : "";

    // The board's bands: after the full-bleed hero, every second section
    // on the band, counted over the sections that draw something. One
    // that names its own band keeps it.
    const g = display.grounds;
    // A section hidden on a phone (`hideOn`, `max-sm:hidden`) draws
    // nothing there, so below Tailwind's `sm` the bands count without it;
    // counted with it, every band after it flipped on a phone alone.
    const banded = (shown: string) =>
        g
            ? `[data-site-first-hero] ~ [data-site-section]:not([data-site-band])${shown}:nth-child(${g.from} of [data-site-section]:not(:empty)${shown})`
            : "";
    const perWidth = (rules: (band: string) => string) => `
            @media (width >= 40rem) {${rules(banded(""))}
            }
            @media (width < 40rem) {${rules(banded(":not(.max-sm\\:hidden)"))}
            }`;
    const grounds = g
        ? perWidth(
              (band) => `
            ${at} ${band} {${BAND_TOKENS[g.band]}${
                g.band === "inverse"
                    ? `
                --site-accent-text: var(--site-band-paper);`
                    : ""
            }${
                look === "ironworks"
                    ? `
                --iw-g: 1;`
                    : ""
            }
                background-color: hsl(var(--site-bg));
                color: hsl(var(--site-body));
            }`,
          )
        : "";

    // A light band on a dark gym page keeps the look's bright accent, as
    // the boards draw it (Ironworks' lime, Ring's red, on the chalk): the
    // fill and its words are the palette's checked pair, links and marks
    // stay the band's ink (`--site-accent-text`). A button's accent focus
    // ring would vanish into a lime fill on chalk, so there it is the ink;
    // Ironworks' board also edges its lime fill in the ink there.
    const keepAccent =
        g?.band === "inverse"
            ? perWidth(
                  (band) => `
            ${at} :is([data-site-band="inverse"], ${band}) {
                --site-accent: var(--site-band-accent);
                --site-accent-fg: var(--site-band-accent-fg);
            }
            ${at} :is([data-site-band="inverse"], ${band}) :is(a, button):focus-visible {
                --tw-ring-color: hsl(var(--site-fg));
            }${
                look === "ironworks"
                    ? `
            ${at} :is([data-site-band="inverse"], ${band}) ${FILLED}:not(:focus-visible) {
                box-shadow: inset 0 0 0 2px hsl(var(--site-fg));
            }`
                    : ""
            }`,
              )
            : "";

    // A heading's starred words (`lib/emphasis.tsx`): the stars hidden,
    // the words set as the board sets them.
    const em =
        display.emphasis === "outline"
            ? `
                font-style: normal;
                color: transparent;
                -webkit-text-stroke: max(1.5px, 0.03em) hsl(var(--site-fg));`
            : display.emphasis === "accent"
              ? `
                font-style: italic;
                color: hsl(var(--site-accent-text));`
              : `
                font-style: italic;`;
    const emphasis = `
            ${at} [data-site-em-mark] {
                display: none;
            }
            ${at} em[data-site-em] {${em}
            }
            ${at} :is([data-hero-look], [data-cta-layout="photo"]) em[data-site-em] {
                color: inherit;
            }${
                display.emphasis === "outline"
                    ? `
            ${at} [data-hero-look] em[data-site-em] {
                color: hsl(var(--site-accent));
                -webkit-text-stroke: 0;
            }
            @media (forced-colors: active) {
                ${at} em[data-site-em] {
                    color: CanvasText;
                    -webkit-text-stroke: 0;
                }
            }`
                    : ""
            }`;

    // Ring's numbers, outlined in the ink.
    const numbers = display.outlineNumbers
        ? `
            ${at} [data-features-band] h3 {
                color: transparent;
                -webkit-text-stroke: max(1.5px, 0.02em) hsl(var(--site-fg));
            }
            @media (forced-colors: active) {
                ${at} [data-features-band] h3 {
                    color: CanvasText;
                    -webkit-text-stroke: 0;
                }
            }`
        : "";

    // Ironworks draws its own sections (`looks/ironworks`): their sheet,
    // and the palette taken at the root for them.
    const iron = look === "ironworks";
    // Flow's too (`looks/flow`); the house's pieces inside its ink
    // batches (an opened batch, a sheet) read the inverse band there.
    const flow = look === "flow";
    // Club draws its own too (`looks/club`).
    const club = look === "club";
    const own = iron
        ? `${ironworksRoot(at)}${ironworksChrome(at)}${IRONWORKS_CSS}`
        : flow
          ? `${flowRoot(at)}${flowChrome(at)}
            ${at} .fl.fl-batches {${BAND_TOKENS.inverse}
            }${FLOW_CSS}`
          : club
            ? `${clubRoot(at)}${clubChrome(at)}${CLUB_CSS}`
            : "";
    // Its own sections replace the house blocks these dress (the first
    // class, the closing photo, the hero, the photos' filter).
    const house =
        iron || flow || club || look === "ring" || look === "pulse"
            ? ""
            : `${first}${closing}${hero}${photos}`;
    // Ring draws its own sections too (`looks/ring`), after everything.
    const ring =
        look === "ring" ? `${ringRoot(at)}${ringChrome(at)}${RING_CSS}` : "";
    // And Pulse (`looks/pulse`).
    const pulseOwn =
        look === "pulse"
            ? `${pulseRoot(at)}${pulseChrome(at)}${PULSE_CSS}`
            : "";

    return `${chrome}${buttons}${house}${faces}${dayTabs}${grounds}${keepAccent}${emphasis}${numbers}${own}${ring}${pulseOwn}`;
}

/** A tick, as a mask the list's text colour fills. */
const TICK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 12.5l5 5L20 6.5'/%3E%3C/svg%3E")`;

import type { CSSProperties } from "react";

import type {
    BoxStyle,
    ElementTextStyle,
    LookId,
    SiteFontFace,
    SiteFontPair,
    TextRole,
    TextSizeStep,
    TextStyles,
} from "@saroh/block-contract";
import {
    COLOUR_ROLES,
    COMPONENT_VALUES,
    findFontFamily,
    FONT_PAIRS,
    fontStack,
    hexToHslTriple,
    normalizeHex,
    TEXT_ROLES,
} from "@saroh/block-contract";

import { BUTTON, spacingRule } from "./component-theme";
import { colourPair } from "./element-theme";

/**
 * Text and box styles as CSS (DEC-295, plan U2 KTD-2/KTD-4): one token
 * cascade, site › section › element, closest wins.
 *
 * - Site: `SiteTheme` writes the site's values as variables on its root
 *   and the rules that read them inside every section.
 * - Section: the section's sheet (`PageSections`) writes its own values
 *   as the same variables on its wrapper, so every rule (the site's
 *   included) reads the section's where it set one.
 * - Element: `field-styles.tsx` draws one field's style inline on the
 *   element itself (`elementTextStyle`).
 *
 * The blocks are not re-classed (as `component-theme.ts`): each kind of
 * text is found by what every block already writes ({@link TEXT_SELECTORS}),
 * the one place a block's words meet the cascade. A level that sets
 * nothing writes nothing, so a page nobody restyled is byte for byte what
 * it was (R6). Every value written comes from a table here, a bounded
 * number or a checked hex or family, never from the publication as text.
 */

/**
 * Where each kind of text is, inside a section: its heading (every
 * section title is an `h1`/`h2` or marked `data-site-title`), its body
 * copy, its small labels (an eyebrow, an uppercase line) and its buttons.
 * `blocks-read-tokens.test.ts` holds every block's heading to it.
 */
export const TEXT_SELECTORS: Record<TextRole, string> = {
    heading: ":is(h1, h2, [data-site-title])",
    body: ':is(p, li, dd, blockquote):not([data-site-title], [data-site-eyebrow], [class~="uppercase"])',
    label: ':is([data-site-eyebrow], [class~="uppercase"]):not(h1, h2, h3, a, button)',
    button: BUTTON,
};

/** Size steps on the type scale, in px: `2xl` is a section heading's 46. */
export const TEXT_SIZE_STEP_PX: Record<TextSizeStep, number> = {
    xs: 12,
    s: 14,
    m: 17,
    l: 22,
    xl: 30,
    "2xl": 46,
    "3xl": 64,
};

/** The widths a fluid size runs between: a 320px phone to a 1280px desk. */
const PHONE = 320;
const DESK = 1280;

/**
 * A size on a 320px phone (KTD-2): small sizes as set, larger ones three
 * quarters, never past 40px (a ten-letter word still fits the screen) nor
 * under 12px.
 */
export function phoneTextPx(px: number): number {
    if (px <= 20) return Math.max(12, px);
    return Math.min(40, Math.max(20, Math.round(px * 0.75)));
}

/** Padding or a margin on a phone: half, from 32px up. */
export function phoneSpacePx(px: number): number {
    return px <= 32 ? px : Math.max(32, Math.round(px * 0.5));
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** The line from (320, phone) to (1280, desk): its px and vw. */
function slope(desk: number, phone: number): { base: number; vw: number } {
    const vw = ((desk - phone) / (DESK - PHONE)) * 100;
    return { base: round(phone - (vw * PHONE) / 100), vw: round(vw) };
}

/** `desk` px at a desk, shrinking to `phone` px at 320px: a `clamp()`. */
export function fluid(desk: number, phone: number): string {
    if (phone >= desk) return `${desk}px`;
    const { base, vw } = slope(desk, phone);
    return `clamp(${phone}px, calc(${base}px + ${vw}vw), ${desk}px)`;
}

/** What {@link fluid} draws at `width` px wide, for the tests. */
export function fluidAt(desk: number, phone: number, width: number): number {
    if (phone >= desk) return desk;
    const { base, vw } = slope(desk, phone);
    return Math.min(desk, Math.max(phone, base + (vw * width) / 100));
}

/** A size step or custom px as CSS, fluid on a phone. */
export function textSize(size: TextSizeStep | number): string {
    const px = typeof size === "number" ? size : TEXT_SIZE_STEP_PX[size];
    return fluid(px, phoneTextPx(px));
}

/** A spacing step or custom px as px: a step scales the site's 52px. */
function spacePx(space: string | number): number {
    if (typeof space === "number") return space;
    const factor =
        COMPONENT_VALUES.spacing[
            space as keyof typeof COMPONENT_VALUES.spacing
        ];
    return Math.round(52 * factor);
}

/** A family's face in the curated pairs, for its fallback stack. */
function faceOf(family: string): SiteFontFace | undefined {
    for (const pair of FONT_PAIRS as readonly SiteFontPair[]) {
        for (const face of [pair.heading, pair.body, pair.mono]) {
            if (face?.family === family) return face;
        }
    }
    return undefined;
}

/** The registered CSS family of a face an app has loaded, if any. */
export type LoadedFamily = (face: SiteFontFace) => string | undefined;

/**
 * A family as a `font-family` stack with its pair's fallback, or null for
 * one the site may not set. Only listed families are written (U3 widens
 * the list), and only plain names, as this goes into a stylesheet.
 */
export function familyStack(
    family: string,
    loaded?: LoadedFamily,
): string | null {
    if (!findFontFamily(family) || !/^[A-Za-z0-9 ]{1,60}$/.test(family)) {
        return null;
    }
    const face = faceOf(family);
    // shortcut: a listed family outside the pairs (U3's catalogue) falls
    // back to a sans stack until U3 records each family's category.
    return face
        ? fontStack(face, loaded?.(face))
        : `"${family}", ui-sans-serif, system-ui, sans-serif`;
}

const CASE: Record<string, string> = {
    none: "none",
    upper: "uppercase",
    lower: "lowercase",
    title: "capitalize",
};
const TRACKING: Record<string, string> = {
    tight: "-0.02em",
    normal: "0em",
    wide: "0.04em",
    wider: "0.12em",
};

/** A text style's CSS declarations, `[property, value]`, set keys only. */
export function textDeclarations(
    style: ElementTextStyle,
    loaded?: LoadedFamily,
): [string, string][] {
    const out: [string, string][] = [];
    const family = style.family ? familyStack(style.family, loaded) : null;
    if (family) out.push(["font-family", family]);
    if (style.size !== undefined) out.push(["font-size", textSize(style.size)]);
    if (style.weight !== undefined) {
        out.push(["font-weight", String(style.weight)]);
    }
    if (style.italic !== undefined) {
        out.push(["font-style", style.italic ? "italic" : "normal"]);
    }
    if (style.underline !== undefined) {
        out.push([
            "text-decoration-line",
            style.underline ? "underline" : "none",
        ]);
    }
    if (style.case) out.push(["text-transform", CASE[style.case]]);
    if (style.tracking) out.push(["letter-spacing", TRACKING[style.tracking]]);
    const colour = style.colour ? colourPair(style.colour) : null;
    if (colour) out.push(["color", colour.fill]);
    const ground = style.background ? colourPair(style.background) : null;
    if (ground) out.push(["background-color", ground.fill]);
    return out;
}

/** The variable a role's property is carried in, at every level. */
function variableOf(role: TextRole, property: string): string {
    // The pair's own variables, so every `font-site-heading`/`-body` follows.
    if (property === "font-family" && role === "heading") {
        return "--site-font-heading";
    }
    if (property === "font-family" && role === "body")
        return "--site-font-body";
    return `--site-text-${role}-${property}`;
}

/** A colour as an HSL triple or the role's variable, for `--site-fg`. */
function colourTriple(colour: string): string | null {
    if ((COLOUR_ROLES as readonly string[]).includes(colour)) {
        return colour === "rule"
            ? "var(--site-rule, var(--site-border))"
            : `var(--site-${colour})`;
    }
    const hex = normalizeHex(colour);
    return hex ? hexToHslTriple(hex) : null;
}

const block = (selector: string, lines: string[]) =>
    lines.length > 0
        ? `
            ${selector} {
                ${lines.join("\n                ")}
            }`
        : "";

/** What a level's rules need beyond its styles. */
export interface LevelContext {
    look: LookId | undefined;
    /** The publication's variables, for Classic's own spacing. */
    variables?: Readonly<Record<string, string>> | null;
    loaded?: LoadedFamily;
}

/**
 * One level's text and box as rules. `scope` holds the level's variables
 * (the site's root, or a section's wrapper); `sections` is every section
 * wrapper the level reaches, the text rules reading the variables inside
 * them. A section passes its wrapper as both, more specific than the
 * site's, so its box wins where both set one.
 */
export function levelTextRules(
    scope: string,
    sections: string,
    level: { text?: TextStyles; box?: BoxStyle },
    ctx: LevelContext,
): string {
    let css = "";
    const vars: string[] = [];
    for (const role of TEXT_ROLES) {
        const style = level.text?.[role];
        if (!style) continue;
        const reads: string[] = [];
        for (const [property, value] of textDeclarations(style, ctx.loaded)) {
            const name = variableOf(role, property);
            vars.push(`${name}: ${value};`);
            reads.push(`${property}: var(${name});`);
            // Body words in no `p` inherit the section's family.
            if (role === "body" && property === "font-family") {
                css += block(sections, [`font-family: var(${name});`]);
            }
        }
        css += block(`${sections} ${TEXT_SELECTORS[role]}`, reads);
    }
    const box = level.box;
    const own: string[] = [];
    const ink = box?.colour ? colourTriple(box.colour) : null;
    if (ink) {
        // `fg` is the words' own colour already: no self-reference.
        if (box?.colour !== "fg") own.push(`--site-fg: ${ink};`);
        own.push(`--site-body: ${ink};`, `color: hsl(${ink});`);
    }
    const ground = box?.background ? colourPair(box.background) : null;
    if (ground) own.push(`background-color: ${ground.fill};`);
    if (box?.margin !== undefined) {
        const px = spacePx(box.margin);
        own.push(`margin-block: ${fluid(px, phoneSpacePx(px))};`);
    }
    if (typeof box?.padding === "number") {
        own.push(
            `--site-section-padding: ${fluid(box.padding, phoneSpacePx(box.padding))};`,
        );
    } else if (box?.padding !== undefined) {
        css += spacingRule(
            sections,
            ctx.look,
            ctx.variables,
            box.padding as keyof typeof COMPONENT_VALUES.spacing,
        );
    }
    return block(scope, vars) + css + block(sections, own);
}

/**
 * One element's style as its inline style (DEC-295): the closest level,
 * so it beats the section's and the site's rules. Undefined for none, so
 * an element nobody styled gets no `style` attribute.
 */
export function elementTextStyle(
    style: ElementTextStyle | undefined,
): CSSProperties | undefined {
    if (!style) return undefined;
    const entries = textDeclarations(style).map(([property, value]) => [
        property.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()),
        value,
    ]);
    return entries.length > 0
        ? (Object.fromEntries(entries) as CSSProperties)
        : undefined;
}

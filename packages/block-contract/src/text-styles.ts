import { z } from "zod";

import { COMPONENT_STYLE_OPTIONS } from "./component-styles";
import type { ColourRole } from "./element-styles";
import { sectionElementStylesShape, styleColourSchema } from "./element-styles";
import type { SiteFontFace } from "./fonts";
import { FONT_PAIRS } from "./fonts";
import {
    contrastRatio,
    mixHex,
    normalizeHex,
    PALETTE_MIN_CONTRAST,
} from "./palette";

/**
 * Text and box styles at three levels (DEC-295, plan U1 KTD-1..3), closest
 * wins: one element › one section › the whole site.
 *
 * - Site: `SiteStyle.text` (heading, body, label, button) and `SiteStyle.box`.
 * - Section: `frame.styles.text` / `frame.styles.box`, beside button, card
 *   and image (`element-styles.ts`).
 * - Element: `content.fieldStyles`, keyed by the field's path in the
 *   content (`heading`, `items[2].quote`), so no block schema changes per
 *   field (the reasoning `section-frame.ts` records).
 *
 * Every value is a curated step or a bounded custom number, never free CSS.
 * Every key is ABSENT until set, so a page nobody restyled is byte for
 * byte what it was. A colour is a palette role or `#RRGGBB`; a text colour
 * that does not read at 4.5:1 on its background is refused, naming the
 * nearest shade that does (DEC-254's rule, extended to text).
 */

/** Size steps; the renderer maps them onto the type scale (U2). */
export const TEXT_SIZE_STEPS = [
    "xs",
    "s",
    "m",
    "l",
    "xl",
    "2xl",
    "3xl",
] as const;
export type TextSizeStep = (typeof TEXT_SIZE_STEPS)[number];
/** A custom size, in px: never below 12, never a wall of type. */
export const TEXT_SIZE_PX = { min: 12, max: 120 } as const;

export const TEXT_WEIGHTS = [300, 400, 500, 600, 700, 800] as const;
export type TextWeight = (typeof TEXT_WEIGHTS)[number];

export const TEXT_CASES = ["none", "upper", "lower", "title"] as const;
export const TEXT_TRACKING = ["tight", "normal", "wide", "wider"] as const;

/** Spacing steps are the site's own (`spacing`); custom is px. */
export const SPACE_STEPS = COMPONENT_STYLE_OPTIONS.spacing;
export const SPACE_PX = { min: 0, max: 240 } as const;

/** The kinds of text a site or a section styles. */
export const TEXT_ROLES = ["heading", "body", "label", "button"] as const;
export type TextRole = (typeof TEXT_ROLES)[number];

// ---------------------------------------------------------------------------
// Font families
// ---------------------------------------------------------------------------

/** A family a site may set, and its weights (empty: every weight). */
export interface FontFamilyEntry {
    family: string;
    weights: readonly number[];
}

/** The families the font pairs load today, weights merged per family. */
export const PAIR_FONT_FAMILIES: readonly FontFamilyEntry[] = (() => {
    const byFamily: Partial<Record<string, number[] | null>> = {};
    const faces: SiteFontFace[] = FONT_PAIRS.flatMap((pair) =>
        [
            pair.heading,
            pair.body,
            "mono" in pair ? pair.mono : undefined,
        ].filter((f): f is SiteFontFace => f !== undefined),
    );
    for (const face of faces) {
        if (face.family === null) continue;
        const had = byFamily[face.family];
        // An empty list is a variable font's full range: it wins.
        byFamily[face.family] =
            had === null || face.weights.length === 0
                ? null
                : (had ?? [])
                      .concat(face.weights.filter((w) => !had?.includes(w)))
                      .sort((a, b) => a - b);
    }
    return Object.keys(byFamily).map((family) => ({
        family,
        weights: byFamily[family] ?? [],
    }));
})();

/**
 * The families a site may set: the pairs' until the Google Fonts catalogue
 * is registered ({@link registerFontFamilies}), the pairs' and every
 * catalogue family after. The API registers it at boot and the editor when
 * its font picker loads it; the renderer never loads the catalogue (a
 * publication carries its families' files instead).
 */
let knownFamilies: readonly FontFamilyEntry[] = PAIR_FONT_FAMILIES;

/** Add the Google Fonts catalogue's families to the ones a site may set. */
export function registerFontFamilies(
    families: readonly FontFamilyEntry[],
): void {
    const pairs = new Set(PAIR_FONT_FAMILIES.map((f) => f.family));
    knownFamilies = [
        ...PAIR_FONT_FAMILIES,
        ...families.filter((f) => !pairs.has(f.family)),
    ];
}

/**
 * The family as listed, or undefined. The one seam for which families a
 * site may set: by default every registered family.
 */
export function findFontFamily(
    family: unknown,
    families: readonly FontFamilyEntry[] = knownFamilies,
): FontFamilyEntry | undefined {
    return typeof family === "string"
        ? families.find((f) => f.family === family)
        : undefined;
}

export function isKnownFontFamily(
    family: unknown,
    families: readonly FontFamilyEntry[] = knownFamilies,
): boolean {
    return findFontFamily(family, families) !== undefined;
}

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const isIn =
    <T>(list: readonly T[]) =>
    (v: unknown) =>
        list.includes(v as T);
const isIntIn = (v: unknown, min: number, max: number) =>
    typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** A value from a list or a check, refused with one plain sentence. */
const pick = <T>(test: (v: unknown) => boolean, message: string) =>
    z.custom<T>(test, { error: message });

// A role or #RRGGBB, as a button's colour is (DEC-254).
const colour = styleColourSchema;
const space = pick<(typeof SPACE_STEPS)[number] | number>(
    (v) => isIn(SPACE_STEPS)(v) || isIntIn(v, SPACE_PX.min, SPACE_PX.max),
    `Spacing is one of the steps, or ${SPACE_PX.min}px to ${SPACE_PX.max}px`,
);

const textStyleShape = {
    family: pick<string>(
        (v) => isKnownFontFamily(v),
        "Choose one of the fonts offered",
    ).optional(),
    size: pick<TextSizeStep | number>(
        (v) =>
            isIn(TEXT_SIZE_STEPS)(v) ||
            isIntIn(v, TEXT_SIZE_PX.min, TEXT_SIZE_PX.max),
        `A text size is one of the steps, or ${TEXT_SIZE_PX.min}px to ${TEXT_SIZE_PX.max}px`,
    ).optional(),
    weight: pick<TextWeight>(
        isIn(TEXT_WEIGHTS),
        "A weight is 300 to 800, in steps of 100",
    ).optional(),
    italic: z.boolean().optional(),
    underline: z.boolean().optional(),
    case: pick<(typeof TEXT_CASES)[number]>(
        isIn(TEXT_CASES),
        "Choose one of the letter case options",
    ).optional(),
    tracking: pick<(typeof TEXT_TRACKING)[number]>(
        isIn(TEXT_TRACKING),
        "Choose one of the letter spacing options",
    ).optional(),
    colour: colour.optional(),
};

interface TextStyleFields {
    family?: string;
    weight?: TextWeight;
}

/** A weight the chosen family lacks is refused, naming the nearest. */
function weightFits(style: TextStyleFields, ctx: z.RefinementCtx): void {
    if (style.weight === undefined || style.family === undefined) return;
    const problem = weightProblem(style.family, style.weight);
    if (problem) {
        ctx.addIssue({ code: "custom", path: ["weight"], message: problem });
    }
}

/** Why a family can't be set in this weight, or null when it can. */
export function weightProblem(
    family: string,
    weight: number,
    families: readonly FontFamilyEntry[] = knownFamilies,
): string | null {
    const weights = findFontFamily(family, families)?.weights ?? [];
    if (weights.length === 0 || weights.includes(weight)) return null;
    const nearest = weights.reduce((a, b) =>
        Math.abs(b - weight) < Math.abs(a - weight) ? b : a,
    );
    return `${family} comes in ${weights.join(", ")}; the nearest is ${nearest}`;
}

export const textStyleSchema = z
    .object(textStyleShape)
    .strict()
    .superRefine(weightFits);
export type TextStyle = z.infer<typeof textStyleSchema>;

/** A site's or a section's text, by kind. */
export const textStylesSchema = z
    .object({
        heading: textStyleSchema.optional(),
        body: textStyleSchema.optional(),
        label: textStyleSchema.optional(),
        button: textStyleSchema.optional(),
    })
    .strict();
export type TextStyles = z.infer<typeof textStylesSchema>;

/**
 * A site's or a section's box: its ground, the colour its words take, and
 * its padding and margins (top and bottom, scaled down on a phone by U2).
 */
export const boxStyleSchema = z
    .object({
        background: colour.optional(),
        colour: colour.optional(),
        padding: space.optional(),
        margin: space.optional(),
    })
    .strict();
export type BoxStyle = z.infer<typeof boxStyleSchema>;

/** One element's style: its text, and a ground of its own. */
export const elementTextStyleSchema = z
    .object({ ...textStyleShape, background: colour.optional() })
    .strict()
    .superRefine(weightFits);
export type ElementTextStyle = z.infer<typeof elementTextStyleSchema>;

// ---------------------------------------------------------------------------
// Readability
// ---------------------------------------------------------------------------

/** What a role or a hex resolves to: a site passes its palette. */
export interface StyleGround {
    /** The ground words sit on when no level above sets one, `#RRGGBB`. */
    ground?: string;
    /** Each role's colour, so a role can be checked against a custom ground. */
    palette?: Partial<Record<ColourRole, string>>;
}

export interface StyleProblem {
    field: string;
    message: string;
}

function resolve(
    value: string | undefined,
    palette: StyleGround["palette"],
): string | undefined {
    if (value === undefined) return undefined;
    return (
        normalizeHex(value) ??
        (palette ? normalizeHex(palette[value as ColourRole]) : null) ??
        undefined
    );
}

/** The shade of `hex` nearest to it whose words read on `ground`. */
export function nearestReadableShade(hex: string, ground: string): string {
    for (let i = 1; i <= 50; i++) {
        for (const toward of ["#000000", "#FFFFFF"]) {
            const shade = mixHex(hex, toward, i / 50);
            if (contrastRatio(shade, ground) >= PALETTE_MIN_CONTRAST) {
                return shade;
            }
        }
    }
    return contrastRatio("#000000", ground) >= contrastRatio("#FFFFFF", ground)
        ? "#000000"
        : "#FFFFFF";
}

/**
 * Why words in `colour` can't sit on `ground`, or null when they read (or
 * either is a role this level can't resolve: a role on a band is recoloured
 * with the band, and the palette holds its pairs to 4.5:1 already).
 */
export function textColourProblem(
    colour: string | undefined,
    background: string | undefined,
    context: StyleGround = {},
): string | null {
    const words = resolve(colour, context.palette);
    const ground = resolve(background, context.palette) ?? context.ground;
    if (!words || !ground) return null;
    if (contrastRatio(words, ground) >= PALETTE_MIN_CONTRAST) return null;
    return `This text colour is hard to read on its background; the nearest that reads is ${nearestReadableShade(words, ground)}`;
}

/** Each text colour of one level, checked on that level's ground. */
export function levelReadability(
    level: { text?: TextStyles; box?: BoxStyle },
    context: StyleGround = {},
): StyleProblem[] {
    const problems: StyleProblem[] = [];
    const background = level.box?.background;
    const check = (field: string, value: string | undefined) => {
        const message = textColourProblem(value, background, context);
        if (message) problems.push({ field, message });
    };
    check("box.colour", level.box?.colour);
    for (const role of TEXT_ROLES) {
        check(`text.${role}.colour`, level.text?.[role]?.colour);
    }
    return problems;
}

function issueField(path: readonly PropertyKey[]): string {
    return path.map(String).join(".");
}

/** A level's text and box as stored: refused with every field named. */
export type LevelStyleResult =
    | { ok: true; text?: TextStyles; box?: BoxStyle }
    | { ok: false; problems: StyleProblem[] };

/**
 * A site's `text` and `box`, as the API saves them. Null or `{}` is no key
 * at all, so an untouched style stays byte for byte; `context` is the
 * site's own page ground and palette.
 */
export function parseLevelStyles(
    input: { text?: unknown; box?: unknown },
    context: StyleGround = {},
): LevelStyleResult {
    const problems: StyleProblem[] = [];
    const out: { text?: TextStyles; box?: BoxStyle } = {};
    const read = <T extends object>(
        key: "text" | "box",
        schema: z.ZodType<T>,
    ): T | undefined => {
        const value = input[key];
        if (value === undefined || value === null) return undefined;
        const parsed = schema.safeParse(value);
        if (!parsed.success) {
            for (const issue of parsed.error.issues) {
                problems.push({
                    field: issueField([key, ...issue.path]),
                    message: issue.message,
                });
            }
            return undefined;
        }
        return Object.keys(parsed.data).length > 0 ? parsed.data : undefined;
    };
    const text = read("text", textStylesSchema);
    const box = read("box", boxStyleSchema);
    if (text) out.text = pruneEmpty(text);
    if (box) out.box = box;
    problems.push(...levelReadability(out, context));
    return problems.length > 0 ? { ok: false, problems } : { ok: true, ...out };
}

/** Text roles with nothing set are not stored. */
function pruneEmpty(text: TextStyles): TextStyles {
    return Object.fromEntries(
        Object.entries(text).filter(([, v]) => Object.keys(v).length > 0),
    );
}

// ---------------------------------------------------------------------------
// Section styles: `frame.styles`
// ---------------------------------------------------------------------------

/**
 * A section's styles, in `frame.styles`: its buttons', cards' and photos'
 * (DEC-253, `element-styles.ts`), and its text and box (DEC-295), each
 * text colour checked on the section's own ground.
 */
export const sectionStylesSchema = z
    .object({
        ...sectionElementStylesShape,
        text: textStylesSchema.optional(),
        box: boxStyleSchema.optional(),
    })
    .strict()
    .superRefine((styles, ctx) => {
        for (const problem of levelReadability(styles)) {
            ctx.addIssue({
                code: "custom",
                path: problem.field.split("."),
                message: problem.message,
            });
        }
    });
export type SectionStyles = z.infer<typeof sectionStylesSchema>;

/** The section's styles as the renderer may use them; bad ones dropped. */
export function sectionStylesOf(value: unknown): SectionStyles | undefined {
    const parsed = sectionStylesSchema.safeParse(value);
    if (!parsed.success) return undefined;
    const kept: SectionStyles = Object.fromEntries(
        Object.entries(parsed.data).filter(
            // An optional key passed as undefined is kept by the parse.
            ([, v]) => Object.keys((v as object | undefined) ?? {}).length > 0,
        ),
    );
    return Object.keys(kept).length > 0 ? kept : undefined;
}

// ---------------------------------------------------------------------------
// Element styles: `content.fieldStyles`
// ---------------------------------------------------------------------------

/** How many elements one section may style: a bound, not a budget. */
export const FIELD_STYLES_MAX = 200;
const SEGMENT = /^([A-Za-z][A-Za-z0-9]{0,40})(?:\[(\d{1,3})\])?$/;

/**
 * Whether `path` names a text field of `content` (`heading`,
 * `items[2].quote`). Own keys only, so `__proto__` names nothing.
 */
export function fieldPathResolves(content: unknown, path: string): boolean {
    if (path.length > 120) return false;
    let node: unknown = content;
    for (const segment of path.split(".")) {
        const match = SEGMENT.exec(segment);
        if (!match || node === null || typeof node !== "object") return false;
        const [, name, index] = match as unknown as [
            string,
            string,
            string | undefined,
        ];
        if (!Object.prototype.hasOwnProperty.call(node, name)) return false;
        node = (node as Record<string, unknown>)[name];
        if (index !== undefined) {
            if (!Array.isArray(node) || Number(index) >= node.length) {
                return false;
            }
            node = node[Number(index)];
        }
    }
    return typeof node === "string";
}

export type FieldStyles = Record<string, ElementTextStyle>;

export type FieldStylesResult =
    | { ok: true; fieldStyles?: FieldStyles }
    | { ok: false; problems: StyleProblem[] };

/**
 * A section's element styles, as a save keeps them. A path that names no
 * text field of `content` (an item since removed) is dropped, not an
 * error; a style that is not one is refused. `sectionGround` is the
 * section's own box background, which an element without one sits on.
 */
export function parseFieldStyles(
    input: unknown,
    content: unknown,
    sectionGround?: string,
): FieldStylesResult {
    if (input === undefined || input === null) return { ok: true };
    if (typeof input !== "object" || Array.isArray(input)) {
        return {
            ok: false,
            problems: [
                {
                    field: "fieldStyles",
                    message: "Element styles must be an object",
                },
            ],
        };
    }
    const entries = Object.entries(input);
    if (entries.length > FIELD_STYLES_MAX) {
        return {
            ok: false,
            problems: [
                {
                    field: "fieldStyles",
                    message: `A section can style at most ${FIELD_STYLES_MAX} elements`,
                },
            ],
        };
    }
    const problems: StyleProblem[] = [];
    const out: FieldStyles = {};
    for (const [path, value] of entries) {
        if (!fieldPathResolves(content, path)) continue;
        const parsed = elementTextStyleSchema.safeParse(value);
        if (!parsed.success) {
            for (const issue of parsed.error.issues) {
                problems.push({
                    field: issueField(["fieldStyles", path, ...issue.path]),
                    message: issue.message,
                });
            }
            continue;
        }
        const message = textColourProblem(
            parsed.data.colour,
            parsed.data.background ?? sectionGround,
        );
        if (message) {
            problems.push({
                field: issueField(["fieldStyles", path, "colour"]),
                message,
            });
            continue;
        }
        if (Object.keys(parsed.data).length > 0) out[path] = parsed.data;
    }
    if (problems.length > 0) return { ok: false, problems };
    return Object.keys(out).length > 0
        ? { ok: true, fieldStyles: out }
        : { ok: true };
}

/**
 * A section's element styles as the renderer may use them: each path and
 * style re-checked and dropped when it fails, never thrown (the content
 * is a published snapshot, like `sectionFrameOf`).
 */
export function fieldStylesOf(content: unknown): FieldStyles | undefined {
    if (content === null || typeof content !== "object") return undefined;
    const raw = (content as { fieldStyles?: unknown }).fieldStyles;
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
        return undefined;
    }
    const out: FieldStyles = {};
    for (const [path, value] of Object.entries(raw).slice(
        0,
        FIELD_STYLES_MAX,
    )) {
        if (!fieldPathResolves(content, path)) continue;
        const parsed = elementTextStyleSchema.safeParse(value);
        if (parsed.success && Object.keys(parsed.data).length > 0) {
            out[path] = parsed.data;
        }
    }
    return Object.keys(out).length > 0 ? out : undefined;
}

// ---------------------------------------------------------------------------
// Site styles in the publication: `styleVariables`
// ---------------------------------------------------------------------------

/**
 * The variables carrying a site's text and box to the renderer, as JSON
 * (U2). Like `--site-choice-*` words they are never written into CSS:
 * `SiteTheme` re-checks them with {@link sectionStylesOf} and writes only
 * its own rules. Absent for a site that set none, so its variables are
 * what they always were.
 */
export const LEVEL_STYLE_VARIABLES = {
    text: "--site-choice-text",
    box: "--site-choice-box",
} as const;

/** A site's text and box as variables: nothing for a site with none. */
export function levelStyleVariables(level: {
    text?: TextStyles;
    box?: BoxStyle;
}): Record<string, string> {
    const out: Record<string, string> = {};
    if (level.text)
        out[LEVEL_STYLE_VARIABLES.text] = JSON.stringify(level.text);
    if (level.box) out[LEVEL_STYLE_VARIABLES.box] = JSON.stringify(level.box);
    return out;
}

/** The site's text and box a publication carries; bad ones dropped. */
export function levelStylesOf(
    variables: Readonly<Record<string, string>> | null | undefined,
): Pick<SectionStyles, "text" | "box"> | undefined {
    const read = (name: string): unknown => {
        const raw = variables?.[name];
        if (!raw) return undefined;
        try {
            return (JSON.parse(raw) as unknown) ?? undefined;
        } catch {
            return undefined;
        }
    };
    const styles = sectionStylesOf({
        text: read(LEVEL_STYLE_VARIABLES.text),
        box: read(LEVEL_STYLE_VARIABLES.box),
    });
    return styles?.text || styles?.box
        ? { text: styles.text, box: styles.box }
        : undefined;
}

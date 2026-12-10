/**
 * Every free Google Font as a site's heading or body face (DEC-295).
 *
 * The catalogue (`google-fonts.json`, ~2,000 families) is written by
 * `scripts/refresh-google-fonts.mjs` and committed; it is only ever loaded
 * on demand ({@link loadGoogleFonts}) by the API, which validates a chosen
 * family against it, and the editor's picker. The site renderer never loads
 * it: a publication carries the faces it needs ({@link SiteFontFiles}).
 *
 * Privacy (the rule `apps/saroh.app/lib/site-fonts.ts` states): neither a
 * visitor's browser nor a build ever calls Google. The API fetches a
 * family's files once, stores them in Saroh's media bucket under
 * {@link googleFontObjectKey}, shared by every site, and pages load them
 * from their own address ({@link googleFontPath}): the bucket sends no CORS
 * headers, and a browser refuses a font from another origin without them.
 */
import { SYSTEM_FONT_STACK } from "./fonts";
import type { TextStyles } from "./text-styles";

export type GoogleFontCategory =
    "serif" | "sans-serif" | "display" | "handwriting" | "monospace";

export const GOOGLE_FONT_CATEGORIES: readonly GoogleFontCategory[] = [
    "serif",
    "sans-serif",
    "display",
    "handwriting",
    "monospace",
];

/** One family in the catalogue. */
export interface GoogleFontEntry {
    family: string;
    category: GoogleFontCategory;
    /** Upright or italic weights offered, ascending. */
    weights: number[];
    styles: ("normal" | "italic")[];
    subsets: string[];
    /** SPDX id: OFL-1.1, Apache-2.0 or UFL-1.0. */
    licence: string;
    /** Google's rank; 1 is the most used. */
    popularity: number;
}

/** The whole catalogue, loaded on first call. */
export async function loadGoogleFonts(): Promise<readonly GoogleFontEntry[]> {
    const mod = await import("./google-fonts.json");
    return mod.default as readonly GoogleFontEntry[];
}

/** The catalogue entry for a family, exactly as named, or undefined. */
export async function findGoogleFont(
    family: unknown,
): Promise<GoogleFontEntry | undefined> {
    if (!isSafeFontFamily(family)) return undefined;
    return (await loadGoogleFonts()).find((f) => f.family === family);
}

/**
 * A family name a stylesheet can carry quoted: letters, digits and spaces,
 * every Google family's shape (the refresh script drops any other). Checked
 * again wherever a name is written into CSS, never trusted from a snapshot.
 */
export function isSafeFontFamily(value: unknown): value is string {
    return typeof value === "string" && /^[A-Za-z0-9 ]{1,64}$/.test(value);
}

/**
 * The character sets Saroh mirrors, with Google's own `unicode-range` for
 * each (the same values `apps/saroh.app/lib/site-fonts.ts` uses for the
 * pairs' files). A browser fetches a file only for a page with a character
 * in its range: latin-ext carries ₹, devanagari Hindi (DEC-046).
 */
export const MIRRORED_SUBSETS = {
    latin: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    "latin-ext":
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF",
    devanagari:
        "U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20A8, U+20B9, U+20F0, U+25CC, U+A830-A839, U+A8E0-A8FF, U+11B00-11B09",
} as const;

export type MirroredSubset = keyof typeof MIRRORED_SUBSETS;

/** One file Saroh keeps for a family. */
export interface GoogleFontFace {
    weight: number;
    style: "normal";
    subset: MirroredSubset;
}

/** Regular and bold: what a role sets when it names no weight. */
const MIRRORED_WEIGHTS = [400, 700];

/**
 * The files Saroh keeps for a family: regular and bold where it has them
 * (else its weight nearest regular), plus any weight a text style sets in
 * it, upright, in each mirrored set it offers. Empty for a family with no
 * upright face or none of those sets: such a family cannot be chosen.
 *
 * shortcut: upright only; italics join when the text styles' italic
 * control asks for a family's italic files (plan U4).
 */
export function googleFontFaces(
    entry: GoogleFontEntry,
    alsoWeights: readonly number[] = [],
): GoogleFontFace[] {
    if (!entry.styles.includes("normal")) return [];
    const subsets = (Object.keys(MIRRORED_SUBSETS) as MirroredSubset[]).filter(
        (s) => entry.subsets.includes(s),
    );
    let weights = entry.weights.filter((w) => MIRRORED_WEIGHTS.includes(w));
    if (weights.length === 0 && entry.weights.length > 0) {
        weights = [
            [...entry.weights].sort(
                (a, b) => Math.abs(a - 400) - Math.abs(b - 400),
            )[0],
        ];
    }
    weights = weights
        .concat(
            alsoWeights.filter(
                (w) => entry.weights.includes(w) && !weights.includes(w),
            ),
        )
        .sort((a, b) => a - b);
    return weights.flatMap((weight) =>
        subsets.map((subset) => ({ weight, style: "normal" as const, subset })),
    );
}

/**
 * Where a face lives in the media bucket: one object per family, weight,
 * style and set, shared by every site that chooses it.
 */
export function googleFontObjectKey(
    family: string,
    face: GoogleFontFace,
): string {
    const slug = family.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    return `fonts/google/${slug}/${face.weight}-${face.style}-${face.subset}.woff2`;
}

/**
 * Where a page loads a face: on the site's own address, `/_` and the
 * object's key (`/_fonts/google/<slug>/<file>.woff2`). The merchant-site
 * Worker streams the object from the media bucket (`apps/saroh.app/lib/
 * font-files.ts`), so the font is same-origin and needs no CORS.
 */
export function googleFontPath(family: string, face: GoogleFontFace): string {
    return `/_${googleFontObjectKey(family, face)}`;
}

/** Only the mirror's own shape: no dots but the extension, so no traversal. */
const GOOGLE_FONT_PATH =
    /^\/_(fonts\/google\/[a-z0-9-]{1,100}\/\d{1,4}-(?:normal|italic)-[a-z0-9-]{1,40}\.woff2)$/;

/** The object key a {@link googleFontPath} names, or null for any other path. */
export function googleFontKeyOfPath(path: string): string | null {
    return GOOGLE_FONT_PATH.exec(path)?.[1] ?? null;
}

/** The stack after a chosen family: what shows while it loads, or if it can't. */
export function googleFontFallback(category: unknown): string {
    if (category === "serif") {
        return 'Georgia, "Times New Roman", "Noto Serif", "Noto Serif Devanagari", serif';
    }
    if (category === "monospace") {
        return 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", "Noto Sans Devanagari", monospace';
    }
    return SYSTEM_FONT_STACK;
}

/**
 * A chosen family's files, as a publication carries them
 * (`snapshot.site.fonts`): same-origin paths and Google's ranges, so the renderer
 * writes `@font-face` rules without the catalogue.
 */
export interface SiteFontFiles {
    family: string;
    category: GoogleFontCategory;
    faces: {
        weight: number;
        style: "normal" | "italic";
        unicodeRange: string;
        url: string;
    }[];
}

/**
 * The prefix a `--site-font-*` variable's value carries for a chosen family
 * (`google:Playfair Display`), so it is never read as a pair's key.
 */
export const GOOGLE_FONT_VARIABLE_PREFIX = "google:";

/**
 * The Google families a site's text styles set (DEC-295, `style.text`), each
 * with the weights set in it: what its publication needs files for.
 */
export function chosenFontFamilies(
    text: TextStyles | undefined,
): Map<string, number[]> {
    const chosen = new Map<string, number[]>();
    for (const style of Object.values(text ?? {})) {
        if (!isSafeFontFamily(style.family)) continue;
        const weights = chosen.get(style.family) ?? [];
        if (style.weight !== undefined && !weights.includes(style.weight)) {
            weights.push(style.weight);
        }
        chosen.set(style.family, weights);
    }
    return chosen;
}

/**
 * The `--site-font-*` variables for the families the site's heading and
 * body text set: each overrides the pair's variable for its role, turned
 * into a stack by `SiteTheme`; nothing for a role with no family.
 */
export function siteFontFamilyVariables(
    text: TextStyles | undefined,
): Record<string, string> {
    const vars: Record<string, string> = {};
    for (const role of ["heading", "body"] as const) {
        const family = text?.[role]?.family;
        if (isSafeFontFamily(family)) {
            vars[`--site-font-${role}`] =
                `${GOOGLE_FONT_VARIABLE_PREFIX}${family}`;
        }
    }
    return vars;
}

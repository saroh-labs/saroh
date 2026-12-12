import type { SiteFontFiles } from "@saroh/block-contract";
import {
    GOOGLE_FONT_CATEGORIES,
    GOOGLE_FONT_VARIABLE_PREFIX,
    googleFontFallback,
    googleFontKeyOfPath,
    isSafeFontFamily,
} from "@saroh/block-contract";

/**
 * A chosen Google family's rules (DEC-295): its `@font-face` files, mirrored
 * to Saroh's storage and served on the site's own address, and the `--site-font-*` stack for each role that names it.
 *
 * Written after a look's tokens, so a family the owner chose wins over the
 * look's pair. Only the families the variables use get a face, so a page
 * fetches nothing it doesn't set. Everything a snapshot carries is checked
 * before it is written into the `<style>` element: the family's shape, a
 * file URL that is only a same-origin mirror path (`googleFontPath`), so it
 * can't close `url("")` or point at Google or any other host (a visitor's
 * browser never calls Google), a range of code points and nothing else.
 * Anything that fails is dropped: the role keeps the fallback stack.
 */
export function googleFontRules(
    at: string,
    variables: Record<string, string> | null | undefined,
    fonts: unknown,
): string {
    const roles: [string, string][] = [];
    for (const name of ["--site-font-heading", "--site-font-body"]) {
        const value = variables?.[name];
        if (!value?.startsWith(GOOGLE_FONT_VARIABLE_PREFIX)) continue;
        const family = value.slice(GOOGLE_FONT_VARIABLE_PREFIX.length);
        if (isSafeFontFamily(family)) roles.push([name, family]);
    }
    if (roles.length === 0) return "";

    const files = new Map(
        (Array.isArray(fonts) ? fonts : [])
            .map(checkedFiles)
            .filter((f): f is SiteFontFiles => f !== null)
            .map((f) => [f.family, f]),
    );
    const used = roles
        .map(([, family]) => family)
        .filter((f, i, all) => all.indexOf(f) === i);
    const faces = used.flatMap((family) =>
        (files.get(family)?.faces ?? []).map(
            (face) => `
            @font-face {
                font-family: "${family}";
                font-style: ${face.style};
                font-weight: ${face.weight};
                font-display: swap;
                src: url("${face.url}") format("woff2");
                unicode-range: ${face.unicodeRange};
            }`,
        ),
    );
    const declarations = roles.map(
        ([name, family]) =>
            `                ${name}: "${family}", ${googleFontFallback(files.get(family)?.category)};`,
    );
    return `${faces.join("")}
            ${at} {
${declarations.join("\n")}
            }`;
}

const SAFE_RANGE =
    /^U\+[0-9A-Fa-f?]{1,6}(-[0-9A-Fa-f]{1,6})?(, U\+[0-9A-Fa-f?]{1,6}(-[0-9A-Fa-f]{1,6})?)*$/;

/** A snapshot's font entry with only the faces safe to write, or null. */
function checkedFiles(input: unknown): SiteFontFiles | null {
    if (!input || typeof input !== "object") return null;
    const raw = input as Partial<SiteFontFiles>;
    if (!isSafeFontFamily(raw.family)) return null;
    const category = GOOGLE_FONT_CATEGORIES.find((c) => c === raw.category);
    const faces = (
        Array.isArray(raw.faces) ? (raw.faces as unknown[]) : []
    ).filter(isSafeFace);
    return { family: raw.family, category: category ?? "sans-serif", faces };
}

/** One face a snapshot carries, if every part of it is safe to write. */
function isSafeFace(input: unknown): input is SiteFontFiles["faces"][number] {
    if (!input || typeof input !== "object") return false;
    const f = input as Record<string, unknown>;
    return (
        typeof f.weight === "number" &&
        Number.isInteger(f.weight) &&
        f.weight >= 1 &&
        f.weight <= 1000 &&
        (f.style === "normal" || f.style === "italic") &&
        typeof f.unicodeRange === "string" &&
        f.unicodeRange.length <= 1000 &&
        SAFE_RANGE.test(f.unicodeRange) &&
        typeof f.url === "string" &&
        googleFontKeyOfPath(f.url) !== null
    );
}

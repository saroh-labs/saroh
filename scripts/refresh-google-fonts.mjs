#!/usr/bin/env node
/**
 * Refresh the Google Fonts catalogue the font picker offers (DEC-295: every
 * free Google Font): `packages/block-contract/src/google-fonts.json`.
 *
 * Run by hand, never at runtime or in a build: `node scripts/refresh-google-fonts.mjs`.
 * The output is committed; the API validates a chosen family against it and
 * the editor lists it. No API key: the sources are public.
 *
 * - Families, categories, weights, styles, subsets and popularity: Google
 *   Fonts' own metadata (`fonts.google.com/metadata/fonts`).
 * - Licence: the google/fonts repository files every family under `ofl/`,
 *   `apache/` or `ufl/`; the two small directories are listed, the rest is OFL.
 *
 * Idempotent: the same metadata writes the same bytes (sorted, one family a
 * line), and an unchanged catalogue is not rewritten.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "packages/block-contract/src/google-fonts.json",
);

const CATEGORIES = {
    Serif: "serif",
    "Sans Serif": "sans-serif",
    Display: "display",
    Handwriting: "handwriting",
    Monospace: "monospace",
};

/** The directory name google/fonts files a family under: `playfairdisplay`. */
const slug = (family) => family.toLowerCase().replace(/[^a-z0-9]/g, "");

async function json(url) {
    const res = await fetch(url, {
        headers: { "User-Agent": "saroh-font-catalogue" },
    });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    // fonts.google.com prefixes its JSON with an anti-XSSI line.
    return JSON.parse((await res.text()).replace(/^\)\]\}'\s*/, ""));
}

async function licenceDirs(dir) {
    const list = await json(
        `https://api.github.com/repos/google/fonts/contents/${dir}`,
    );
    return new Set(list.filter((e) => e.type === "dir").map((e) => e.name));
}

/** One metadata entry as a catalogue row, or null for one we cannot serve. */
export function toEntry(meta, licences) {
    const category = CATEGORIES[meta.category];
    if (!category || !/^[A-Za-z0-9 ]{1,64}$/.test(meta.family)) return null;
    const keys = Object.keys(meta.fonts ?? {});
    const weights = [
        ...new Set(keys.map((k) => Number.parseInt(k, 10)).filter(Boolean)),
    ].sort((a, b) => a - b);
    if (weights.length === 0) return null;
    const styles = keys.some((k) => !k.endsWith("i")) ? ["normal"] : [];
    if (keys.some((k) => k.endsWith("i"))) styles.push("italic");
    const s = slug(meta.family);
    return {
        family: meta.family,
        category,
        weights,
        styles,
        subsets: (meta.subsets ?? []).filter((x) => x !== "menu").sort(),
        licence: licences.apache.has(s)
            ? "Apache-2.0"
            : licences.ufl.has(s)
              ? "UFL-1.0"
              : "OFL-1.1",
        popularity: meta.popularity,
    };
}

/** The catalogue's bytes: most popular first, one family a line. */
export function render(entries) {
    const sorted = [...entries].sort(
        (a, b) =>
            a.popularity - b.popularity || a.family.localeCompare(b.family),
    );
    return `[\n${sorted.map((e) => `    ${JSON.stringify(e)}`).join(",\n")}\n]\n`;
}

async function main() {
    const [meta, apache, ufl] = await Promise.all([
        json("https://fonts.google.com/metadata/fonts"),
        licenceDirs("apache"),
        licenceDirs("ufl"),
    ]);
    const entries = meta.familyMetadataList
        .map((m) => toEntry(m, { apache, ufl }))
        .filter(Boolean);
    const text = render(entries);
    let before = "";
    try {
        before = readFileSync(OUT, "utf8");
    } catch {
        // First run.
    }
    if (before === text) {
        console.log(`Unchanged: ${entries.length} families.`);
        return;
    }
    writeFileSync(OUT, text);
    console.log(`Wrote ${entries.length} families to ${OUT}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main().catch((error) => {
        console.error(error);
        process.exit(1);
    });
}

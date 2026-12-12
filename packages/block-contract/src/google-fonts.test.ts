import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
    chosenFontFamilies,
    GOOGLE_FONT_CATEGORIES,
    googleFontFaces,
    googleFontKeyOfPath,
    googleFontObjectKey,
    googleFontPath,
    loadGoogleFonts,
    siteFontFamilyVariables,
} from "./google-fonts";
import { defaultSiteStyle, siteStyleVariables } from "./site-style";

/** The refresh script's own functions: a plain .mjs, typed here. */
const script = () =>
    import(
        // @ts-expect-error -- a plain .mjs script, no types
        "../../../scripts/refresh-google-fonts.mjs"
    ) as Promise<{
        render: (entries: unknown[]) => string;
        toEntry: (
            meta: unknown,
            licences: { apache: Set<string>; ufl: Set<string> },
        ) => unknown;
    }>;

/** Every free Google Font (DEC-295), as committed. */
describe("Google Fonts catalogue", () => {
    it("has more than 1,500 families, each with category, weights and licence", async () => {
        const fonts = await loadGoogleFonts();
        expect(fonts.length).toBeGreaterThan(1500);
        for (const f of fonts) {
            expect(GOOGLE_FONT_CATEGORIES).toContain(f.category);
            expect(f.weights.length).toBeGreaterThan(0);
            expect(["OFL-1.1", "Apache-2.0", "UFL-1.0"]).toContain(f.licence);
            expect(f.family).toMatch(/^[A-Za-z0-9 ]{1,64}$/);
        }
        expect(fonts.map((f) => f.family)).toContain("Playfair Display");
    });

    it("is exactly what the refresh script writes (the script is idempotent)", async () => {
        const { render } = await script();
        const path = join(__dirname, "google-fonts.json");
        const text = readFileSync(path, "utf8");
        expect(render(JSON.parse(text) as unknown[])).toBe(text);
    });

    it("the script keeps a family's weights, styles and licence", async () => {
        const { toEntry } = await script();
        const entry = toEntry(
            {
                family: "Example Serif",
                category: "Serif",
                subsets: ["menu", "latin", "latin-ext"],
                fonts: { "400": {}, "700": {}, "400i": {} },
                popularity: 9,
            },
            { apache: new Set(), ufl: new Set(["exampleserif"]) },
        );
        expect(entry).toEqual({
            family: "Example Serif",
            category: "serif",
            weights: [400, 700],
            styles: ["normal", "italic"],
            subsets: ["latin", "latin-ext"],
            licence: "UFL-1.0",
            popularity: 9,
        });
    });
});

describe("googleFontFaces", () => {
    it("keeps regular and bold in each mirrored set", () => {
        const faces = googleFontFaces({
            family: "X",
            category: "serif",
            weights: [300, 400, 700, 900],
            styles: ["normal"],
            subsets: ["cyrillic", "devanagari", "latin"],
            licence: "OFL-1.1",
            popularity: 1,
        });
        expect(faces.map((f) => `${f.weight}-${f.subset}`)).toEqual([
            "400-latin",
            "400-devanagari",
            "700-latin",
            "700-devanagari",
        ]);
        expect(googleFontObjectKey("Playfair Display", faces[0])).toBe(
            "fonts/google/playfair-display/400-normal-latin.woff2",
        );
        const path = googleFontPath("Playfair Display", faces[0]);
        expect(path).toBe(
            "/_fonts/google/playfair-display/400-normal-latin.woff2",
        );
        expect(googleFontKeyOfPath(path)).toBe(
            googleFontObjectKey("Playfair Display", faces[0]),
        );
    });

    it("takes the weight nearest regular for a family without 400 or 700", () => {
        const faces = googleFontFaces({
            family: "Thin",
            category: "display",
            weights: [100, 300],
            styles: ["normal"],
            subsets: ["latin"],
            licence: "OFL-1.1",
            popularity: 1,
        });
        expect(faces.map((f) => f.weight)).toEqual([300]);
    });
});

describe("chosen families in the style's variables", () => {
    it("override the pair's role, and an untouched style is unchanged", () => {
        const plain = siteStyleVariables(defaultSiteStyle());
        expect(siteStyleVariables({ ...defaultSiteStyle() })).toEqual(plain);
        const chosen = siteStyleVariables({
            ...defaultSiteStyle(),
            fontPair: "fraunces-inter-tight",
            text: { heading: { family: "Playfair Display", weight: 600 } },
        });
        expect(chosen["--site-font-heading"]).toBe("google:Playfair Display");
        expect(chosen["--site-font-body"]).toBe("fraunces-inter-tight");
        expect(siteFontFamilyVariables({ body: { family: 'x"; }' } })).toEqual(
            {},
        );
        expect(
            chosenFontFamilies({
                heading: { family: "Playfair Display", weight: 600 },
                label: { family: "Playfair Display", weight: 700 },
                body: { family: "Inter" },
            }),
        ).toEqual(
            new Map([
                ["Playfair Display", [600, 700]],
                ["Inter", []],
            ]),
        );
    });
});

describe("googleFontKeyOfPath", () => {
    it("takes only the mirror's own shape", () => {
        for (const path of [
            "/_fonts/google/../secret/400-normal-latin.woff2",
            "/_fonts/google/a/..%2f400-normal-latin.woff2",
            "/_fonts/google/a/400-normal-latin.woff",
            "/_fonts/google/a/b/400-normal-latin.woff2",
            "/_fonts/other/a/400-normal-latin.woff2",
            "/_org/x/fonts/google/a/400-normal-latin.woff2",
            "/fonts/google/a/400-normal-latin.woff2",
            "https://fonts.gstatic.com/_fonts/google/a/400-normal-latin.woff2",
            '/_fonts/google/a/400-normal-latin.woff2"); } body {',
        ]) {
            expect(googleFontKeyOfPath(path)).toBeNull();
        }
    });
});

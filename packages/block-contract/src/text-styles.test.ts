import { describe, expect, it } from "vitest";

import { contrastRatio } from "./palette";
import {
    parseSectionContent,
    sectionFrameSettingsOf,
} from "./section-contract";
import { defaultSiteStyle, siteStyleGround } from "./site-style";
import {
    fieldStylesOf,
    isKnownFontFamily,
    nearestReadableShade,
    parseLevelStyles,
    weightProblem,
} from "./text-styles";

const site = (input: { text?: unknown; box?: unknown }) =>
    parseLevelStyles(input, siteStyleGround(defaultSiteStyle()));
const messages = (r: ReturnType<typeof site>) =>
    r.ok ? [] : r.problems.map((p) => `${p.field}: ${p.message}`);

const text = (content: Record<string, unknown>) =>
    parseSectionContent("faq", 1, {
        heading: "Fresh loaves",
        items: [{ question: "When?", answer: "Baked at six." }],
        ...content,
    });

describe("site text and box (DEC-295)", () => {
    it("stores nothing for a style with no text or box keys", () => {
        expect(site({})).toEqual({ ok: true });
        expect(site({ text: null, box: {} })).toEqual({ ok: true });
        expect(site({ text: { heading: {} } })).toEqual({ ok: true, text: {} });
    });

    it("takes a size step or a custom px between 12 and 120", () => {
        expect(site({ text: { heading: { size: "xl" } } }).ok).toBe(true);
        expect(site({ text: { body: { size: 13 } } }).ok).toBe(true);
        expect(messages(site({ text: { body: { size: 8 } } }))).toEqual([
            "text.body.size: A text size is one of the steps, or 12px to 120px",
        ]);
        expect(site({ text: { heading: { size: 400 } } }).ok).toBe(false);
    });

    it("takes weights 300 to 800 in hundreds, and only ones the family has", () => {
        expect(site({ text: { heading: { weight: 600 } } }).ok).toBe(true);
        expect(messages(site({ text: { heading: { weight: 450 } } }))).toEqual([
            "text.heading.weight: A weight is 300 to 800, in steps of 100",
        ]);
        expect(
            messages(
                site({
                    text: { body: { family: "IBM Plex Mono", weight: 700 } },
                }),
            ),
        ).toEqual([
            "text.body.weight: IBM Plex Mono comes in 400, 500; the nearest is 500",
        ]);
        expect(weightProblem("Fraunces", 800)).toBeNull();
    });

    it("takes the pairs' families and refuses any other", () => {
        expect(isKnownFontFamily("Fraunces")).toBe(true);
        expect(isKnownFontFamily("Comic Sans MS")).toBe(false);
        expect(
            isKnownFontFamily("Lora", [{ family: "Lora", weights: [] }]),
        ).toBe(true);
        expect(
            messages(site({ text: { body: { family: "Comic Sans MS" } } })),
        ).toEqual(["text.body.family: Choose one of the fonts offered"]);
    });

    it("refuses a text colour that doesn't read on the page, offering the nearest that does", () => {
        const result = site({ text: { body: { colour: "#CCCCCC" } } });
        expect(result.ok).toBe(false);
        const nearest = nearestReadableShade("#CCCCCC", "#FFFFFF");
        expect(contrastRatio(nearest, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
        expect(messages(result)).toEqual([
            `text.body.colour: This text colour is hard to read on its background; the nearest that reads is ${nearest}`,
        ]);
        expect(site({ text: { body: { colour: nearest } } }).ok).toBe(true);
        // A role is resolved through the site's palette: the page's own ink reads.
        expect(site({ text: { heading: { colour: "fg" } } }).ok).toBe(true);
        expect(site({ text: { heading: { colour: "bg" } } }).ok).toBe(false);
    });

    it("bounds margins and padding to 0–240px", () => {
        expect(site({ box: { margin: 0 } })).toEqual({
            ok: true,
            box: { margin: 0 },
        });
        expect(site({ box: { padding: "airy" } }).ok).toBe(true);
        expect(messages(site({ box: { margin: 300 } }))).toEqual([
            "box.margin: Spacing is one of the steps, or 0px to 240px",
        ]);
    });

    it("refuses keys it does not know", () => {
        expect(site({ text: { body: { shadow: "big" } } }).ok).toBe(false);
        expect(site({ box: { gradient: "x" } }).ok).toBe(false);
    });
});

describe("section text and box (frame.styles)", () => {
    it("keeps a section's text and box through a save", () => {
        const styles = {
            text: { heading: { size: 40, weight: 700, case: "upper" } },
            box: { background: "#1C1A18", colour: "#FFFFFF", padding: 96 },
        };
        const result = text({ frame: { styles } });
        expect(result.success).toBe(true);
        if (!result.success) return;
        expect(sectionFrameSettingsOf(result.data).styles).toEqual(styles);
    });

    it("accepts the role fg on an inverse band: the band recolours it", () => {
        const result = text({
            band: "inverse",
            frame: { styles: { text: { body: { colour: "fg" } } } },
        });
        expect(result.success).toBe(true);
    });

    it("refuses words that don't read on the section's own ground, in the house words", () => {
        const result = text({
            frame: {
                styles: {
                    box: { background: "#FFFFFF" },
                    text: { body: { colour: "#CCCCCC" } },
                },
            },
        });
        expect(result.success).toBe(false);
        if (result.success || result.error.code !== "INVALID_CONTENT") return;
        expect(result.error.message).toMatch(
            /^This text colour is hard to read on its background; the nearest that reads is #[0-9A-F]{6}$/,
        );
        expect(result.error.issues[0].path).toEqual([
            "frame",
            "styles",
            "text",
            "body",
            "colour",
        ]);
    });
});

describe("element styles (content.fieldStyles)", () => {
    const content = {
        heading: "Fresh loaves",
        intro: "Baked at six.",
    };

    it("keeps a style on a real field through a save and a read", () => {
        const fieldStyles = { heading: { italic: true, size: "2xl" } };
        const result = text({ ...content, fieldStyles });
        expect(result.success).toBe(true);
        if (!result.success) return;
        expect((result.data as { fieldStyles?: unknown }).fieldStyles).toEqual(
            fieldStyles,
        );
        expect(fieldStylesOf(result.data)).toEqual(fieldStyles);
    });

    it("drops a path the content doesn't have, not an error", () => {
        const result = text({
            ...content,
            fieldStyles: { "items[2].quote": { italic: true } },
        });
        expect(result.success).toBe(true);
        if (!result.success) return;
        expect(result.data).not.toHaveProperty("fieldStyles");
        expect(
            fieldStylesOf({
                ...content,
                fieldStyles: {
                    nope: { italic: true },
                    __proto__: { italic: true },
                    heading: { weight: 450 },
                    intro: { underline: true },
                },
            }),
        ).toEqual({ intro: { underline: true } });
    });

    it("resolves a path into a list", () => {
        expect(
            fieldStylesOf({
                items: [{ quote: "a" }, { quote: "b" }],
                fieldStyles: { "items[1].quote": { case: "upper" } },
            }),
        ).toEqual({ "items[1].quote": { case: "upper" } });
    });

    it("refuses a style that isn't one, naming the field", () => {
        const result = text({
            ...content,
            fieldStyles: { heading: { size: 8 } },
        });
        expect(result.success).toBe(false);
        if (result.success || result.error.code !== "INVALID_CONTENT") return;
        expect(result.error.message).toBe(
            "A text size is one of the steps, or 12px to 120px",
        );
        expect(result.error.issues[0].path).toEqual([
            "fieldStyles",
            "heading",
            "size",
        ]);
    });

    it("checks an element's colour on its own ground", () => {
        const bad = text({
            ...content,
            fieldStyles: {
                heading: { colour: "#CCCCCC", background: "#FFFFFF" },
            },
        });
        expect(bad.success).toBe(false);
        const good = text({
            ...content,
            fieldStyles: {
                heading: { colour: "#FFFFFF", background: "#1C1A18" },
            },
        });
        expect(good.success).toBe(true);
    });
});

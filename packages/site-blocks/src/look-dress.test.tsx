import {
    defaultSiteStyle,
    GYM_LOOK_IDS,
    LOOK_IDS,
    LOOKS,
    siteStyleVariables,
} from "@saroh/block-contract";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { lookOf, lookScope } from "./look-context";
import { dressRules } from "./look-dress";
import { SiteTheme } from "./site-theme";

/** The rules inside each `@media` query of a sheet, by its condition. */
function media(css: string, condition: string): string {
    const at = css.indexOf(`@media ${condition}`);
    if (at < 0) return "";
    let depth = 0;
    for (let i = css.indexOf("{", at); i < css.length; i++) {
        if (css[i] === "{") depth++;
        if (css[i] === "}" && --depth === 0) return css.slice(at, i + 1);
    }
    return "";
}

/** The sheet outside every `@media` query. */
function outsideMedia(css: string): string {
    let out = css;
    for (const condition of [
        "(hover: hover) and (prefers-reduced-motion: no-preference)",
        "(prefers-reduced-motion: no-preference)",
    ]) {
        let block = media(out, condition);
        while (block) {
            out = out.replace(block, "");
            block = media(out, condition);
        }
    }
    return out;
}

describe("a gym look's dress (DEC-317)", () => {
    it("writes nothing for Classic or the three frames", () => {
        expect(dressRules(":root", undefined)).toBe("");
        for (const id of LOOK_IDS) expect(dressRules(":root", id)).toBe("");
    });

    it.each(GYM_LOOK_IDS)("%s sets its display type", (id) => {
        const css = dressRules(":root", id);
        const display = LOOKS[id].display;
        expect(css).toContain(`font-weight: ${display?.weight};`);
        expect(css).toContain(`${display?.heroSize}px`);
        // A section's heading at its board's size, desk and phone (22 Dec).
        expect(css).toContain(`${display?.sectionSize}px`);
        expect(css).not.toContain("NaN");
        if (display?.stretch) {
            expect(css).toContain(`font-stretch: ${display.stretch}%;`);
        }
    });

    it.each(GYM_LOOK_IDS)(
        "%s moves nothing for a visitor who asked for less motion",
        (id) => {
            // The keyframes only name a move; nothing outside a
            // no-preference query applies one: only colours and type.
            const rest = outsideMedia(dressRules(":root", id)).replace(
                /@keyframes[^{]*\{[^{}]*\{[^}]*\}\s*\}/g,
                "",
            );
            expect(rest).not.toMatch(
                /(?<!text-)transform:|transition|animation:/,
            );
            expect(rest).not.toContain("animation-timeline");
            expect(dressRules(":root", id)).not.toContain("animation-timeline");
        },
    );

    it.each(GYM_LOOK_IDS)(
        "%s never hides or delays content: no entrance fades or holds",
        (id) => {
            const css = dressRules(":root", id);
            const keyframes = css.slice(css.indexOf("@keyframes"));
            expect(keyframes).not.toContain("opacity");
            expect(keyframes).not.toContain("visibility");
            expect(css).toContain("@keyframes site-dress-rise");
        },
    );

    it("draws Ironworks' cards with a hard shadow and squares every corner", () => {
        const css = dressRules(":root", "ironworks");
        expect(css).toContain("box-shadow: 8px 8px 0 hsl(var(--site-fg))");
        expect(css).toContain("border-radius: 0;");
        expect(css).toContain("text-transform: uppercase;");
    });

    it("keeps Flow's soft corners and its words in their own case", () => {
        const css = dressRules(":root", "flow");
        expect(css).not.toContain("border-radius: 0;");
        expect(css).not.toContain("text-transform: uppercase;");
        expect(css).toContain("translateY(-4px)");
    });

    it("keeps a band's links readable: the band's own text, not the accent's", () => {
        const css = dressRules(":root", "ironworks");
        expect(css).toContain(
            '[data-site-band="inverse"] {\n                --site-accent-text: var(--site-band-paper);',
        );
    });
});

describe("a gym look on the page", () => {
    it.each(GYM_LOOK_IDS)(
        "%s draws its blocks in its frame and marks its root with both",
        (id) => {
            const frame = LOOKS[id].frame;
            expect(lookOf(id)).toBe(frame);
            expect(lookScope(id)).toEqual({
                "data-site-look": frame,
                "data-site-dress": id,
            });
        },
    );

    it("marks a frame's root with its look alone", () => {
        expect(lookScope("live")).toEqual({ "data-site-look": "live" });
        expect(lookScope("nope")).toEqual({});
    });

    it.each(GYM_LOOK_IDS)(
        "%s's theme writes its own tokens and its dress",
        (id) => {
            const style = { ...defaultSiteStyle(), look: id };
            const html = renderToStaticMarkup(
                <SiteTheme variables={siteStyleVariables(style)} look={id} />,
            );
            expect(html).toContain("site-dress-rise");
            expect(html).toContain(
                `--site-radius: ${LOOKS[id].tokens.radius}px;`,
            );
        },
    );
});

describe("a gym look's sheet", () => {
    it.each(GYM_LOOK_IDS)("%s opens and closes every block it opens", (id) => {
        const css = dressRules(":root", id);
        let depth = 0;
        for (const ch of css) {
            if (ch === "{") depth++;
            if (ch === "}") depth--;
            expect(depth).toBeGreaterThanOrEqual(0);
        }
        expect(depth).toBe(0);
    });
});

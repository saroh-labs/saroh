import type { GymLookId } from "@saroh/block-contract";
import {
    contrastRatio,
    defaultSiteStyle,
    GYM_LOOK_IDS,
    LOOK_IDS,
    LOOKS,
    siteStyleVariables,
} from "@saroh/block-contract";
import { GYM_LOOK_TEMPLATES } from "@saroh/templates";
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
        // Only the full-bleed closing call loses its corners, as the board.
        expect(css).not.toContain('[class*="rounded"]');
        // Its name's small line is capitals, as its board's; nothing else.
        const rest = css.replace(/\[data-site-wordmark-tag\] \{[^}]*\}/g, "");
        expect(rest).not.toContain("text-transform: uppercase;");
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

/** `top` at `alpha` over `under`, as the browser blends a wash (sRGB). */
function over(top: string, alpha: number, under: string): string {
    const rgb = (hex: string) =>
        [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const [a, b] = [rgb(top), rgb(under)];
    return `#${a
        .map((c, i) =>
            Math.round(alpha * c + (1 - alpha) * b[i])
                .toString(16)
                .padStart(2, "0"),
        )
        .join("")}`;
}

describe("words over a gym look's photos read at 4.5:1 (DEC-317)", () => {
    // The least wash under small words: the hero's line and the closing
    // call's (a headline, large text, needs 3:1 and sits higher).
    const LEAST = 0.72;

    it.each(
        // Ironworks and Flow draw their own openings (`looks/*`), each
        // with its board's wash and its own check.
        GYM_LOOK_TEMPLATES.filter(
            (t) => t.id !== "ironworks" && t.id !== "flow",
        ).map((t) => [t.id, t] as const),
    )(
        "%s's hero ink over its wash, on a white or a black photo",
        (id, template) => {
            const palette = template.styles?.[0]?.style.palette;
            if (!palette?.heroBg || !palette.heroFg) throw new Error(id);
            const css = dressRules(":root", id as GymLookId);
            expect(css).toContain(`hsl(var(--site-hero-bg) / ${LEAST}`);
            for (const photo of ["#FFFFFF", "#000000"]) {
                const ground = over(palette.heroBg, LEAST, photo);
                // The hero's line is drawn at 90%.
                const ink = over(palette.heroFg, 0.9, ground);
                expect(contrastRatio(ink, ground)).toBeGreaterThanOrEqual(4.5);
            }
        },
    );
});

describe("a gym look's light bands keep its accent (DEC-317, round 3)", () => {
    const palette = (id: string) => {
        const p = GYM_LOOK_TEMPLATES.find((t) => t.id === id)?.styles?.[0]
            ?.style.palette;
        if (!p?.accent || !p.accentFg || !p.bg || !p.fg) throw new Error(id);
        return p as typeof p &
            Record<"accent" | "accentFg" | "bg" | "fg", string>;
    };

    it.each(["ironworks", "ring"] as const)(
        "%s's buttons on the chalk are its accent, its focus ring the band's ink",
        (id) => {
            const css = dressRules(":root", id);
            expect(css).toContain("--site-accent: var(--site-band-accent);");
            expect(css).toContain("--tw-ring-color: hsl(var(--site-fg));");
            const p = palette(id);
            // The fill's words on the fill.
            expect(contrastRatio(p.accentFg, p.accent)).toBeGreaterThanOrEqual(
                4.5,
            );
            // On the light band the ink is the page's ground, the band the
            // page's text: the ring against the band, and against the fill.
            expect(contrastRatio(p.bg, p.fg)).toBeGreaterThanOrEqual(3);
            expect(contrastRatio(p.bg, p.accent)).toBeGreaterThanOrEqual(3);
        },
    );

    it.each(["flow", "pulse", "club"] as const)(
        "%s, with no light band on a dark page, is unchanged",
        (id) => {
            expect(dressRules(":root", id)).not.toContain(
                "--site-accent: var(--site-band-accent);",
            );
        },
    );

    it("Ring's hero sets its starred line in the accent, large text over the wash", () => {
        const css = dressRules(":root", "ring");
        expect(css).toMatch(
            /\[data-hero-look\] em\[data-site-em\] \{\s*color: hsl\(var\(--site-accent\)\);/,
        );
        const p = palette("ring");
        // The heading sits where the wash is at least 85% (the desk's
        // wash runs 92% to 85% across its left two thirds); a headline
        // needs 3:1, on a white photo or a black one.
        for (const photo of ["#FFFFFF", "#000000"]) {
            const ground = over(p.heroBg ?? p.bg, 0.85, photo);
            expect(contrastRatio(p.accent, ground)).toBeGreaterThanOrEqual(3);
        }
    });
});

describe("a gym look's bands on a phone (DEC-317, round 3)", () => {
    it.each(["ironworks", "ring", "flow", "club"] as const)(
        "%s counts its bands without a section hidden on a phone, there only",
        (id) => {
            const css = dressRules(":root", id);
            const phone = media(css, "(width < 40rem)");
            const desk = media(css, "(width >= 40rem)");
            expect(phone).toContain(
                "of [data-site-section]:not(:empty):not(.max-sm\\:hidden))",
            );
            expect(desk).toContain("of [data-site-section]:not(:empty))");
            expect(desk).not.toContain("max-sm");
        },
    );

    it("Ring's day tabs are circles", () => {
        const css = dressRules(":root", "ring");
        expect(css).toMatch(/\[data-day-tab\] \{[^}]*border-radius: 999px;/);
        expect(dressRules(":root", "ironworks")).not.toMatch(
            /\[data-day-tab\] \{[^}]*border-radius: 999px;/,
        );
    });
});

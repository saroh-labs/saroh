import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
    defaultSiteStyle,
    levelStylesOf,
    siteStyleVariables,
} from "@saroh/block-contract";

import { PageSections } from "./section-renderer";
import { SiteTheme } from "./site-theme";
import {
    elementTextStyle,
    fluidAt,
    levelTextRules,
    phoneTextPx,
    TEXT_SELECTORS,
    textSize,
} from "./text-theme";

/** Text and box styles at three levels (DEC-295, plan U2). */

describe("a custom size on a phone (KTD-2)", () => {
    it("draws a 96px heading at 40px on a 320px phone, 96px on a desk", () => {
        const phone = phoneTextPx(96);
        expect(fluidAt(96, phone, 320)).toBe(40);
        expect(fluidAt(96, phone, 1280)).toBeCloseTo(96, 1);
        expect(fluidAt(96, phone, 1440)).toBe(96);
        // A ten-letter word (about 0.6em a letter) fits 320px less margins.
        expect(10 * 0.6 * fluidAt(96, phone, 320)).toBeLessThanOrEqual(
            320 - 2 * 20,
        );
        expect(textSize(96)).toBe(
            "clamp(40px, calc(21.333px + 5.833vw), 96px)",
        );
    });

    it("never shrinks below 12px, and leaves small sizes as set", () => {
        for (const px of [12, 13, 16, 20, 21, 46, 120]) {
            const phone = phoneTextPx(px);
            expect(phone).toBeGreaterThanOrEqual(12);
            expect(phone).toBeLessThanOrEqual(Math.min(px, 40));
            expect(fluidAt(px, phone, 320)).toBeGreaterThanOrEqual(12);
        }
        expect(textSize(14)).toBe("14px");
        expect(textSize("s")).toBe("14px");
    });
});

const variables = (text?: object, box?: object) =>
    siteStyleVariables({
        ...defaultSiteStyle(),
        ...(text ? { text } : {}),
        ...(box ? { box } : {}),
    });

describe("the site's text and box", () => {
    it("carries nothing, and writes nothing, for a site with none", () => {
        const vars = variables();
        expect(
            Object.keys(vars).some((k) => k.startsWith("--site-choice-")),
        ).toBe(false);
        expect(levelStylesOf(vars)).toBeUndefined();
        const sheet = renderToStaticMarkup(<SiteTheme variables={vars} />);
        expect(sheet).not.toContain("--site-text-");
    });

    it("reaches every section's heading through the site's variables", () => {
        const vars = variables({
            heading: { family: "Fraunces", weight: 600 },
        });
        expect(levelStylesOf(vars)).toEqual({
            text: { heading: { family: "Fraunces", weight: 600 } },
        });
        const sheet = renderToStaticMarkup(<SiteTheme variables={vars} />);
        expect(sheet).toContain('--site-font-heading: "Fraunces"');
        expect(sheet).toContain("--site-text-heading-font-weight: 600;");
        expect(sheet).toContain(
            `:root [data-site-section] ${TEXT_SELECTORS.heading} {`,
        );
        expect(sheet).toContain("font-family: var(--site-font-heading);");
        expect(sheet).toContain(
            "font-weight: var(--site-text-heading-font-weight);",
        );
        // Never the publication's text: a value that is not one is dropped.
        const bad = renderToStaticMarkup(
            <SiteTheme
                variables={{
                    "--site-choice-text":
                        '{"heading":{"family":"x;}body{color:red"}}',
                }}
            />,
        );
        expect(bad).not.toContain("color:red");
        expect(bad).not.toContain("--site-text-");
    });

    it("draws a box's padding fluid, its words in the colour it names", () => {
        const css = levelTextRules(
            ":root",
            ":root [data-site-section]",
            {
                box: { padding: 160, colour: "fg", background: "tint" },
            },
            { look: undefined },
        );
        expect(css).toContain(
            "--site-section-padding: clamp(80px, calc(53.333px + 8.333vw), 160px);",
        );
        // The words' own colour: no variable reads itself.
        expect(css).not.toContain("--site-fg: var(--site-fg)");
        expect(css).toContain("--site-body: var(--site-fg);");
        expect(css).toContain("background-color: hsl(var(--site-tint));");
        const step = levelTextRules(
            ":root",
            ":root [data-site-section]",
            {
                box: { padding: "airy", margin: 0 },
            },
            { look: undefined },
        );
        expect(step).toContain("--site-section-padding: 65px;");
        expect(step).toContain("margin-block: 0px;");
    });
});

const hero = (heading: string, extra: object = {}) => ({
    type: "hero",
    content: { heading, subheading: "Fresh every morning", ...extra },
});

describe("one section's text", () => {
    it("changes only that section; its sibling keeps the site's", () => {
        const { container } = render(
            <PageSections
                sections={[
                    hero("Styled", {
                        frame: {
                            styles: { text: { heading: { size: "3xl" } } },
                        },
                    }),
                    hero("Plain"),
                ]}
            />,
        );
        const [styled, plain] = Array.from(
            container.querySelectorAll<HTMLElement>("[data-site-section]"),
        );
        const mark = styled.getAttribute("data-site-styled");
        expect(mark).toBeTruthy();
        expect(plain.hasAttribute("data-site-styled")).toBe(false);
        const at = `[data-site-styled="${mark}"]`;
        const sheet = container.querySelector("style")?.textContent ?? "";
        expect(sheet).toContain(
            `${at}${at} {\n                --site-text-heading-font-size: clamp(40px, calc(32px + 2.5vw), 64px);`,
        );
        const rule = `${at}${at}[data-site-section] ${TEXT_SELECTORS.heading}`;
        expect(sheet).toContain(`${rule} {`);
        const heading = (el: Element) => el.querySelector("h1, h2");
        expect(heading(styled)?.matches(rule)).toBe(true);
        expect(heading(plain)?.matches(rule)).toBe(false);
    });
});

describe("one element's text", () => {
    it("changes only that heading, inline", () => {
        const { container } = render(
            <PageSections
                sections={[
                    hero("Styled", {
                        fieldStyles: {
                            heading: { weight: 800, colour: "accent" },
                        },
                    }),
                    hero("Plain"),
                ]}
            />,
        );
        const marked = container.querySelectorAll("[data-site-field]");
        expect(marked).toHaveLength(1);
        expect(marked[0].textContent).toBe("Styled");
        expect(marked[0].getAttribute("style")).toBe(
            "font-weight: 800; color: hsl(var(--site-accent));",
        );
        // Nothing for a section without element styles, nor a field unstyled.
        expect(container.querySelector("style")).toBeNull();
    });

    it("drops a style whose field the section no longer has", () => {
        expect(elementTextStyle({ italic: true, tracking: "wide" })).toEqual({
            fontStyle: "italic",
            letterSpacing: "0.04em",
        });
        const { container } = render(
            <PageSections
                sections={[
                    hero("Plain", {
                        fieldStyles: { "items[3].quote": { weight: 800 } },
                    }),
                ]}
            />,
        );
        expect(container.querySelector("[data-site-field]")).toBeNull();
    });
});

import { contrastRatio } from "@saroh/block-contract";
import { getTemplate } from "@saroh/templates";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageSections } from "../../section-renderer";
import { templateRender } from "../../showcase/render";
import { ringSection } from "./index";
import { RING_CSS, ringRoot } from "./styles";

/** The Ring home page as its render draws it, from the board's sample. */
function home(): string {
    const render = templateRender("ring", "ring", "/");
    if (!render) throw new Error("no ring render");
    return renderToStaticMarkup(
        <PageSections
            sections={render.sections}
            siteName={render.name}
            bookHref="/book"
            plans={render.plans}
            packs={render.packs}
            fixtures={render.fixtures}
            look="ring"
        />,
    );
}

describe("Ring draws its board's sections (DEC-317, 22 Dec)", () => {
    const html = home();

    it("draws every board section with its own component, in the board's order", () => {
        const order = [
            "Welcome",
            "First class",
            "Disciplines",
            "Timetable",
            "Batches",
            "In numbers",
            "Memberships",
            "Class packs",
            "Coaches",
            "Gallery",
            "Members",
            "Location and hours",
            "Questions",
            "Book",
        ].map((label) => html.indexOf(`aria-label="${label}"`));
        expect(order.every((at) => at >= 0)).toBe(true);
        expect([...order].sort((a, b) => a - b)).toEqual(order);
        // None left to a house block, and none of Ironworks' drawn.
        expect(html).not.toContain('class="iw ');
    });

    it("binds the business's own data, not the board's words", () => {
        // The strip and the cards: the services read for the page.
        expect(html).toContain("rg-strip");
        expect(html).toContain("Kickboxing");
        // The week: a row a session, Book to the booking page on it.
        expect(html).toContain("Boxing fundamentals");
        expect(html).toContain("/book?service=");
        // A full class is inked and offers its waitlist.
        expect(html).toContain("rg-row rg-full");
        expect(html).toContain("Join waitlist");
        // The batches, the plans (the most chosen inked) and the packs.
        expect(html).toContain("After-work boxing");
        expect(html).toContain("Most members pick this");
        expect(html).toContain("Use within 45 days");
        // The next class with a place, from the day's read: the 6 pm is
        // full, so the 7 pm.
        expect(html).toContain("Next: Boxing fundamentals · Book");
    });

    it("counts its rounds on the page and keeps the board's line breaks", () => {
        // Classes, the week, batches, memberships, coaches, the visit.
        expect(html.match(/class="rg-rnd"/g)).toHaveLength(6);
        expect(RING_CSS).toContain("counter(rg-round,decimal-leading-zero)");
        expect(ringRoot(":root")).toContain("counter-reset: rg-round");
        expect(html).toContain("This week&#x27;s\ncard");
        expect(RING_CSS).toContain("white-space:pre-line");
        // The starred words are marked for the red and the outline.
        expect(html).toMatch(/<em data-site-em[^>]*>.*Chin down\./);
    });
});

describe("the looks' kit", () => {
    it("is plain data a server component can read", () => {
        // From a client module the server gets a reference, not the kit,
        // and every Ring section fell back to the house block (22 Dec).
        const source = readFileSync(join(__dirname, "../kit.ts"), "utf8");
        expect(source).not.toContain('"use client"');
    });
});

describe("Ring's empty and waiting states", () => {
    const ctx = {
        apiUrl: "https://api.example.com",
        first: false,
        heroLevel: 2 as const,
    };
    const draw = (type: string, content: unknown, more = {}) =>
        renderToStaticMarkup(
            <>{ringSection(type, content, { ...ctx, ...more })}</>,
        );

    it("says on the canvas what a live read will show", () => {
        expect(
            draw("timetable", { variant: "days", title: "This week" }),
        ).toContain("shows here on your live site");
        expect(
            draw("servicesList", { variant: "photoCards", serviceIds: ["x"] }),
        ).toContain("show here on your live site");
        expect(draw("visitUs", { variant: "map" })).toContain(
            "show here on your live site",
        );
    });

    it("says the merchant's empty words for a week with no classes", () => {
        expect(
            draw(
                "timetable",
                { variant: "days", emptyText: "No classes this week." },
                {
                    timetable: {
                        timezone: "Asia/Kolkata",
                        days: ["2026-10-13"],
                        sessions: [],
                    },
                },
            ),
        ).toContain("No classes this week.");
    });

    it("draws nothing for a list with no classes, coaches, photos or quotes", () => {
        expect(
            draw(
                "servicesList",
                { variant: "photoCards", serviceIds: ["x"] },
                { services: [] },
            ),
        ).toBe("");
        expect(draw("person", { variant: "team", name: "" })).toBe("");
        expect(draw("gallery", { images: [] })).toBe("");
        expect(draw("testimonials", { items: [] })).toBe("");
    });

    it("hands a layout it has no drawing for back to the house block", () => {
        expect(
            ringSection("features", { variant: "grid", items: [] }, ctx),
        ).toBeUndefined();
        expect(ringSection("richText", { value: "" }, ctx)).toBeUndefined();
    });

    it("sets a long figure small, so a placeholder never runs over", () => {
        const band = draw("features", {
            variant: "band",
            items: [
                { value: "40", title: "Heavy bags" },
                { value: "2019", title: "Since" },
                { value: "Your first number", title: "Say what it counts" },
            ],
        });
        expect(band.match(/data-len="(.)"/g)).toEqual([
            'data-len="s"',
            'data-len="m"',
            'data-len="l"',
        ]);
    });
});

describe("Ring's motion and contrast (DEC-317)", () => {
    it("moves only for a visitor who has not asked for less", () => {
        const outside = RING_CSS.replace(
            /@media \(prefers-reduced-motion: no-preference\)\{[\s\S]*?\n\}/,
            "",
        ).replace(/@keyframes[^{]*\{[^{}]*\{[^}]*\}\s*\}/g, "");
        expect(outside).not.toMatch(
            /(?<!text-)transform:|transition|animation:/,
        );
        expect(RING_CSS).not.toContain("opacity:0");
        expect(RING_CSS).not.toContain("animation-timeline");
        // One loop: the strip of classes slides (owner, 23 Dec 2026), only
        // for a visitor who has not asked for less, and stops under the
        // pointer and a focused name.
        expect(RING_CSS.match(/infinite/g)).toHaveLength(1);
        expect(outside).not.toContain("infinite");
        expect(RING_CSS).toContain("animation-play-state:paused");
    });

    it("keeps its words at 4.5:1 on each ground of the sample palette", () => {
        const ink = "#111111";
        const bone = "#EDE7DC";
        const palette = getTemplate("ring")?.styles?.[0]?.style.palette;
        if (!palette?.ctaBg || !palette.ctaFg) throw new Error("ring");
        // White on the red fill; the bright red as words on the ink.
        expect(
            contrastRatio(palette.ctaFg, palette.ctaBg),
        ).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(palette.accent, ink)).toBeGreaterThanOrEqual(4.5);
        // The quiet line: the body grey on ink, the ink mix on bone
        // (76% ink, the board's #45413A).
        expect(contrastRatio("#CFC8BB", ink)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio("#45413A", bone)).toBeGreaterThanOrEqual(4.5);
        expect(RING_CSS).toContain(
            "--bone-mk:color-mix(in srgb,var(--rg-ink) 76%,var(--rg-bone))",
        );
        // On bone the focus ring is the ink, where the red would not show.
        expect(RING_CSS).toContain("--focus:var(--rg-ink)");
    });
});

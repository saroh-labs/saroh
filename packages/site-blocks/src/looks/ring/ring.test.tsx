import { contrastRatio } from "@saroh/block-contract";
import { getTemplate } from "@saroh/templates";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageSections } from "../../section-renderer";
import { FIXTURE_NOW } from "../../showcase/fixtures";
import { templateRender } from "../../showcase/render";
import { RingFooter } from "./footer";
import { RingHeader } from "./header";
import { ringSection } from "./index";
import { RING_CSS, ringRoot } from "./styles";
import { RING_WORDS } from "./words";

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
        // A batch's own line under its name, where it has one.
        expect(html).toContain(
            '<p class="mk rg-bdesc">Fundamentals, same group every week.</p>',
        );
        expect(html).toContain("Most members pick this");
        expect(html).toContain("Use within 45 days");
        // The next class with a place, from the day's read at the
        // board's 6:05: the 6:30.
        expect(html).toContain("Next: Fight fit · Book");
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

describe("Ring's sample is its board's (DEC-317, DEC-318)", () => {
    const html = home();

    it("draws the board's three coaches, each plan's own lines and the business's pick", () => {
        expect(html.match(/class="rg-slab"/g)).toHaveLength(3);
        expect(html).toContain("Gloves and wraps to borrow");
        expect(html).toContain("Open mat on Sundays");
        expect(html).toContain("Most members pick this");
        expect(html).toContain("Drop in without a membership.");
    });

    it("filters the week by discipline and says each class's level", () => {
        for (const chip of ["Boxing", "Kickboxing", "MMA", "Fight fit"]) {
            expect(html).toContain(`>${chip}</button>`);
        }
        expect(html).not.toContain(">Boxing fundamentals</button>");
        expect(html).toMatch(/Beginner · 60 min|60 min · Beginner/);
    });
});

describe("Ring's own words", () => {
    it("lists three days with commas, a run and a pair as the batches do", () => {
        expect(RING_WORDS.days?.([1, 3, 5])).toBe("Mon, Wed, Fri");
        expect(RING_WORDS.days?.([1, 2, 3, 4, 5])).toBe("Mon to Fri");
        expect(RING_WORDS.days?.([6, 0])).toBe("Sat and Sun");
    });

    it("puts the time in the bar's label and the places in its line", () => {
        expect(RING_WORDS.barLabelAt?.("19:00")).toBe("Next class · 7 pm");
        expect(RING_WORDS.barLabelAt?.("06:30")).toBe("Next class · 6:30 am");
        expect(RING_WORDS.barLine("Boxing fundamentals", "19:00", 5)).toBe(
            "Boxing fundamentals · 5 left",
        );
        expect(RING_WORDS.barLine("Open mat", "09:00", null)).toBe("Open mat");
    });

    it("names the map's pin by the name's mark", () => {
        expect(RING_WORDS.mapName("Southpaw Boxing Co.")).toBe("Southpaw");
        expect(RING_WORDS.mapName("Jab")).toBe("Jab");
    });
});

describe("Ring's own header and footer (board 1, board 14)", () => {
    const render = templateRender("ring", "ring", "/");
    if (!render) throw new Error("no ring render");

    it("draws the header: the initial in its disc, the name split, the menu, the main button", () => {
        const html = renderToStaticMarkup(
            <RingHeader
                name="Southpaw Boxing Co."
                homeHref="/"
                items={[{ label: "Classes", href: "/classes" }]}
                action={{ label: "Book a free class", href: "/book" }}
                logo={null}
                account={<button type="button">Sign in</button>}
                menu={<button type="button" data-site-menu-button="" />}
                basePath=""
            />,
        );
        expect(html).toContain("data-site-header");
        expect(html).toContain('aria-label="Southpaw Boxing Co., home"');
        expect(html).toContain(
            '<span class="rg-hd-disc" aria-hidden="true">S</span>',
        );
        expect(html).toContain(
            'Southpaw<br/><span class="rg-hd-tag">Boxing Co.</span>',
        );
        expect(html).toContain(">Classes</a>");
        expect(html).toContain("data-site-header-action");
        expect(html).toContain("Book a free class");
        expect(html).toContain("data-site-menu-button");
    });

    it("draws the business's own mark in place of the disc", () => {
        const html = renderToStaticMarkup(
            <RingHeader
                name="Jab"
                homeHref="/"
                items={[]}
                action={null}
                logo="https://example.com/mark.png"
                menu={null}
                basePath=""
            />,
        );
        expect(html).toContain("data-site-logo");
        expect(html).not.toContain("rg-hd-disc");
        expect(html).not.toContain("rg-hd-tag");
    });

    it("draws the footer: Visit linked, the menu less the jump to Visit, where to follow, and what a footer keeps", () => {
        const html = renderToStaticMarkup(
            <RingFooter
                name={render.name}
                line="Indiranagar, Bengaluru"
                block={null}
                contact={render.contact}
                session={null}
                basePath=""
                navigation={[
                    { label: "Classes", href: "/#classes" },
                    { label: "Visit", href: "/#visit" },
                ]}
                policies={[{ label: "Privacy", href: "/privacy" }]}
                action={null}
                now={new Date(FIXTURE_NOW)}
                closing={<a href="https://example.com">Made with Saroh</a>}
                cookieChoices={false}
                owner={<span>Sold by Sample Pvt Ltd</span>}
            />,
        );
        expect(html).toContain("data-site-footer");
        expect(html).toContain('id="site-visit"');
        expect(html).toContain(">Southpaw</span>");
        expect(html).toContain("Boxing Co. · Indiranagar, Bengaluru");
        // The address on its own lines, each to the map; the phone; the email.
        expect(html).toContain(
            "https://www.google.com/maps/search/?api=1&amp;query=14%2C%2012th%20Main",
        );
        expect(html).toContain(">Indiranagar, Bengaluru 560038</a>");
        expect(html).toContain('href="tel:98"');
        expect(html).toContain('href="mailto:hello@example.com"');
        expect(html).toContain(">Classes</a>");
        expect(html).not.toContain(">Visit</a>");
        expect(html).toContain(">Instagram</a>");
        expect(html).toContain(">YouTube</a>");
        expect(html).not.toContain(">WhatsApp</a>");
        expect(html).toContain("© 2026 Southpaw Boxing Co.");
        expect(html).toContain("Made with Saroh");
        expect(html).toContain(">Privacy</a>");
        expect(html).toContain("Sold by Sample Pvt Ltd");
    });

    it("keeps the phone bar off a desk and hides nothing a board does not", () => {
        expect(RING_CSS).toContain(
            "@media (max-width:699.98px){.rg.rg.rg-bar{display:flex}}",
        );
        expect(RING_CSS).toContain("@media (pointer:coarse)");
    });
});

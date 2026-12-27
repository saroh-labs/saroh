import { contrastRatio } from "@saroh/block-contract";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageSections } from "../../section-renderer";
import { templateRender } from "../../showcase/render";
import { PulseFooter } from "./footer";
import { pulseSection } from "./index";
import { PULSE_CSS } from "./styles";

/** The Pulse home page as its render draws it, from the board's sample. */
function home(): string {
    const render = templateRender("pulse", "pulse", "/");
    if (!render) throw new Error("no pulse render");
    return renderToStaticMarkup(
        <PageSections
            sections={render.sections}
            siteName={render.name}
            bookHref="/book"
            plans={render.plans}
            packs={render.packs}
            fixtures={render.fixtures}
            look="pulse"
        />,
    );
}

describe("Pulse draws its board's sections (DEC-317, 22 Dec)", () => {
    const html = home();

    it("draws every board section with its own component, in order", () => {
        const order = [
            "Welcome",
            "First class",
            "Disciplines",
            "Timetable",
            "Batches",
            "Memberships",
            "Class packs",
            "Coaches",
            "In numbers",
            "Gallery",
            "Members",
            "Location and hours",
            "Questions",
            "Book",
        ].map((label) => html.indexOf(`aria-label="${label}"`));
        expect(order.every((at) => at >= 0)).toBe(true);
        expect([...order].sort((a, b) => a - b)).toEqual(order);
        // Ironworks' sections under Pulse's own names, and so its sheet.
        expect(html).not.toMatch(/class="[^"]*\biw\b/);
        expect(html).not.toContain("iw-");
    });

    it("binds the business's own data, not the board's words", () => {
        // The classes row and tiles: the services read for the page.
        expect(html).toContain("pz-strip");
        expect(html).toContain("Contemporary");
        // The week: a row a session, Book to the booking page on it.
        expect(html).toContain("Zumba Morning");
        expect(html).toContain("/book?service=");
        // A full class offers its waitlist.
        expect(html).toContain("Join waitlist");
        // The batches, the plans (the most chosen raised) and the pack.
        expect(html).toContain("Morning HIIT");
        // The board's one line: the coach, then the batch's own words.
        expect(html).toContain(
            "With Kabir Shah. Five mornings, one crew. Same spot on the floor every day.",
        );
        // The business's own pick (DEC-318), tagged in the board's words.
        expect(html).toContain("Most picked");
        expect(html).toContain("Bring a friend once a month");
        expect(html).toContain("10-class pack");
        // The next class to book, from the day's read.
        expect(html).toContain("Hip-hop Choreo · 7:30 pm");
    });

    it("draws the week as its board does (DEC-318's fields in it)", () => {
        // The render's day is the first tab, said as the board says it.
        expect(html).toMatch(/aria-selected="true"[^>]*>Today</);
        // The filter is the disciplines, not every class's name.
        expect(html).toContain("All styles");
        expect(html).toMatch(/aria-pressed="false"[^>]*>Dance</);
        expect(html).not.toMatch(/aria-pressed="false"[^>]*>HIIT Burn</);
        // A coach by name alone, the class's level after its length.
        expect(html).toContain("Kabir Shah · 45 min");
        expect(html).toContain('<span class="pz-level">All levels</span>');
        // The last few places are marked for the pink.
        expect(html).toMatch(/class="pz-places pz-low">3 places left/);
        expect(html).toMatch(/class="pz-places">6 places left/);
    });

    it("lays out batches, the pack, Visit and the closing as its board", () => {
        // A batch: the time in two sizes, both actions (its line is above).
        expect(html).toMatch(/pz-btime">6:30<small>am<\/small>/);
        expect(html.match(/>See dates</g)).toHaveLength(3);
        // The pack says what it is for, under one label.
        expect(html).toContain('<p class="lb">Class pack</p>');
        expect(html).toContain("Share it with a friend.");
        // Visit: days that keep the same hours said once, today's marked.
        expect(html).toContain("Mon to Fri · Today");
        expect(html).toContain("6:00 am to 10:00 pm");
        expect(html).toContain(">Saturday<");
        expect(html).toContain("Open in Maps");
        // The closing: its line, and the one button.
        expect(html).toContain(
            "Your first class is free. Pick a time that suits you.",
        );
        expect(html).not.toContain("Ask us on WhatsApp");
    });

    it("keeps the board's line breaks and its outlined words", () => {
        expect(html).toContain("Move to\nthe beat.");
        expect(html).toContain("<em data-site-em");
        expect(PULSE_CSS).toContain("white-space:pre-line");
    });

    it("labels its sections over their headings, from the content", () => {
        for (const label of ["This week", "Batches", "Memberships", "Visit"]) {
            expect(html).toContain(`>${label}</p>`);
        }
    });

    it("leaves other looks' sections to the house blocks", () => {
        const render = templateRender("ring", "ring", "/");
        const ring = renderToStaticMarkup(
            <PageSections
                sections={render?.sections ?? []}
                fixtures={render?.fixtures}
                look="ring"
            />,
        );
        expect(ring).not.toContain('class="pz ');
    });
});

describe("Pulse's empty and waiting states", () => {
    const ctx = {
        apiUrl: "https://api.example.com",
        first: false,
        heroLevel: 2 as const,
    };
    const draw = (type: string, content: unknown, more: object = {}) =>
        renderToStaticMarkup(
            <>{pulseSection(type, content, { ...ctx, ...more })}</>,
        );

    it("says on the canvas what a live read will show", () => {
        expect(
            draw("timetable", { variant: "days", title: "Timetable" }),
        ).toContain("shows here on your live site");
        expect(
            draw("servicesList", { variant: "photoCards", serviceIds: ["x"] }),
        ).toContain("show here on your live site");
    });

    it("holds the week's place while it loads", () => {
        const week = draw(
            "timetable",
            { variant: "days" },
            { siteId: "site_1" },
        );
        expect(week).toContain('role="status"');
        expect(week).toContain("pz-sk");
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

    it("draws nothing for a list with no classes, coaches or photos", () => {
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
            pulseSection("features", { variant: "grid", items: [] }, ctx),
        ).toBeUndefined();
        expect(pulseSection("richText", { value: "" }, ctx)).toBeUndefined();
    });
});

describe("Pulse's motion and contrast (DEC-317)", () => {
    it("moves only for a visitor who has not asked for less", () => {
        const outside = PULSE_CSS.replace(
            /@media \(prefers-reduced-motion: no-preference\)\{[\s\S]*?\n\}/,
            "",
        );
        expect(outside).not.toMatch(/transition|animation|@keyframes/);
        // No move outlasts the gym looks' ceiling, but the one loop: the
        // strip of styles slides (owner, 23 Dec 2026), stopped under the
        // pointer and a focused name.
        expect(
            PULSE_CSS.replace("animation:40s linear infinite", ""),
        ).not.toMatch(/\d(\.\d+)?s[ ;,}]/);
        expect(PULSE_CSS.match(/infinite/g)).toHaveLength(1);
        expect(PULSE_CSS).toContain("animation-play-state:paused");
        expect(outside).not.toMatch(/(?<!text-)transform:/);
        // An entrance never hides what it brings in, or waits for a scroll.
        expect(PULSE_CSS).not.toMatch(/opacity|visibility/);
        expect(PULSE_CSS).not.toContain("animation-timeline");
    });

    it("keeps the board's pairs at 4.5:1 on Pulse's palette", () => {
        // The board's own values, as the template's palette gives them.
        const ink = "#14092F";
        for (const [fg, bg] of [
            ["#FFFFFF", ink], // text on the page
            ["#E4DDFA", ink], // body on the page
            ["#FF3D8B", ink], // a label in the accent
            ["#FF3D8B", "#0C051F"], // the same on the deep ink
            [ink, "#FF3D8B"], // a pink button, the numbers band
            ["#FFFFFF", "#6C2BD9"], // the violet bands and cards
            [ink, "#FFFFFF"], // the first class's white band
            ["#6C2BD9", "#FFFFFF"], // its label
            ["#C9BFEF", "#0C051F"], // the swipe hint
        ] as const) {
            expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
        }
    });

    it("keeps the hero's line at 4.5:1 over its wash on a white photo", () => {
        // The line ends before 48% of the width, where the wash is at
        // least 55% of the ink over the duotone's lightest, the pink.
        const mix = (a: number[], b: number[], t: number) =>
            a.map((c, i) => Math.round(c * t + (b[i] ?? 0) * (1 - t)));
        const hex = (rgb: number[]) =>
            `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
        const ground = mix([20, 9, 47], [255, 61, 139], 0.55);
        expect(contrastRatio("#F1ECFF", hex(ground))).toBeGreaterThanOrEqual(
            4.5,
        );
        expect(PULSE_CSS).toContain("var(--pz-ink) 55%,transparent) 48%");
    });
});

describe("Pulse's footer (board 16)", () => {
    const render = templateRender("pulse", "pulse", "/");
    const html = renderToStaticMarkup(
        <PulseFooter
            name="Pulse Dance Studio"
            line="Dance, Zumba and HIIT."
            block={null}
            contact={render?.contact ?? null}
            session={null}
            basePath=""
            navigation={[
                { label: "Classes", href: "/#classes" },
                { label: "Visit", href: "/#visit" },
            ]}
            policies={[{ label: "Privacy", href: "/privacy" }]}
            action={null}
            now={new Date("2026-10-13T05:00:00.000Z")}
            closing={<span>Made with Saroh</span>}
            cookieChoices={false}
            owner={<span>Sold by Sample Pvt Ltd</span>}
        />,
    );

    it("keeps what every footer keeps", () => {
        expect(html).toContain("data-site-footer");
        expect(html).toContain('id="site-visit"');
        expect(html).toContain("Made with Saroh");
        expect(html).toContain("Sold by Sample Pvt Ltd");
        expect(html).toContain('href="/privacy"');
    });

    it("draws the board's columns from the business's own facts", () => {
        // The name broken after its first word, then the year.
        expect(html).toContain("<span>Pulse</span> Dance Studio");
        expect(html).toContain("© 2026 Pulse Dance Studio");
        // Studio is the menu, less the entry that lands on this footer.
        expect(html).toContain('href="/#classes"');
        expect(html).not.toContain('href="/#visit"');
        // Hours said once for days that keep them; email, phone, marks.
        expect(html).toContain("Mon to Fri <span>6 am to 10 pm</span>");
        expect(html).toContain("mailto:hello@example.com");
        expect(html).toContain('data-social="instagram"');
        expect(html).not.toContain('data-social="whatsapp"');
    });
});

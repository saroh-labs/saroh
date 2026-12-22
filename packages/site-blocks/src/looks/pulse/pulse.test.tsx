import { contrastRatio } from "@saroh/block-contract";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageSections } from "../../section-renderer";
import { templateRender } from "../../showcase/render";
import { pulseSection } from "./index";
import { hoursLines } from "./sections";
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
            "Classes",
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
        expect(html).not.toContain('class="iw ');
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
        expect(html).toContain("See dates");
        expect(html).toContain("Most picked");
        expect(html).toContain("Bring a friend once a month");
        expect(html).toContain("10-class pack");
        // The next class to book, from the day's read.
        expect(html).toContain("Hip-hop Choreo · 7:30 pm");
        // The hours, days with the same hours as one line.
        expect(html).toContain("Mon to Fri");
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

describe("Pulse's words", () => {
    it("says the week's hours as the board's card does", () => {
        const day = (d: string, open: string, close: string) => ({
            day: d as "MON",
            open,
            close,
            closed: false,
        });
        expect(
            hoursLines([
                day("MON", "06:00", "22:00"),
                day("TUE", "06:00", "22:00"),
                day("WED", "06:00", "22:00"),
                day("SAT", "07:00", "21:00"),
                { ...day("SUN", "00:00", "00:00"), closed: true },
            ]).map((l) => `${l.label}: ${l.hours}`),
        ).toEqual([
            "Mon to Wed: 6:00 am to 10:00 pm",
            "Saturday: 7:00 am to 9:00 pm",
            "Sunday: Closed",
        ]);
    });
});

describe("Pulse's motion and contrast (DEC-317)", () => {
    it("moves only for a visitor who has not asked for less", () => {
        const outside = PULSE_CSS.replace(
            /@media \(prefers-reduced-motion: no-preference\)\{[\s\S]*?\n\}/,
            "",
        );
        expect(outside).not.toMatch(/transition|animation|@keyframes/);
        expect(outside).not.toMatch(/(?<!text-)transform:/);
        // An entrance never hides what it brings in, or waits for a scroll.
        expect(PULSE_CSS).not.toContain("opacity:0");
        expect(PULSE_CSS).not.toContain("animation-timeline");
        expect(PULSE_CSS).not.toMatch(/animation:[^;}]*infinite/);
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

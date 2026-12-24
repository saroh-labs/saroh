import { contrastRatio } from "@saroh/block-contract";
import { clubTemplate } from "@saroh/templates";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { dressRules } from "../../look-dress";
import { PageSections } from "../../section-renderer";
import { templateRender } from "../../showcase/render";
import { clubSection } from "./index";
import { CLUB_CSS } from "./styles";

/** The Club home page as its render draws it, from the board's sample. */
function home(): string {
    const render = templateRender("club", "club", "/");
    if (!render) throw new Error("no club render");
    return renderToStaticMarkup(
        <PageSections
            sections={render.sections}
            siteName={render.name}
            bookHref="/book"
            plans={render.plans}
            packs={render.packs}
            fixtures={render.fixtures}
            reach={render.reach}
            look="club"
        />,
    );
}

describe("Club draws its board's sections (DEC-317, 22 Dec)", () => {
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
    });

    it("binds the business's own data, not the board's words", () => {
        // The floors: the services read for the page, the owner's button.
        expect(html).toContain("Finnish sauna, two cold plunges");
        expect(html).toContain("Explore");
        // The week: a row a session, Book to the booking page on it.
        expect(html).toContain("Strength Foundations");
        expect(html).toContain("/book?service=");
        expect(html).toContain("6 places left");
        // A full class offers its waitlist.
        expect(html).toContain("Join waitlist");
        // The batches, the plans (the business's pick on the green, with
        // what it says each includes: DEC-318) and packs.
        expect(html).toContain("Morning strength");
        expect(html).toContain("5 places in this batch");
        expect(html).toContain('class="cl-pcard cl-hi"');
        expect(html).toContain(">Most chosen<");
        expect(html).toContain("Sauna and cold plunge, daily");
        expect(html).toContain("Five recovery visits");
        // The week's hours said in runs, today's marked.
        expect(html).toContain("Mon to Fri · today");
        expect(html).toContain("5:30 am to 11:00 pm");
        // The timetable: a header row, the disciplines to show by, the
        // 24-hour clock, and no Room column while no class names a room.
        expect(html).toContain('<li class="cl-rowhead lb" aria-hidden="true">');
        expect(html).toMatch(/aria-pressed="false"[^>]*>Recovery</);
        expect(html).toContain('<span class="se cl-t">06:00</span>');
        expect(html).not.toContain(">Room<");
        // The gallery's way into every photo, the lead quote's italic.
        expect(html).toContain("All photos");
        expect(html).toMatch(
            /<\/span>and the sauna after it\.<span data-site-em-mark/,
        );
    });

    it("sets a heading's starred words in the italic, on its own lines", () => {
        expect(html).toContain("Train well.\n<em data-site-em");
        expect(html).toMatch(/The <em data-site-em[^>]*>.*timetable\./);
        expect(CLUB_CSS).toContain("white-space:pre-line");
        expect(dressRules(":root", "club")).toContain("font-style: italic;");
    });

    it("labels each section as the board does, in the owner's words", () => {
        for (const label of [
            "First visit",
            "This week",
            "Standing sessions",
            "Membership",
            "Coaches",
            "Visit",
            "Questions",
        ]) {
            expect(html).toContain(`<p class="ix">${label}</p>`);
        }
        // Nothing is counted, and a section with no label has no marker.
        expect(html).not.toContain(">Round<");
    });

    it("is drawn with its own components, none of the pilot's markup", () => {
        expect(html).not.toMatch(/class="[^"]*\biw\b/);
        expect(html).toContain('class="cl cl-s cl-tt"');
        // The batches' band is its block's own frame, in Club's names.
        expect(html).toContain('class="cl cl-pad cl-batches"');
    });

    it("draws a Room column only for a week that names rooms", () => {
        const week = templateRender("club", "club", "/")?.fixtures.timetable;
        if (!week) throw new Error("no sample week");
        const withRooms = {
            ...week,
            sessions: week.sessions.map((s) => ({ ...s, room: "Floor 1" })),
        };
        const drawn = renderToStaticMarkup(
            <>
                {clubSection(
                    "timetable",
                    { variant: "days", title: "The week" },
                    {
                        apiUrl: "https://api.example.com",
                        first: false,
                        heroLevel: 2,
                        timetable: withRooms,
                        bookHref: "/book",
                    },
                )}
            </>,
        );
        expect(drawn).toContain("<span>Room</span>");
        expect(drawn).toContain('<span class="cl-rm">Floor 1</span>');
    });

    it("leaves other looks' sections to the house blocks", () => {
        const render = templateRender("flow", "flow", "/");
        const flow = renderToStaticMarkup(
            <PageSections
                sections={render?.sections ?? []}
                fixtures={render?.fixtures}
                look="flow"
            />,
        );
        expect(flow).not.toContain('class="cl ');
    });
});

describe("Club's empty and waiting states", () => {
    const ctx = {
        apiUrl: "https://api.example.com",
        first: false,
        heroLevel: 2 as const,
    };
    const draw = (type: string, content: unknown, more = {}) =>
        renderToStaticMarkup(
            <>{clubSection(type, content, { ...ctx, ...more })}</>,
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

    it("waits with the rows' shape while a live week loads", () => {
        expect(
            draw("timetable", { variant: "days" }, { siteId: "site" }),
        ).toContain("Loading this week");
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

    it("draws nothing for a list with no classes, coaches or quotes", () => {
        expect(
            draw(
                "servicesList",
                { variant: "photoCards", serviceIds: ["x"] },
                { services: [] },
            ),
        ).toBe("");
        expect(draw("person", { variant: "roster", name: "" })).toBe("");
        expect(draw("gallery", { images: [] })).toBe("");
        expect(draw("testimonials", { items: [] })).toBe("");
    });

    it("hands a layout it has no drawing for back to the house block", () => {
        expect(
            clubSection("features", { variant: "grid", items: [] }, ctx),
        ).toBeUndefined();
        expect(clubSection("richText", { value: "" }, ctx)).toBeUndefined();
        expect(
            clubSection("hero", { variant: "none", heading: "x" }, ctx),
        ).toBeUndefined();
    });
});

describe("Club's motion and contrast (DEC-317)", () => {
    it("moves only for a visitor who has not asked for less", () => {
        const outside = CLUB_CSS.replace(
            /@media \(([^)]*and \()?prefers-reduced-motion: no-preference\)\{[\s\S]*?\n\}/g,
            "",
        ).replace(/@keyframes[^{]*\{[^{}]*\{[^}]*\}\s*\}/g, "");
        expect(outside).not.toMatch(
            /(?<!text-)transform:|transition|animation:/,
        );
        expect(CLUB_CSS).not.toContain("opacity");
        expect(CLUB_CSS).not.toContain("animation-timeline");
    });

    const palette = clubTemplate.styles?.[0]?.style.palette;
    if (!palette) throw new Error("no club palette");
    const rgb = (hex: string) =>
        [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    /** `top` at `share` over `under`, as `color-mix(in srgb …)` gives. */
    const mix = (top: string, share: number, under: string) =>
        `#${rgb(top)
            .map((c, i) =>
                Math.round(c * share + (rgb(under)[i] ?? 0) * (1 - share))
                    .toString(16)
                    .padStart(2, "0"),
            )
            .join("")}`;

    it("keeps the hero's line at 4.5:1 over its wash on a white photo", () => {
        // The line starts 12% up a desk's hero and 32% up a phone's; the
        // wash there is at least 60% of the hero's ground (88% at the
        // foot, 50% at 40% on a desk and 54% on a phone).
        const { heroBg = "", heroFg = "" } = palette;
        const ground = mix(heroBg, 0.6, "#FFFFFF");
        expect(contrastRatio(heroFg, ground)).toBeGreaterThanOrEqual(4.5);
        expect(CLUB_CSS).toContain("var(--cl-hero) 54%,transparent) 40%");
        expect(88 - (88 - 54) * (32 / 40)).toBeGreaterThanOrEqual(60);
        expect(88 - (88 - 50) * (12 / 40)).toBeGreaterThanOrEqual(60);
    });

    it("reads at 4.5:1 on each of its grounds", () => {
        const { bg, surface = "", fg, muted = "", accent, accentFg } = palette;
        // The page and the paper: the ink, the quiet text, the green.
        for (const ground of [bg, surface]) {
            for (const ink of [fg, muted, accent]) {
                expect(contrastRatio(ink, ground)).toBeGreaterThanOrEqual(4.5);
            }
        }
        // The ink band: its quiet text, and its lighter green's fallback.
        expect(contrastRatio(mix(bg, 0.83, fg), fg)).toBeGreaterThanOrEqual(
            4.5,
        );
        expect(contrastRatio(mix(accent, 0.4, bg), fg)).toBeGreaterThanOrEqual(
            4.5,
        );
        // The green band and the most chosen plan: its label and words.
        expect(contrastRatio(accentFg, accent)).toBeGreaterThanOrEqual(4.5);
        expect(
            contrastRatio(mix(accentFg, 0.8, accent), accent),
        ).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps every control at 44px or more", () => {
        expect(CLUB_CSS).toMatch(/\.cl-chip\{min-height:44px/);
        expect(CLUB_CSS).toMatch(/\.cl-sm\{min-height:46px/);
        expect(CLUB_CSS).toMatch(/\.cl-one\{min-height:44px/);
        expect(CLUB_CSS).toMatch(/\.cl-arrowlink\{[^}]*min-height:44px/);
        // The phone's bar and the packs' buttons.
        expect(CLUB_CSS).toMatch(/\.cl-bar \.cl-btn\{[^}]*min-height:52px/);
        expect(CLUB_CSS).toMatch(/\.cl-packs \.cl-btn\{min-height:46px/);
    });
});

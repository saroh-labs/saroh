import { contrastRatio } from "@saroh/block-contract";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageSections } from "../../section-renderer";
import { templateRender } from "../../showcase/render";
import { clockParts, nextClassOf, placesWords } from "./data";
import { IronworksFooter } from "./footer";
import { ironworksSection } from "./index";
import { validity } from "./prices";
import { IRONWORKS_CSS } from "./styles";
import { IRON_WORDS } from "./words";

/** The Ironworks home page as its render draws it, from the board's sample. */
function home(): string {
    const render = templateRender("ironworks", "ironworks", "/");
    if (!render) throw new Error("no ironworks render");
    return renderToStaticMarkup(
        <PageSections
            sections={render.sections}
            siteName={render.name}
            bookHref="/book"
            plans={render.plans}
            packs={render.packs}
            fixtures={render.fixtures}
            look="ironworks"
        />,
    );
}

describe("Ironworks draws its board's sections (DEC-317, 22 Dec)", () => {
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
        // The classes strip and cards: the services read for the page.
        expect(html).toContain("iw-strip");
        expect(html).toContain("Olympic lifting");
        // The week: a row a session, Book to the booking page on it.
        expect(html).toContain("Barbell basics");
        expect(html).toContain("/book?service=");
        // A full class offers its waitlist.
        expect(html).toContain("Join waitlist");
        // The batches, the plans (the most chosen inked) and the packs.
        expect(html).toContain("Morning strength");
        expect(html).toContain("Most members pick this");
        expect(html).toContain("Use within 45 days");
        // The next class to book, from the day's read.
        expect(html).toContain("Next class");
    });

    it("draws the gym data the reads carry (DEC-318)", () => {
        // A plan's own features, ticked; the business's pick inked.
        expect(html).toContain("Unlimited coached classes");
        expect(html).toMatch(/iw-hi[^>]*>[\s\S]*?Coached strength/);
        // The chips are disciplines, and a row says its class's level.
        expect(html).toContain(">Olympic lifting</button>");
        expect(html).not.toContain(">Barbell basics</button>");
        expect(html).toContain("Beginner · 60 min");
    });

    it("says its board's own words over the shared ones", () => {
        expect(IRON_WORDS.days?.([1, 2, 3, 4, 5])).toBe("Mon to Fri");
        expect(IRON_WORDS.days?.([1, 3, 5])).toBe("Mon, Wed, Fri");
        expect(IRON_WORDS.days?.([6, 0])).toBe("Sat and Sun");
        expect(IRON_WORDS.mapName("Ironworks Strength Club")).toBe("Ironworks");
        expect(IRON_WORDS.barLine("Barbell basics", "06:30", 4)).toBe(
            "Barbell basics · 6:30 am · 4 left",
        );
        // The strip: a run a visitor reads, and its hidden copy.
        expect(html.match(/iw-strip-run/g)).toHaveLength(2);
        expect(html).toContain('class="iw-strip-run" aria-hidden="true"');
    });

    it("draws the board's footer from the site's own facts", () => {
        const footer = renderToStaticMarkup(
            <IronworksFooter
                name="Ironworks Strength Club"
                line={null}
                block={null}
                contact={{
                    phone: "98XXX XXXXX",
                    email: "hello@example.com",
                    address: null,
                    places: [{ name: null, address: "Plot 18\nGurugram" }],
                    social: [
                        {
                            network: "instagram",
                            url: "https://www.instagram.com/example",
                        },
                    ],
                }}
                session={null}
                basePath=""
                navigation={[
                    { label: "Timetable", href: "/#timetable" },
                    { label: "Visit", href: "/#visit" },
                ]}
                policies={[{ label: "Privacy", href: "/privacy" }]}
                action={null}
                now={new Date("2026-10-13T05:00:00Z")}
                closing={null}
                cookieChoices={false}
                owner={null}
            />,
        );
        expect(footer).toContain('data-site-footer=""');
        expect(footer).toContain('id="site-visit"');
        // The address a line a row, each to the map; the menu less Visit.
        expect(footer.match(/google\.com\/maps/g)).toHaveLength(2);
        expect(footer).toContain(">Timetable</a>");
        expect(footer).not.toContain(">Visit</a>");
        expect(footer).toContain("mailto:hello@example.com");
        expect(footer).toContain("Instagram");
        expect(footer).toContain("Privacy");
        expect(footer).toContain("© 2026 Ironworks Strength Club");
    });

    it("keeps the board's line breaks in its display headings", () => {
        expect(html).toContain("This week\non the floor");
        expect(IRONWORKS_CSS).toContain("white-space:pre-line");
    });

    it("leaves other looks' sections to the house blocks", () => {
        // Club: Ring draws its own too (`looks/ring`).
        const render = templateRender("club", "club", "/");
        const club = renderToStaticMarkup(
            <PageSections
                sections={render?.sections ?? []}
                fixtures={render?.fixtures}
                look="club"
            />,
        );
        expect(club).not.toContain('class="iw ');
    });
});

describe("Ironworks' empty and waiting states", () => {
    const ctx = {
        apiUrl: "https://api.example.com",
        first: false,
        heroLevel: 2 as const,
    };

    it("says on the canvas what a live read will show", () => {
        const week = renderToStaticMarkup(
            <>
                {ironworksSection(
                    "timetable",
                    { variant: "days", title: "This week" },
                    ctx,
                )}
            </>,
        );
        expect(week).toContain("shows here on your live site");
    });

    it("says the merchant's empty words for a week with no classes", () => {
        const week = renderToStaticMarkup(
            <>
                {ironworksSection(
                    "timetable",
                    { variant: "days", emptyText: "No classes this week." },
                    {
                        ...ctx,
                        timetable: {
                            timezone: "Asia/Kolkata",
                            days: ["2026-10-13"],
                            sessions: [],
                        },
                    },
                )}
            </>,
        );
        expect(week).toContain("No classes this week.");
    });

    it("draws nothing for a list with no classes, coaches or quotes", () => {
        const none = (type: string, content: unknown) =>
            renderToStaticMarkup(
                <>
                    {ironworksSection(type, content, { ...ctx, services: [] })}
                </>,
            );
        expect(
            none("servicesList", { variant: "photoCards", serviceIds: ["x"] }),
        ).toBe("");
        expect(none("person", { variant: "roster", name: "" })).toBe("");
        expect(none("gallery", { images: [] })).toBe("");
    });

    it("hands a layout it has no drawing for back to the house block", () => {
        expect(
            ironworksSection("features", { variant: "grid", items: [] }, ctx),
        ).toBeUndefined();
        expect(
            ironworksSection("richText", { value: "" }, ctx),
        ).toBeUndefined();
    });
});

describe("Ironworks' words", () => {
    it("sets times and places as the board does", () => {
        expect(clockParts("06:30")).toEqual({ t: "6:30", ap: "am" });
        expect(clockParts("19:00")).toEqual({ t: "7:00", ap: "pm" });
        expect(clockParts("00:15")).toEqual({ t: "12:15", ap: "am" });
        expect(placesWords(4)).toBe("4 places left");
        expect(placesWords(1)).toBe("1 place left");
        expect(placesWords(0)).toBe("Full");
        expect(validity(45)).toBe("Use within 45 days");
        expect(validity(180)).toBe("Use within 6 months");
    });

    it("finds the next class still to come today", () => {
        const item = (time: string, startAt: string) => ({
            kind: "class" as const,
            serviceId: time,
            serviceName: time,
            durationMinutes: 60,
            startAt,
            date: "2026-10-13",
            time,
            staffName: null,
            placesLeft: 3,
        });
        const today = {
            timezone: "Asia/Kolkata",
            date: "2026-10-13",
            appointments: true,
            classes: true,
            hours: null,
            closedDates: [],
            items: [
                item("18:00", "2026-10-13T12:30:00.000Z"),
                item("06:30", "2026-10-13T01:00:00.000Z"),
            ],
        };
        expect(
            nextClassOf(today, new Date("2026-10-13T05:00:00.000Z"))?.time,
        ).toBe("18:00");
        expect(nextClassOf(today, new Date("2026-10-13T13:00:00.000Z"))).toBe(
            null,
        );
    });
});

describe("Ironworks' motion and contrast (DEC-317)", () => {
    it("moves only for a visitor who has not asked for less", () => {
        const outside = IRONWORKS_CSS.replace(
            /@media \(prefers-reduced-motion: no-preference\)\{[\s\S]*?\n\}/,
            "",
        ).replace(/@keyframes[^{]*\{[^{}]*\{[^}]*\}\s*\}/g, "");
        expect(outside).not.toMatch(
            /(?<!text-)transform:|transition|animation:/,
        );
        expect(IRONWORKS_CSS).not.toContain("opacity:0");
        expect(IRONWORKS_CSS).not.toContain("animation-timeline");
    });

    it("keeps the hero's line at 4.5:1 over its wash on a white photo", () => {
        // The line ends at 40% of the width, where the wash is at least
        // 72% of the ink (its stops: 94% at 0, 72% at 42%).
        const ink = [14, 14, 14];
        const ground = ink.map((c) => Math.round(c * 0.72 + 255 * 0.28));
        const hex = (rgb: number[]) =>
            `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
        expect(contrastRatio("#F2F0EA", hex(ground))).toBeGreaterThanOrEqual(
            4.5,
        );
        expect(IRONWORKS_CSS).toContain("var(--iw-ink) 72%,transparent) 42%");
    });
});

describe("a signed-in sample member (a render's ?signed=1)", () => {
    it("tags the class their membership pays for, in the look's words, and joins batches with it; a visitor sees neither", () => {
        const render = templateRender("ironworks", "ironworks", "/");
        const page = (signedIn: boolean) =>
            renderToStaticMarkup(
                <PageSections
                    sections={render?.sections ?? []}
                    fixtures={
                        signedIn
                            ? { ...render?.fixtures, member: render?.member }
                            : render?.fixtures
                    }
                    look="ironworks"
                />,
            );
        const member = page(true);
        expect(member).toContain("Included in your membership");
        expect(member).toContain("Join with my membership");
        const visitor = page(false);
        expect(visitor).not.toContain("Included in your membership");
        expect(visitor).not.toContain("Join with my membership");
        expect(visitor).toContain("Join this batch");
    });
});

import { contrastRatio } from "@saroh/block-contract";
import { GYM_LOOK_TEMPLATES } from "@saroh/templates";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageSections } from "../../section-renderer";
import { templateRender } from "../../showcase/render";
import { TemplateFooter } from "../../showcase/template-footer";
import { hoursRuns } from "../hours";
import { flowSection } from "./index";
import { nextWords } from "./sections";
import { FLOW_CSS, flowRoot } from "./styles";

/** The Flow home page as its render draws it, from the board's sample. */
function home(): string {
    const render = templateRender("flow", "flow", "/");
    if (!render) throw new Error("no flow render");
    return renderToStaticMarkup(
        <PageSections
            sections={render.sections}
            siteName={render.name}
            bookHref="/book"
            plans={render.plans}
            packs={render.packs}
            fixtures={render.fixtures}
            look="flow"
        />,
    );
}

describe("Flow draws its board's sections (DEC-317, 22 Dec)", () => {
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
            "Teachers",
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
        // The classes strip and cards: the services read for the page,
        // each with its next time from the week.
        expect(html).toContain("fl-strip");
        expect(html).toContain("Reformer pilates");
        // Drawn on the board's Monday at 6:05: the 6:30 is still to come.
        expect(html).toContain("Next: Today 6:30 am");
        // The week: a row a session, Book to the booking page on it.
        // titled as the hour is, filtered by its discipline, its level in
        // the board's words after how long it runs.
        expect(html).toMatch(/<h3>Sunrise Hatha<\/h3>/);
        expect(html).toContain(">Reformer</button>");
        expect(html).toContain("60 min · Beginners welcome");
        // The first day is today on the sample's own clock.
        expect(html).toMatch(/role="tab"[^>]*>Today</);
        expect(html).toContain("/book?service=");
        expect(html).toContain("6 places left");
        // A full class offers its waitlist.
        expect(html).toContain("Join waitlist");
        // The batches, the plans (the most chosen inked) and the packs.
        expect(html).toContain("Morning Hatha");
        expect(html).toContain("Most members pick this");
        expect(html).toContain("Bring a friend once a month");
        // A pack says what it is for; the board's line over them.
        expect(html).toContain("Any class, any day");
        expect(html).toContain("Come when you can.");
        // A batch in the board's words, and the phone's one way to a
        // single class under the list.
        expect(html).toContain("With Meera");
        expect(html).toContain("8 places in this batch");
        expect(html).toContain("Tue · Thu · Sat");
        expect(html).toMatch(/fl-one-end"><button[^>]*aria-expanded="false"/);
        // The next class to book, from the day's read.
        expect(html).toContain("Next: Sunrise Hatha, 6:30 am · 6 places");
        // The hours, neighbouring days said once, today marked.
        expect(html).toMatch(/aria-current="date"><span>Mon to Fri/);
    });

    it("keeps the board's line breaks and sets its starred words italic", () => {
        expect(html).toContain("Come as\nyou are.\n<em");
        expect(html).toMatch(/Leave lighter\.<span[^>]*>\*<\/span><\/em>/);
        // A section's title is starred as a heading is.
        expect(html).toMatch(/The people <em[^>]*><span[^>]*>\*<\/span>in/);
        expect(FLOW_CSS).toContain("white-space:pre-line");
    });

    it("draws three teachers and the photo beside the first class", () => {
        expect(html.match(/aria-label="About /g)).toHaveLength(3);
        expect(html).toMatch(/fl-fgrid"><img/);
        expect(html).toContain("One free class per person");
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
        expect(ring).not.toContain('class="fl ');
    });
});

describe("Flow's empty and waiting states", () => {
    const ctx = {
        apiUrl: "https://api.example.com",
        first: false,
        heroLevel: 2 as const,
    };
    const draw = (type: string, content: unknown, more: object = {}) =>
        renderToStaticMarkup(
            <>{flowSection(type, content, { ...ctx, ...more })}</>,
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

    it("waits quietly while a live site's read settles", () => {
        expect(
            draw("timetable", { variant: "days" }, { siteId: "s1" }),
        ).toContain("Loading this week");
    });

    it("says the merchant's empty words for a week with no classes", () => {
        const week = draw(
            "timetable",
            { variant: "days", emptyText: "No classes this week." },
            {
                timetable: {
                    timezone: "Asia/Kolkata",
                    days: ["2026-10-13"],
                    sessions: [],
                },
            },
        );
        expect(week).toContain("No classes this week.");
    });

    it("draws nothing for a list with no classes, teachers or photos", () => {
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

    it("draws the first class without a photo when it has none", () => {
        const first = draw("features", {
            variant: "steps",
            heading: "Your first class",
            items: [{ title: "Pick a class" }],
        });
        expect(first).toContain("fl-nopic");
        expect(first).not.toContain("<img");
    });

    it("hands a layout it has no drawing for back to the house block", () => {
        expect(
            flowSection("features", { variant: "grid", items: [] }, ctx),
        ).toBeUndefined();
        expect(flowSection("richText", { value: "" }, ctx)).toBeUndefined();
    });
});

describe("Flow's words", () => {
    const session = (date: string, time: string, startAt: string) => ({
        serviceId: "hatha",
        serviceName: "Hatha",
        durationMinutes: 60,
        startAt,
        date,
        time,
        staffName: null,
        placesLeft: 3,
        capacity: 10,
    });
    const week = {
        timezone: "Asia/Kolkata",
        days: ["2026-10-13", "2026-10-14", "2026-10-17"],
        sessions: [
            session("2026-10-13", "06:30", "2026-10-13T01:00:00.000Z"),
            session("2026-10-14", "06:30", "2026-10-14T01:00:00.000Z"),
            session("2026-10-17", "08:00", "2026-10-17T02:30:00.000Z"),
        ],
    };

    it("says a class's next time by its day", () => {
        const at = (iso: string) => nextWords(week, "hatha", new Date(iso));
        expect(at("2026-10-13T00:00:00.000Z")).toBe("Today 6:30 am");
        expect(at("2026-10-13T05:00:00.000Z")).toBe("Tomorrow 6:30 am");
        expect(at("2026-10-14T05:00:00.000Z")).toBe("Sat 8:00 am");
        expect(at("2026-10-18T05:00:00.000Z")).toBeNull();
        expect(nextWords(week, "yin", new Date(0))).toBeNull();
        expect(nextWords(undefined, "hatha")).toBeNull();
    });

    it("says neighbouring days with the same hours once", () => {
        const day = (d: string, open: string, close: string) => ({
            day: d as "MON",
            open,
            close,
            closed: open === close,
        });
        const runs = hoursRuns(
            [
                day("MON", "06:00", "21:00"),
                day("TUE", "06:00", "21:00"),
                day("WED", "06:00", "21:00"),
                day("THU", "07:00", "19:00"),
                day("FRI", "00:00", "00:00"),
            ],
            "TUE",
        );
        expect(runs).toEqual([
            { days: "Mon to Wed", hours: "6:00 am to 9:00 pm", today: true },
            { days: "Thu", hours: "7:00 am to 7:00 pm", today: false },
            { days: "Fri", hours: "Closed", today: false },
        ]);
    });
});

describe("Flow's motion and contrast (DEC-317)", () => {
    it("moves only for a visitor who has not asked for less", () => {
        const outside = FLOW_CSS.replace(
            /@media \(prefers-reduced-motion: no-preference\)\{[\s\S]*?\n\}/,
            "",
        ).replace(/@keyframes[^{]*\{[^{}]*\{[^}]*\}\s*\}/g, "");
        expect(outside).not.toMatch(
            /(?<!text-)transform:|transition|animation:/,
        );
        // Nothing fades in, waits for a scroll or counts up.
        expect(FLOW_CSS).not.toContain("opacity");
        expect(FLOW_CSS).not.toContain("animation-timeline");
    });

    const palette = GYM_LOOK_TEMPLATES.find((t) => t.id === "flow")?.styles?.[0]
        ?.style.palette;
    const hex = (rgb: number[]) =>
        `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
    const rgb = (h: string) =>
        [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    /** `part` of `a` over `b`, as `color-mix(in srgb)` mixes them. */
    const mix = (a: string, part: number, b: string) =>
        hex(rgb(a).map((c, i) => c * part + (rgb(b)[i] ?? 0) * (1 - part)));

    it("keeps the hero's line at 4.5:1 over its wash on a white photo", () => {
        if (!palette?.fg || !palette.bg) throw new Error("no flow palette");
        // The line's top sits a third of the way up a desk's hero and
        // under half way up a phone's: the wash there is at least 68%
        // of the ink (86% at the foot, 64% at 42% on a desk; 70% at 46%
        // on a phone).
        expect(FLOW_CSS).toContain("var(--fl-ink) 64%,transparent) 42%");
        expect(FLOW_CSS).toContain("var(--fl-ink) 70%,transparent) 46%");
        const ground = mix(palette.fg, 0.68, "#FFFFFF");
        expect(contrastRatio(palette.bg, ground)).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps every colour pair its sections set at 4.5:1", () => {
        if (!palette) throw new Error("no flow palette");
        const { bg, fg, accent, accentFg, muted, border } = palette;
        if (!bg || !fg || !accent || !accentFg || !muted || !border) {
            throw new Error("flow's palette is missing a colour");
        }
        // The roles as `flowRoot` takes and mixes them.
        expect(flowRoot(":root")).toContain(
            "--fl-sand: color-mix(in srgb, var(--fl-paper) 72%, var(--fl-line))",
        );
        const sand = mix(bg, 0.72, border);
        const softBone = mix(bg, 0.84, fg);
        const pairs: [string, string][] = [
            [fg, bg],
            [fg, sand],
            [muted, bg],
            [muted, sand],
            // Clay words (a place count, a link) on bone and on sand.
            [accent, bg],
            [accent, sand],
            // A filled button, the numbers band, the badge.
            [accentFg, accent],
            // The ink sections: bone and soft bone on ink.
            [bg, fg],
            [softBone, fg],
        ];
        for (const [ink, ground] of pairs) {
            expect(
                contrastRatio(ink, ground),
                `${ink} on ${ground}`,
            ).toBeGreaterThanOrEqual(4.5);
        }
    });
});

describe("Flow's footer (board 14)", () => {
    const render = templateRender("flow", "flow", "/");
    if (!render) throw new Error("no flow render");
    const html = renderToStaticMarkup(
        <TemplateFooter render={render} look="flow" />,
    );

    it("is the board's: the name, the line, Visit, Hours in runs, Follow", () => {
        expect(html).toContain('data-site-look-footer="flow"');
        expect(html).toContain("Yoga and pilates in Koregaon Park.");
        // The address on two lines, split at its middle comma.
        expect(html).toContain("<span>First floor, 14 Lane 6</span>");
        expect(html).toContain("<span>Koregaon Park, Pune 411001</span>");
        // The hours with the footer's short hour, like days said once.
        expect(html).toContain("Mon to Fri 6 am to 9 pm");
        expect(html).toContain("Sun 7 am to 12 pm");
        expect(html).toContain(">Instagram</a>");
        // WhatsApp is a way to talk, not a place to follow.
        expect(html).not.toContain(">WhatsApp</a>");
        expect(html).toMatch(/© \d{4} Still Water Yoga/);
    });

    it("keeps what every footer keeps", () => {
        // Where the header's Visit us lands.
        expect(html).toContain('id="site-visit"');
        expect(html).toContain("data-site-footer");
    });
});

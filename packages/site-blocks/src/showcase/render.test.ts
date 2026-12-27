import { hexToHslTriple, isGymLook, LOOK_IDS } from "@saroh/block-contract";
import {
    CLINIC_GALLERY_SAMPLE,
    COMPLETE_PROFILE_IDS,
    DEVELOPER_GALLERY_SAMPLE,
    DIETICIAN_GALLERY_SAMPLE,
    GALLERY_SAMPLES,
    instantiateTemplate,
    LOOK_SHOWCASE_PALETTE,
    LOOK_SHOWCASE_TEMPLATE,
    SALON_GALLERY_SAMPLE,
    templatePlaceholderIn,
} from "@saroh/templates";
import { describe, expect, it, vi } from "vitest";
import { openState } from "../lib/opening-hours";

import { briefImage, wrapBrief } from "./brief-image";
import {
    FIXTURE_DAY,
    FIXTURE_NOW,
    FIXTURE_TIME_ZONE,
    STARTER_SAMPLES,
} from "./fixtures";
import {
    drawBriefs,
    galleryTemplates,
    pageFileName,
    sampleContext,
    sampleEmail,
    templateRender,
    templateRenderIndex,
} from "./render";

/**
 * The template renders (U14): every gallery template, page and colourway
 * builds; every bound block on them has its data from the sample business,
 * so nothing is read from the API; every photograph is the template's own
 * free-licence Unsplash photo (the gym looks, DEC-317) or drawn as its brief.
 */

const index = templateRenderIndex();
const cases = index.flatMap((t) =>
    (t.styles.length > 0 ? t.styles.map((s) => s.id) : [undefined]).flatMap(
        (style) => t.pages.map((p) => [t.id, style, p.path] as const),
    ),
);

/** Which feed or fixture each bound block draws from. */
function dataFor(
    render: NonNullable<ReturnType<typeof templateRender>>,
    type: string,
    i: number,
): unknown {
    switch (type) {
        case "productGrid":
            return render.productGrids[i]?.products.length;
        case "journal":
            return render.journal?.posts.length;
        case "plans":
            return render.plans?.plans.length;
        case "packs":
            return render.packs?.packs.length;
        case "servicesList":
            return render.fixtures.services?.length;
        case "visitUs":
        case "hours":
            return render.fixtures.visit?.hours?.length;
        case "timetable":
            return render.fixtures.timetable?.sessions.length;
        case "hero": {
            // On today beside the headline reads today's free times; the
            // full-bleed hero's open line reads the place.
            const hero = render.sections[i]?.content as {
                onToday?: boolean;
                variant?: string;
            };
            if (!hero.onToday) return "static";
            return hero.variant === "fullBleed"
                ? render.fixtures.visit?.hours?.length
                : render.fixtures.today?.items.length;
        }
        default:
            return "static";
    }
}

// The build's media host, where a template's own photos are (DEC-317).
vi.stubEnv("NEXT_PUBLIC_SITE_MEDIA_URL", "https://media.example.test");

describe("templateRenderIndex", () => {
    it("lists the gallery's templates, each with its pages and colourways", () => {
        expect(index.map((t) => t.id)).toEqual(
            galleryTemplates().map((t) => t.id),
        );
        expect(index.length).toBeGreaterThan(0);
        for (const t of index) {
            expect(t.pages[0]?.path).toBe("/");
            expect(t.pages[0]?.file).toBe("home");
            expect(t.styles.length).toBeGreaterThan(0);
        }
    });

    it("is the same on every call", () => {
        expect(templateRenderIndex()).toEqual(index);
    });
});

describe("templateRender", () => {
    it("draws each gym look's template in its own look (DEC-317)", () => {
        const gyms = index.filter((t) => isGymLook(t.id));
        expect(gyms.map((t) => t.id)).toEqual([
            "ironworks",
            "ring",
            "flow",
            "pulse",
            "club",
        ]);
        for (const t of gyms) {
            const render = templateRender(t.id, undefined, "/");
            expect(render?.look, t.id).toBe(t.id);
            // Its own colourway, not a frame's showcase palette.
            expect(render?.styleId).toBe(t.id);
            // Asked for a frame, it draws in that frame.
            expect(templateRender(t.id, undefined, "/", "quiet")?.look).toBe(
                "quiet",
            );
        }
    });

    it.each(cases)(
        "%s/%s %s draws every bound block from fixtures",
        (id, style, path) => {
            const render = templateRender(id, style, path);
            expect(render).not.toBeNull();
            if (!render) return;
            expect(render.sections.length).toBeGreaterThan(0);
            expect(render.styleVariables["--site-bg"]).toBeTruthy();
            render.sections.forEach((s, i) => {
                const data = dataFor(render, s.type, i);
                expect(
                    data,
                    `${id} ${path}: ${s.type} has no fixture`,
                ).toBeTruthy();
            });
            // No slot is left a bare brief: each is drawn as one.
            const json = JSON.stringify(render.sections);
            for (const s of render.sections) {
                const c = s.content as { imageBrief?: string; image?: unknown };
                if (c.imageBrief && s.type !== "gallery") {
                    expect(c.image).toBeTruthy();
                }
            }
            // The only outside address is a template's own photo on the build's media host.
            expect(
                json.replace(
                    /https:\/\/media\.example\.test\/demo\/photo-[^"]*/g,
                    "",
                ),
            ).not.toMatch(/https?:\/\/(?!schema)/);
        },
    );

    it("draws the colourway asked for, the first by default", () => {
        const many = index.find((t) => t.styles.length > 1);
        if (!many) throw new Error("no template with two colourways");
        const first = many.styles.at(0);
        const second = many.styles.at(1);
        if (!first || !second) throw new Error("no colourways");
        expect(templateRender(many.id, undefined, "/")?.styleId).toBe(first.id);
        expect(templateRender(many.id, second.id, "/")?.styleId).toBe(
            second.id,
        );
        expect(
            templateRender(many.id, second.id, "/")?.styleVariables,
        ).not.toEqual(templateRender(many.id, first.id, "/")?.styleVariables);
    });

    it.each(["quiet", "folio", "live"] as const)(
        "draws every gallery home page in %s, in safe colours, for the Look row (U16)",
        (look) => {
            // A gym look's template starts in its own look, not Classic:
            // the test below holds that.
            for (const t of index.filter((t) => !isGymLook(t.id))) {
                const classic = templateRender(t.id, undefined, "/");
                const render = templateRender(t.id, undefined, "/", look);
                expect(render?.look, t.id).toBe(look);
                expect(classic?.look).toBeNull();
                // The look's own roles; Classic has none of them.
                expect(render?.styleVariables["--site-rule"]).toBeTruthy();
                expect(classic?.styleVariables).not.toHaveProperty(
                    "--site-rule",
                );
                // The same page and blocks; only the look (and the photo
                // briefs, drawn in its colours) differs.
                expect(render?.sections.map((x) => x.type)).toEqual(
                    classic?.sections.map((x) => x.type),
                );
                expect(render?.navigation).toEqual(classic?.navigation);
            }
        },
    );

    it.each(["quiet", "folio", "live"] as const)(
        "draws %s's own showcase in its board's colours, not the template's",
        (look) => {
            const id = LOOK_SHOWCASE_TEMPLATE[look];
            const shown = templateRender(id, undefined, "/", look);
            const theirs = templateRender(id, undefined, "/");
            expect(shown?.styleVariables["--site-bg"]).not.toEqual(
                theirs?.styleVariables["--site-bg"],
            );
        },
    );

    it("draws each look's board's page: Prana's sections, in its words, with the way in", () => {
        const types = (look: "quiet" | "folio" | "live") =>
            templateRender(
                LOOK_SHOWCASE_TEMPLATE[look],
                undefined,
                "/",
                look,
            )?.sections.map((s) => s.type);
        expect(types("quiet")).toEqual([
            "hero",
            "richText",
            "servicesList",
            "person",
            "testimonials",
            "visitUs",
        ]);
        expect(types("live")?.slice(0, 2)).toEqual(["hero", "timetable"]);
        const live = templateRender(
            LOOK_SHOWCASE_TEMPLATE.live,
            undefined,
            "/",
            "live",
        );
        const hero = live?.sections.find((s) => s.type === "hero");
        expect(hero?.content).toMatchObject({
            heading: "Yoga in HSR Layout. Every day from 6 am.",
        });
        expect(hero?.content).not.toHaveProperty("variant");
        expect(live?.frontDoor).toEqual({ kind: "book", href: "/book" });
        expect(live?.name).toBe("Prana Yoga");
    });

    it("is null for what it cannot draw", () => {
        expect(templateRender("no-such-template", undefined, "/")).toBeNull();
        expect(templateRender("bakery", "no-such-colourway", "/")).toBeNull();
        expect(templateRender("bakery", undefined, "/no-such-page")).toBeNull();
        // Personal is neither in the gallery nor a starter sample.
        expect(templateRender("personal", undefined, "/")).toBeNull();
    });

    it("draws a business's own name, services and place instead of the sample's (DEC-216)", () => {
        const sample = templateRender("salon", undefined, "/");
        const own = templateRender("salon", undefined, "/", undefined, {
            context: {
                organizationName: "Meher Hair Studio",
                modules: ["WEBSITE", "APPOINTMENTS"],
            },
            services: [
                {
                    id: "s1",
                    name: "Haircut and blow-dry",
                    description: null,
                    durationMinutes: 60,
                    priceCents: 90000,
                    currency: "INR",
                },
            ],
            visit: {
                source: "business",
                storeId: null,
                name: "Meher Hair Studio",
                address: "14 MG Road, Indiranagar",
                phone: null,
                hours: null,
                timezone: "Asia/Kolkata",
            },
            facts: { team: [{ name: "Farah" }] },
        });
        expect(sample).not.toBeNull();
        expect(own?.name).toBe("Meher Hair Studio");
        expect(own?.fixtures.services?.map((s) => s.name)).toEqual([
            "Haircut and blow-dry",
        ]);
        expect(own?.fixtures.visit?.address).toBe("14 MG Road, Indiranagar");
        // The sample's own people's free times are never the business's.
        expect(own?.fixtures.today).toBeUndefined();
        expect(own?.action).toEqual({ label: "Book", href: "/book" });
    });

    it("draws the sample's services while the business has none", () => {
        const own = templateRender("salon", undefined, "/", undefined, {
            context: { organizationName: "Meher", modules: ["WEBSITE"] },
            services: [],
            visit: null,
            facts: { team: [] },
        });
        const sample = templateRender("salon", undefined, "/");
        expect(own?.fixtures.services).toEqual(sample?.fixtures.services);
        expect(own?.fixtures.visit).toBeUndefined();
    });

    it("fills the dietician's practitioner from the template's gallery sample", () => {
        const render = templateRender("dietician", undefined, "/");
        const person = render?.sections.find((s) => s.type === "person")
            ?.content as { credentials?: string[]; bio?: string };
        expect(person.credentials).toEqual([
            ...DIETICIAN_GALLERY_SAMPLE.credentials,
        ]);
        expect(person.bio).toBe(DIETICIAN_GALLERY_SAMPLE.bio);
        // Its consultation is the sample business's own service, in the
        // hero's Consultation panel (dietician@2), the next open times
        // under it.
        expect(render?.sections[0]?.content).toMatchObject({
            variant: "answer",
            panel: { kind: "consultation" },
        });
        expect(render?.sections[1]?.type).toBe("booking");
    });

    it.each([
        ["salon", SALON_GALLERY_SAMPLE.stylists],
        ["clinic", CLINIC_GALLERY_SAMPLE.doctors],
    ] as const)(
        "fills the %s's people from its gallery sample, briefs kept",
        (id, sample) => {
            const render = templateRender(id, undefined, "/");
            const person = render?.sections.find((s) => s.type === "person")
                ?.content as {
                name: string;
                image?: unknown;
                people: { name: string; image?: unknown }[];
            };
            expect([person.name, ...person.people.map((p) => p.name)]).toEqual(
                sample.map((p) => p.name),
            );
            expect(person.image).toBeTruthy();
            for (const p of person.people) expect(p.image).toBeTruthy();
            // Open today names the same people the section does.
            for (const item of render?.fixtures.today?.items ?? []) {
                expect(sample.map((p) => p.name)).toContain(item.staffName);
            }
        },
    );

    it("is drawn at one fixed weekday morning, open, whatever the clock says", () => {
        const now = new Date(FIXTURE_NOW);
        // A Tuesday, 10:30 in India, on the day Open today is for.
        expect(
            new Intl.DateTimeFormat("en-GB", {
                timeZone: FIXTURE_TIME_ZONE,
                weekday: "short",
                hour: "2-digit",
                minute: "2-digit",
                hourCycle: "h23",
            }).format(now),
        ).toBe("Tue 10:30");
        expect(
            new Intl.DateTimeFormat("en-CA", {
                timeZone: FIXTURE_TIME_ZONE,
            }).format(now),
        ).toBe(FIXTURE_DAY);
        for (const t of galleryTemplates()) {
            const render = templateRender(t.id, undefined, "/");
            // The gym looks are drawn on their boards' own morning, a
            // Monday the 21st (DEC-317); every other sample at the one.
            const at = new Date(render?.fixtures.now ?? "");
            const day = new Intl.DateTimeFormat("en-CA", {
                timeZone: FIXTURE_TIME_ZONE,
            }).format(at);
            if (isGymLook(t.id)) {
                expect(day, t.id).toBe("2026-12-21");
            } else {
                expect(render?.fixtures.now, t.id).toBe(FIXTURE_NOW);
            }
            const { visit, today } = render?.fixtures ?? {};
            // Every sample with hours is open then, so the open line and
            // Open today never disagree.
            for (const hours of [visit?.hours, today?.hours]) {
                if (!hours) continue;
                expect(
                    openState(hours, at, FIXTURE_TIME_ZONE)?.open,
                    t.id,
                ).toBe(true);
            }
            if (today) expect(today.date, t.id).toBe(day);
            // A timetable's seven days start today, as the live read's do.
            const timetable = render?.fixtures.timetable;
            if (timetable) expect(timetable.days[0], t.id).toBe(day);
        }
    });

    it("gives every sample an email named for it at example.com", () => {
        for (const t of galleryTemplates()) {
            expect(sampleContext(t).contactEmail, t.id).toMatch(
                /^[a-z0-9-]+@example\.com$/,
            );
        }
        expect(sampleEmail("kesarsalon.saroh.app")).toBe(
            "kesarsalon@example.com",
        );
    });
});

/**
 * The words a visitor reads in a render: every section's text and the
 * footer's line, an HTML value read as its runs of text between tags, each
 * line its own. Photo briefs, image addresses, links and ids are not read.
 */
const NOT_READ = new Set([
    "imageBrief",
    "image",
    "images",
    "src",
    "alt",
    "href",
    "link",
    "anchor",
    "variant",
    "serviceIds",
]);

function visitorRuns(value: unknown, key = ""): string[] {
    if (NOT_READ.has(key)) return [];
    if (typeof value === "string") {
        return value
            .split(/<[^>]*>|\n/)
            .map((r) => r.trim())
            .filter(Boolean);
    }
    if (Array.isArray(value)) return value.flatMap((v) => visitorRuns(v, key));
    if (typeof value === "object" && value !== null) {
        // An enquiry field's `name` is its key, not words; a person's is.
        const field = "type" in value && "label" in value;
        return Object.entries(value).flatMap(([k, v]) =>
            field && k === "name" ? [] : visitorRuns(v, k),
        );
    }
    return [];
}

/**
 * Stricter than the pre-publish check, for the gallery only: anything that
 * still speaks to the owner ("Your role", "What you made · the year",
 * "Year") — a render shows a business, not a form to fill in. The few
 * lines below speak to the visitor, as any site's would.
 */
const OWNER_WORDS = [
    /^your\b/i,
    /^what (you|they) (made|coach)\b/i,
    /^years?$/i,
    /^the stack\b/i,
    /^replace\b/i,
];
const VISITOR_LINES = new Set([
    "Your name",
    "Your first visit",
    // The gym looks' boards (DEC-317), speaking to the visitor.
    "Your first class is on us.",
    "Your first class *is on us*.",
    "Your first session is on us.",
    // Ironworks breaks its closing line where its board does.
    "Your first",
    // Flow's first class: its small label, and its heading broken where
    // its board breaks it.
    "Your first class",
    // Pulse's Batch membership, as its board's card ticks it.
    "Your batch, your spot",
    // Ring breaks its batches' heading where its board does.
    "Your corner,",
    "Your first visit is on us. Come and train, *then decide*.",
    // Club's board sets the full stop in the italic.
    "Your first visit is on us. Come and train, *then decide.*",
    "Your first round is free. Book a class, or ask us anything first.",
    "Your first class is free. Pick a time that suits you this week.",
    "Your first class is free. Pick a time that suits you.",
    "Your first visit is free, with a coach and the recovery room after.",
    "Say what you are building and when you need it.",
]);

describe("the gallery's sample business (KTD-6)", () => {
    it.each(cases)(
        "%s/%s %s has no placeholder words left",
        (id, style, path) => {
            const render = templateRender(id, style, path);
            const runs = [
                ...(render?.sections ?? []).flatMap((s) =>
                    visitorRuns(s.content),
                ),
                ...visitorRuns(render?.footer?.value ?? ""),
            ];
            expect(runs.length).toBeGreaterThan(0);
            for (const run of runs) {
                if (VISITOR_LINES.has(run)) continue;
                // The pre-publish check's own matcher (`@saroh/templates`).
                expect(templatePlaceholderIn(run), `${id} ${path}`).toBeNull();
                for (const re of OWNER_WORDS) {
                    expect(run, `${id} ${path}`).not.toMatch(re);
                }
            }
        },
    );

    it("would catch the placeholders a merchant's site starts with", () => {
        // The same scan over the template as a merchant gets it finds them,
        // so the test above is not passing on a scan that reads nothing.
        for (const t of galleryTemplates()) {
            const built = instantiateTemplate(t, sampleContext(t));
            const runs = [
                ...built.pages.flatMap((p) =>
                    p.sections.flatMap((s) => visitorRuns(s.content)),
                ),
                ...visitorRuns(t.footer?.line ?? ""),
            ].filter((r) => !VISITOR_LINES.has(r));
            const found = runs.filter(
                (r) =>
                    templatePlaceholderIn(r) !== null ||
                    OWNER_WORDS.some((re) => re.test(r)),
            );
            expect(found.length, t.id).toBeGreaterThan(0);
        }
    });

    it("ends every page on the sample's footer line, never the owner's", () => {
        for (const t of index) {
            for (const p of t.pages) {
                const footer = templateRender(t.id, undefined, p.path)?.footer;
                expect(footer?.value, `${t.id} ${p.path}`).toBe(
                    GALLERY_SAMPLES[t.id].footer,
                );
            }
        }
    });

    it("lists the developer's five engagements, year, role and stack each", () => {
        const render = templateRender("developer", undefined, "/");
        const work = render?.sections.find((s) => s.type === "projects")
            ?.content as { items: Record<string, unknown>[] };
        expect(work.items).toEqual(
            DEVELOPER_GALLERY_SAMPLE.work.map((w) => ({ ...w })),
        );
    });
});

describe("drawBriefs", () => {
    const colours = { ground: "hsl(0, 0%, 90%)", ink: "hsl(0, 0%, 30%)" };

    it("draws a slot's brief as its image, nested slots too", () => {
        const out = drawBriefs(
            {
                imageBrief: "A loaf",
                items: [{ title: "A", imageBrief: "A mug" }, { title: "B" }],
            },
            colours,
            "projects",
        ) as {
            image: { src: string; alt: string };
            items: { image?: { alt: string } }[];
        };
        expect(out.image.src).toMatch(/^data:image\/svg\+xml/);
        expect(out.image.alt).toBe("A loaf");
        expect(out.items[0]?.image?.alt).toBe("A mug");
        expect(out.items[1]?.image).toBeUndefined();
    });

    it("shapes a full-bleed hero's brief as the band, its words high up", () => {
        const out = drawBriefs(
            { variant: "fullBleed", imageBrief: "Loaves cooling" },
            colours,
            "hero",
        ) as { image: { src: string; width: number; height: number } };
        // The band's shape on a computer, so nothing is cropped off its top
        // and the brief sits below the header drawn over it.
        expect([out.image.width, out.image.height]).toEqual([1600, 840]);
        const svg = decodeURIComponent(out.image.src.split(",")[1] ?? "");
        const label = /<text x="\d+" y="(\d+)"[^>]*>PHOTOGRAPH/.exec(svg);
        expect(Number(label?.[1])).toBeGreaterThan(840 * 0.12);
        expect(Number(label?.[1])).toBeLessThan(840 * 0.25);
    });

    it("keeps a plate's brief above the name set over its foot", () => {
        const render = templateRender("ceramics", undefined, "/");
        const grid = render?.productGrids.find(Boolean);
        const url = grid?.products[0]?.image?.url ?? "";
        const svg = decodeURIComponent(url.split(",")[1] ?? "");
        const lines = (svg.match(/<text x="\d+" y="\d+"/g) ?? []).map((m) =>
            Number(/y="(\d+)"/.exec(m)?.[1]),
        );
        expect(lines.length).toBeGreaterThan(1);
        // Every line in the top half of the square.
        expect(Math.max(...lines)).toBeLessThan(500);
    });

    it("leaves a real photo alone, and fills an empty gallery", () => {
        const photo = { src: "/p.jpg", alt: "p" };
        expect(
            (
                drawBriefs(
                    { imageBrief: "x", image: photo },
                    colours,
                    "hero",
                ) as {
                    image: unknown;
                }
            ).image,
        ).toEqual(photo);
        expect(
            (
                drawBriefs(
                    { imageBrief: "x", images: [] },
                    colours,
                    "gallery",
                ) as {
                    images: unknown[];
                }
            ).images,
        ).toHaveLength(1);
    });
});

describe("briefImage", () => {
    it("says the brief, escaped, and nothing is fetched", () => {
        const svg = decodeURIComponent(
            briefImage("Bread & <butter>", {
                ground: "#fff",
                ink: "#000",
            }).split(",")[1] ?? "",
        );
        expect(svg).toContain("Bread &amp; &lt;butter&gt;");
        expect(svg).not.toMatch(/href=/);
    });

    it("wraps at spaces", () => {
        expect(wrapBrief("one two three four", 9)).toEqual([
            "one two",
            "three",
            "four",
        ]);
    });
});

describe("pageFileName", () => {
    it("names a page for its file", () => {
        expect(pageFileName("/")).toBe("home");
        expect(pageFileName("/timetable")).toBe("timetable");
        expect(pageFileName("/a/b/")).toBe("a-b");
    });
});

describe("the starter's renders (DEC-141)", () => {
    const COLOURWAYS = ["stone", "harbour", "clay"];
    const types = (id: string, path = "/") =>
        templateRender(id, undefined, path)?.sections.map((s) => s.type);

    it("are three businesses, none of them in the gallery's index", () => {
        expect(Object.keys(STARTER_SAMPLES)).toEqual([
            "starter",
            "starter-shop",
            "starter-salon",
        ]);
        // The capture script shoots the gallery, which the starter is not in.
        const listed = index.map((t) => t.id);
        for (const id of Object.keys(STARTER_SAMPLES)) {
            expect(listed).not.toContain(id);
        }
    });

    it.each(
        Object.keys(STARTER_SAMPLES).flatMap((id) =>
            COLOURWAYS.map((style) => [id, style] as const),
        ),
    )("%s/%s draws every bound block from fixtures", (id, style) => {
        const home = templateRender(id, style, "/");
        expect(home).not.toBeNull();
        if (!home) return;
        expect(home.templateId).toBe("starter");
        expect(home.styleId).toBe(style);
        expect(home.styleVariables["--site-font-heading"]).toBe(
            "source-serif-inter",
        );
        home.sections.forEach((s, i) => {
            expect(
                dataFor(home, s.type, i),
                `${id}: ${s.type} has no fixture`,
            ).toBeTruthy();
        });
        expect(JSON.stringify(home.sections)).not.toMatch(/https?:\/\//);
    });

    it("draws a business with nothing switched on as a headline and a form", () => {
        expect(types("starter")).toEqual(["hero", "enquiry"]);
        const render = templateRender("starter", undefined, "/");
        expect(render?.action).toBeNull();
        expect(render?.navigation).toEqual([
            { label: "Home", href: "/" },
            { label: "Contact", href: "/contact", kind: "CONTACT" },
        ]);
        // No line: nothing is known of what it does.
        expect(render?.sections[0]?.content).not.toHaveProperty("subheading");
        expect(render?.footer).toEqual({
            format: "markdown",
            value: "",
            layout: "left",
        });
        expect(templateRender("starter", undefined, "/about")).toBeNull();
    });

    it("draws a shop with its products, and no photograph it does not have", () => {
        expect(types("starter-shop")).toEqual([
            "hero",
            "productGrid",
            "features",
            "cta",
        ]);
        const render = templateRender("starter-shop", "harbour", "/");
        expect(render?.action).toEqual({ label: "Order", href: "/shop" });
        expect(render?.shopServes).toBe(true);
        const grid = render?.productGrids[1];
        expect(grid?.products.length).toBeGreaterThan(3);
        // A site on its first day: no picture is invented for a product.
        expect(grid?.products.every((p) => p.image === null)).toBe(true);
        expect(render?.navigation.map((n) => n.label)).toEqual([
            "Home",
            "Shop",
            "About",
            "Contact",
        ]);
    });

    it("draws a salon with its services, its free times and its place", () => {
        expect(types("starter-salon")).toEqual([
            "hero",
            "servicesList",
            "features",
            "visitUs",
            "cta",
        ]);
        const render = templateRender("starter-salon", "clay", "/");
        expect(render?.action).toEqual({ label: "Book", href: "/book" });
        // starter@5: what and where beside the Stamp, the answer row
        // under the button (U10); no longer today's free times.
        expect(render?.sections[0]?.content).toMatchObject({
            variant: "split",
            heading: "Meher Hair Studio",
            subheading: "Haircut, Colour and Bridal styling in Bengaluru",
            answerRow: true,
        });
        // The brief stays a note to the owner: no picture is drawn from it.
        expect(render?.sections[0]?.content).not.toHaveProperty("image");
        expect(render?.footer?.value).toBe(
            "Haircut, Colour and Bridal styling in Bengaluru",
        );
        expect(render?.navigation.map((n) => n.href)).toEqual([
            "/",
            "/book",
            "/about",
            "/contact",
        ]);
        // About is drawn too.
        expect(types("starter-salon", "/about")).toEqual([
            "hero",
            "richText",
            "cta",
        ]);
    });

    it("shows a visitor nothing that is the template's note to the owner", () => {
        for (const id of Object.keys(STARTER_SAMPLES)) {
            for (const path of ["/", "/about"]) {
                const render = templateRender(id, undefined, path);
                for (const section of render?.sections ?? []) {
                    const content = section.content as Record<string, unknown>;
                    for (const [key, value] of Object.entries(content)) {
                        if (key === "imageBrief" || typeof value !== "string") {
                            continue;
                        }
                        for (const piece of value.split(/<[^>]*>/)) {
                            expect(templatePlaceholderIn(piece)).toBeNull();
                        }
                    }
                }
            }
        }
    });
});

describe("a look's Preview draws on its board's ground (DEC-172, 22 Oct)", () => {
    // Not its template's colourway: a board palette the contrast check
    // refused was dropped without a word, and Live drew on the gym's slate.
    it.each(LOOK_IDS)("%s", (look) => {
        const render = templateRender(
            LOOK_SHOWCASE_TEMPLATE[look],
            undefined,
            "/",
            look,
        );
        const vars = render?.styleVariables ?? {};
        expect(vars["--site-bg"]).toBe(
            hexToHslTriple(LOOK_SHOWCASE_PALETTE[look].bg),
        );
        // Its own accent too: Live's is VB01's orange, not the gym's lime.
        expect(vars["--site-accent"]).toBe(
            hexToHslTriple(LOOK_SHOWCASE_PALETTE[look].accent),
        );
    });
});

describe("Complete, shown as each business (layout library U11)", () => {
    const sections = (profile?: string) =>
        templateRender(
            "complete",
            undefined,
            "/",
            undefined,
            undefined,
            profile,
        )?.sections.map((s) => s.type) ?? [];

    it("switching from Florist to Clinic changes the colours and drops the shop", () => {
        const florist = templateRender(
            "complete",
            undefined,
            "/",
            undefined,
            undefined,
            "florist",
        );
        const clinic = templateRender(
            "complete",
            undefined,
            "/",
            undefined,
            undefined,
            "clinic",
        );
        expect(florist?.styleId).toBe("florist");
        expect(clinic?.styleId).toBe("clinic");
        expect(clinic?.styleVariables["--site-accent"]).not.toBe(
            florist?.styleVariables["--site-accent"],
        );
        expect(sections("florist")).toContain("productGrid");
        expect(sections("clinic")).not.toContain("productGrid");
        expect(clinic?.name).not.toBe(florist?.name);
    });

    it("draws each profile in its own look and words", () => {
        const cafe = templateRender(
            "complete",
            undefined,
            "/",
            undefined,
            undefined,
            "cafe",
        );
        expect(cafe?.look).toBe("live");
        expect(JSON.stringify(cafe?.sections)).not.toContain("A placeholder");
        // A look asked for wins over the profile's.
        expect(
            templateRender(
                "complete",
                undefined,
                "/",
                "quiet",
                undefined,
                "cafe",
            )?.look,
        ).toBe("quiet");
    });

    it("draws an unknown or absent profile as the first, never failing", () => {
        expect(sections("no-such")).toEqual(sections("florist"));
        expect(sections()).toEqual(sections("florist"));
    });

    it.each(COMPLETE_PROFILE_IDS)(
        "gives %s's preview a menu, a main button and its own data",
        (id) => {
            const r = templateRender(
                "complete",
                undefined,
                "/",
                undefined,
                undefined,
                id,
            );
            const labels = r?.navigation.map((n) => n.label) ?? [];
            expect(labels[0]).toBe("Home");
            expect(labels).toContain("Contact");
            expect(r?.action).toEqual({ label: "Book", href: "/book" });
            // Every bound block it lays down draws the sample's data.
            r?.sections.forEach((s, i) => {
                if (s.type === "productGrid") {
                    expect(r.productGrids[i]?.products.length).toBeGreaterThan(
                        0,
                    );
                }
            });
            const types = r?.sections.map((s) => s.type) ?? [];
            if (types.includes("timetable")) {
                expect(r?.fixtures.timetable?.sessions.length).toBeGreaterThan(
                    0,
                );
            }
            if (types.includes("plans")) {
                expect(r?.plans?.plans.length).toBeGreaterThan(0);
            }
            if (types.includes("packs")) {
                expect(r?.packs?.packs.length).toBeGreaterThan(0);
            }
            expect(r?.journal?.posts.length).toBeGreaterThan(0);
            expect(r?.fixtures.visit?.hours?.length).toBe(7);
            expect(r?.fixtures.slots?.length).toBeGreaterThan(0);
            expect(r?.fixtures.services?.map((s) => s.id)).toEqual([
                "sample-service-1",
                "sample-service-2",
            ]);
        },
    );

    it("draws the shop, a timetable and plans for Florist, none for Clinic", () => {
        const render = (id: string) =>
            templateRender(
                "complete",
                undefined,
                "/",
                undefined,
                undefined,
                id,
            );
        const florist = render("florist");
        expect(florist?.sections.map((s) => s.type)).toEqual(
            expect.arrayContaining(["productGrid", "timetable", "plans"]),
        );
        expect(florist?.productGrids.some((g) => g !== undefined)).toBe(true);
        expect(florist?.navigation.map((n) => n.label)).toContain("Shop");
        const clinic = render("clinic");
        const types = clinic?.sections.map((s) => s.type) ?? [];
        for (const shopOnly of ["productGrid", "timetable", "plans", "packs"]) {
            expect(types).not.toContain(shopOnly);
        }
        expect(clinic?.productGrids.every((g) => g === undefined)).toBe(true);
        expect(clinic?.shopServes).toBe(false);
        expect(clinic?.navigation.map((n) => n.label)).not.toContain("Shop");
        expect(clinic?.navigation.map((n) => n.label)).not.toContain("Classes");
    });

    it.each(COMPLETE_PROFILE_IDS)(
        "draws %s's home, as the sample and for a business",
        (id) => {
            const sample = templateRender(
                "complete",
                undefined,
                "/",
                undefined,
                undefined,
                id,
            );
            expect(sample?.styleId).toBe(id);
            expect(sample?.sections.length).toBeGreaterThan(0);
            const business = templateRender(
                "complete",
                undefined,
                "/",
                undefined,
                {
                    context: { organizationName: "Asha's Corner" },
                    services: [],
                    visit: null,
                    facts: { team: [] },
                },
                id,
            );
            expect(business?.name).toBe("Asha's Corner");
            // The business's preview keeps the placeholders, not the sample's words.
            expect(JSON.stringify(business?.sections)).toContain(
                "A placeholder",
            );
        },
    );
});

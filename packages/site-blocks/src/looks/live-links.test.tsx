import type { GymLookId, SiteLookId } from "@saroh/block-contract";
import { GYM_LOOK_IDS } from "@saroh/block-contract";
import { cleanup, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { timetablePageOf } from "../lib/timetable-page";
import type { Section } from "../section-renderer";
import { PageSections } from "../section-renderer";
import { templateRender } from "../showcase/render";
import { CLUB_CSS } from "./club";
import { clubChrome } from "./club/styles";
import { FLOW_CSS, flowChrome } from "./flow/styles";
import { IRONWORKS_CSS } from "./ironworks";
import { headlineLength } from "./ironworks/parts";
import { PULSE_CSS } from "./pulse/styles";
import { RING_CSS } from "./ring/styles";

/**
 * A button on a gym look's page never leads nowhere: its links to the
 * classes follow the week the page has, and its Book buttons the bookings.
 */

const page = (look: GymLookId, path = "/") => {
    const r = templateRender(look, look, path);
    if (!r) throw new Error(`no render of ${look} ${path}`);
    return r;
};

type Extra = Partial<React.ComponentProps<typeof PageSections>>;

/** Every link's address on the page as a visitor's browser has it. */
function hrefs(look: SiteLookId, sections: Section[], extra: Extra = {}) {
    const { container } = render(
        <PageSections
            sections={sections}
            look={look}
            bookHref="/book"
            {...extra}
        />,
    );
    return Array.from(container.querySelectorAll("a")).map((a) =>
        a.getAttribute("href"),
    );
}

const only = (sections: Section[], ...types: string[]) =>
    sections.filter((s) => types.includes(s.type));

describe.each(GYM_LOOK_IDS)("%s: links to the classes", (look) => {
    it("jump to the page's week while it has classes", () => {
        const r = page(look);
        const links = hrefs(look, r.sections, { fixtures: r.fixtures });
        expect(links).toContain("#timetable");
    });

    it("go to the timetable page on a page with no week of its own", () => {
        const r = page(look, "/coaches");
        const home = page(look);
        const sections = [
            ...r.sections,
            ...only(home.sections, "hero", "servicesList"),
        ];
        const links = hrefs(look, sections, {
            fixtures: home.fixtures,
            timetablePage: { href: "/timetable", saysEmpty: true },
        });
        expect(links).toContain("/timetable");
        expect(links).not.toContain("#timetable");
    });

    it("go to booking when the week has no classes and no other page says so", () => {
        const r = page(look);
        const week = r.fixtures.timetable;
        if (!week) throw new Error("no week");
        const links = hrefs(look, r.sections, {
            fixtures: { ...r.fixtures, timetable: { ...week, sessions: [] } },
            timetablePage: null,
        });
        expect(links).not.toContain("#timetable");
        expect(links).toContain("/book");
    });

    it("with bookings off: no Book, and no link to nothing", () => {
        const r = page(look);
        const sections = r.sections.filter((s) => s.type !== "timetable");
        const links = hrefs(look, sections, {
            fixtures: r.fixtures,
            timetablePage: null,
            routes: { BOOK: "off" },
        });
        expect(links.filter((h) => h?.startsWith("/book"))).toEqual([]);
        expect(links).not.toContain("#timetable");
    });
});

describe("a hero's button to the memberships", () => {
    const heroLinks = (plans: Extra["plans"]) => {
        const r = page("club");
        const { container } = render(
            <PageSections
                sections={r.sections}
                look="club"
                bookHref="/book"
                fixtures={r.fixtures}
                plans={plans}
            />,
        );
        return Array.from(container.querySelectorAll(".cl-hero-go a")).map(
            (a) => a.getAttribute("href"),
        );
    };

    it("goes when nothing is on sale there, and stays when a plan is", () => {
        expect(heroLinks(page("club").plans)).toContain("#membership");
        cleanup();
        expect(heroLinks({ plans: [], joinHref: null })).not.toContain(
            "#membership",
        );
    });
});

describe("the page the links go to", () => {
    const week = (content: object) => ({
        type: "timetable",
        content: { variant: "days", ...content },
    });

    it("is the published page with the week, never home or the page itself", () => {
        const pages = [
            { path: "/", isHome: true, sections: [week({})] },
            {
                path: "/classes",
                sections: [week({ emptyText: "None this week." })],
            },
            {
                path: "/groups",
                sections: [
                    { type: "timetable", content: { variant: "batches" } },
                ],
            },
        ];
        expect(timetablePageOf(pages, "/coaches")).toEqual({
            href: "/classes",
            saysEmpty: true,
        });
        expect(timetablePageOf(pages, "/classes")).toBeNull();
    });
});

describe("starred words", () => {
    const words = (look?: SiteLookId) => {
        // Every gym template's words, drawn in another look after a switch.
        return GYM_LOOK_IDS.map((from) => {
            const r = page(from);
            return renderToStaticMarkup(
                <PageSections
                    sections={r.sections}
                    look={look}
                    bookHref="/book"
                    fixtures={r.fixtures}
                    plans={r.plans}
                    packs={r.packs}
                />,
            ).replace(/<style[\s\S]*?<\/style>|<[^>]*>/g, " ");
        }).join("\n");
    };

    it.each([undefined, "folio", "quiet", "live", ...GYM_LOOK_IDS] as const)(
        "never show their stars to a visitor (%s)",
        (look) => {
            expect(words(look)).not.toContain("*");
        },
    );

    it("a star typed alone stays", () => {
        const html = renderToStaticMarkup(
            <PageSections
                sections={[
                    {
                        type: "faq",
                        content: { heading: "Rated 5* by guests", items: [] },
                    },
                    { type: "visitUs", content: { title: "A 5* room" } },
                ]}
                look="folio"
            />,
        );
        expect(html).toContain("Rated 5* by guests");
        expect(html).toContain("5* room");
    });
});

describe("a phone's opening and footer", () => {
    /** The sheet's rules for a phone. */
    const phone = (css: string) =>
        css.slice(css.indexOf("@media (max-width: 1023.98px)"));

    it.each([
        ["ironworks", IRONWORKS_CSS, "iw"],
        ["ring", RING_CSS, "rg"],
        ["flow", FLOW_CSS, "fl"],
        ["club", CLUB_CSS, "cl"],
        ["pulse", PULSE_CSS, "pz"],
    ])("%s grows with a long headline and wraps it", (_, css, p) => {
        const rules = phone(css);
        const hero = new RegExp(`\\.${p}\\.${p}-hero\\{([^}]*)\\}`).exec(rules);
        expect(hero?.[1]).toContain("height:auto");
        expect(rules).toMatch(
            new RegExp(`\\.${p}-hero [^{]*\\{[^}]*overflow-wrap:anywhere`),
        );
        expect(rules).toMatch(
            new RegExp(`\\.${p}-hero [^{]*\\[data-len=l\\]\\{font-size`),
        );
    });

    it("sets an 8 or 9 letter word smaller where the boards' size would split it", () => {
        for (const css of [IRONWORKS_CSS, RING_CSS, PULSE_CSS]) {
            expect(phone(css)).toMatch(/\[data-len=m\]\{font-size:min\(/);
        }
    });

    it("sets only a long headline smaller, never the boards' own", () => {
        expect(headlineLength("Strengthening families")).toBe("l");
        expect(headlineLength("Strength for all")).toBe("m");
        for (const look of GYM_LOOK_IDS) {
            const hero = page(look).sections.find((s) => s.type === "hero");
            const { heading } = hero?.content as { heading: string };
            expect(headlineLength(heading)).toBeUndefined();
        }
    });

    it("wraps a long word in any big heading, so the page never slides", () => {
        for (const css of [IRONWORKS_CSS, RING_CSS, PULSE_CSS]) {
            expect(phone(css)).toMatch(/ h2\{[^}]*overflow-wrap:anywhere/);
        }
    });

    it("leaves room under every footer for the bar and the phone's safe area", () => {
        const room = "calc(120px + env(safe-area-inset-bottom))";
        const sheets = [
            IRONWORKS_CSS,
            RING_CSS,
            PULSE_CSS,
            flowChrome(":root"),
            clubChrome(":root"),
        ];
        for (const css of sheets) expect(css).toContain(room);
    });
});

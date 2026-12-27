import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import {
    defaultLookForTemplate,
    lookFrame,
    toRendered,
} from "@saroh/block-contract";
import {
    COMPLETE_PROFILES,
    completeProfileContext,
    completeTemplate,
    instantiateTemplate,
    templateProfileKey,
    withCompleteProfileSample,
} from "@saroh/templates";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageSections } from "./section-renderer";
import { TEXT_SELECTORS } from "./text-theme";

/**
 * Every block reads the text cascade (DEC-295, plan U2 R7): a text style
 * set for the site or a section reaches every block's section heading,
 * because `text-theme.ts` finds headings by what blocks write.
 *
 * 1. Drawn: on every page of the Complete template, for every business
 *    profile in its look, each section's first heading is one the
 *    cascade's heading selector finds, and no block sets type inline or
 *    `!important` (either would beat the cascade).
 * 2. Written: a block's own `h1`/`h2` with hard-coded type classes, not
 *    the shared pieces (`layoutH2`, `SectionHead`, `LayoutFrame`, the
 *    looks' `FRONT_TYPE`), is counted per file. The cascade still reaches
 *    it, but each is a copy of the shared heading: the counts below are
 *    today's, and may only go down. A new block uses the shared pieces.
 */

const SRC = __dirname;

describe("every block's heading is one the cascade reaches", () => {
    for (const profile of COMPLETE_PROFILES) {
        it(`complete@1, ${profile.id}`, () => {
            const look = lookFrame(
                defaultLookForTemplate(
                    templateProfileKey(completeTemplate.id, profile.id),
                ),
            );
            const built = withCompleteProfileSample(
                profile,
                instantiateTemplate(
                    completeTemplate,
                    completeProfileContext(profile),
                ),
            );
            const missed: string[] = [];
            for (const page of built.pages) {
                const host = document.createElement("div");
                host.innerHTML = renderToStaticMarkup(
                    <PageSections
                        sections={page.sections.map((s) => ({
                            type: s.type,
                            content: toRendered(s.type, s.content, {
                                resolvePage: () => undefined,
                            }),
                        }))}
                        look={look}
                        bookHref="/book"
                        apiUrl="https://api.test"
                        siteId="site_complete"
                    />,
                );
                const sections = host.querySelectorAll("[data-site-section]");
                sections.forEach((section, i) => {
                    const where = `${page.path} #${i} ${page.sections[i]?.type}`;
                    const first = section.querySelector(
                        "h1, h2, h3, h4, [data-site-title]",
                    );
                    if (first && !first.matches(TEXT_SELECTORS.heading)) {
                        missed.push(`${where}: <${first.tagName}>`);
                    }
                    if (section.querySelector('[style*="font-"]')) {
                        missed.push(`${where}: type set inline`);
                    }
                    if (
                        section.querySelector(
                            '[class*="!text-"], [class*="!font-"], [class*="!tracking-"]',
                        )
                    ) {
                        missed.push(`${where}: type set !important`);
                    }
                });
            }
            expect(missed).toEqual([]);
        });
    }
});

/**
 * Hard-coded type on a block's own heading, per file: today's count,
 * which may only go down (lower it here when a block moves to the shared
 * pieces). The shared pieces themselves are not counted.
 */
// 10 Dec 2026: each draws its board's own size (the CTA layouts' display
// lines, Visit us' headline, the booking and enquiry panels), so moving
// it to the shared heading would change how the page looks.
const OWN_HEADINGS: Record<string, number> = {
    "booking.tsx": 1,
    "cta-photo.tsx": 1,
    "cta-quiet.tsx": 1,
    "cta-split.tsx": 1,
    "cta-statement.tsx": 1,
    "cta.tsx": 1,
    "enquiry.tsx": 1,
    "feed-failed.tsx": 1,
    "on-today.tsx": 1,
    "visit-us-headline.tsx": 1,
    "visit-us-map.tsx": 1,
    "visit-us.tsx": 1,
};

const SHARED = new Set(["layout-kit.tsx", "look-front.tsx"]);
const RAW_TYPE =
    /(?:^|[\s"'`])(?:text-\[[^\]]*px[^\]]*\]|text-(?:xs|sm|base|lg|[2-9]?xl)|font-(?:light|normal|medium|semibold|bold|extrabold)|font-site-heading)(?=$|[\s"'`])/;

/** Each `<h1`/`<h2` opening tag in a source, to its closing `>`. */
function headingTags(source: string): string[] {
    const tags: string[] = [];
    const re = /<h[12][\s>]/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(source)) !== null) {
        let depth = 0;
        let quote: string | null = null;
        let end = m.index + 3;
        for (; end < source.length; end++) {
            const c = source[end];
            if (quote) {
                if (c === quote) quote = null;
            } else if (c === '"' || c === "'" || c === "`") quote = c;
            else if (c === "{") depth++;
            else if (c === "}") depth--;
            else if (c === ">" && depth === 0) break;
        }
        tags.push(source.slice(m.index, end + 1));
    }
    return tags;
}

describe("blocks draw their headings with the shared pieces", () => {
    it("counts no more hard-coded headings than today, file by file", () => {
        const counts: Record<string, number> = {};
        const dir = path.join(SRC, "blocks");
        for (const name of readdirSync(dir).sort()) {
            if (!name.endsWith(".tsx") || name.includes(".test.")) continue;
            if (SHARED.has(name)) continue;
            const source = readFileSync(path.join(dir, name), "utf8");
            const n = headingTags(source).filter((t) =>
                RAW_TYPE.test(t),
            ).length;
            if (n > 0) counts[name] = n;
        }
        expect(counts).toEqual(OWN_HEADINGS);
    });

    it("finds a raw size, weight or family on a heading", () => {
        const tags = headingTags(
            'x <h2 className="text-[32px] font-bold">A</h2> <h2 className={layoutH2(look)}>B</h2> <h1 className={cn("font-site-heading", a > b && "x")}>C</h1>',
        );
        expect(tags.map((t) => RAW_TYPE.test(t))).toEqual([true, false, true]);
    });
});

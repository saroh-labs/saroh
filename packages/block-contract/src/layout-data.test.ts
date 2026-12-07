import { describe, expect, it } from "vitest";

import { BLOCK_META } from "./fixtures";
import { parseRenderedContent } from "./rendered";
import type { SectionType } from "./section-contract";
import {
    FEATURE_ICONS,
    latestContractVersion,
    parseSectionContent,
} from "./section-contract";
import { toRendered } from "./to-rendered";

/**
 * U2 (layout library plan, 5 Dec): the optional data the new layouts read.
 * Each field is optional, writes no default, and round-trips as written.
 */

const photo = {
    src: "https://cdn.example.com/a.jpg",
    alt: "A bunch of marigolds",
};
const brief = "Morning light on the shop counter";

/** Content for each block that takes a new field, with the field set. */
const WITH_NEW_FIELDS: [SectionType, Record<string, unknown>][] = [
    [
        "hero",
        {
            heading: "Flowers from our own beds",
            panel: { kind: "shelf", productIds: ["p_1", "p_2", "p_3"] },
        },
    ],
    [
        "cta",
        {
            label: "Visit the shop",
            action: { kind: "page", pageId: "page_1" },
            style: "primary",
            image: photo,
            imageBrief: brief,
        },
    ],
    [
        "features",
        {
            items: [
                { title: "Bought by taste", icon: "leaf" },
                { title: "Ships across India" },
            ],
            button: {
                label: "Shop the bouquets",
                action: { kind: "url", href: "/shop" },
                style: "primary",
            },
        },
    ],
    ["person", { name: "Meera", intro: "Three of us run the shop." }],
    [
        "projects",
        {
            items: [
                {
                    title: "The hotel's lobby flowers",
                    client: "Hotel Sonar",
                    size: "40 rooms",
                },
            ],
        },
    ],
    ["plans", { image: photo, imageBrief: brief }],
    ["booking", { image: photo, imageBrief: brief }],
    [
        "faq",
        {
            items: [{ question: "Do you ship?", answer: "Across India." }],
            showAsk: true,
        },
    ],
    [
        "testimonials",
        {
            items: [{ quote: "Lovely.", name: "Sam" }],
            image: photo,
            imageBrief: brief,
        },
    ],
    [
        "enquiry",
        {
            fields: [{ name: "email", label: "Email", type: "email" }],
            image: photo,
            imageBrief: brief,
            reasonLine: "Pick what it is about",
        },
    ],
];

const parseLatest = (type: SectionType, content: unknown) =>
    parseSectionContent(type, latestContractVersion(type), content);

describe("optional data for the new layouts (U2)", () => {
    it.each(WITH_NEW_FIELDS)(
        "%s keeps its new fields as written",
        (type, c) => {
            const result = parseLatest(type, c);
            if (!result.success) throw new Error(result.error.message);
            expect(result.data).toMatchObject(c);
            // And a published copy of it is one the renderer can read.
            const rendered = toRendered(type, result.data, {
                resolvePage: () => "/visit",
            });
            expect(parseRenderedContent(type, rendered).success).toBe(true);
        },
    );

    it("takes a shelf with no products, and refuses a fourth", () => {
        expect(
            parseLatest("hero", { heading: "Hi", panel: { kind: "shelf" } })
                .success,
        ).toBe(true);
        expect(
            parseLatest("hero", {
                heading: "Hi",
                panel: { kind: "shelf", productIds: [] },
            }).success,
        ).toBe(true);
        expect(
            parseLatest("hero", {
                heading: "Hi",
                panel: { kind: "shelf", productIds: ["a", "b", "c", "d"] },
            }).success,
        ).toBe(false);
    });

    it("takes the house icons only: no other name, no emoji", () => {
        const withIcon = (icon: unknown) =>
            parseLatest("features", { items: [{ title: "A", icon }] }).success;
        for (const icon of FEATURE_ICONS) expect(withIcon(icon)).toBe(true);
        for (const icon of ["rocket", "🍃", "<svg/>", "", 3]) {
            expect(withIcon(icon)).toBe(false);
        }
    });

    it("resolves a Highlights button's action at publish, as a hero's", () => {
        const rendered = toRendered(
            "features",
            {
                items: [{ title: "A" }],
                button: {
                    label: "Visit",
                    action: { kind: "page", pageId: "page_1" },
                },
            },
            { resolvePage: (id) => (id === "page_1" ? "/visit" : undefined) },
        ) as { button: { href: string } };
        expect(rendered.button.href).toBe("/visit");
    });

    it("leaves a Highlights block with no button as the same object", () => {
        const draft = { items: [{ title: "A" }] };
        expect(
            toRendered("features", draft, { resolvePage: () => undefined }),
        ).toBe(draft);
    });

    /**
     * Byte-stability: every block's examples saved through today's contract
     * come back with exactly the keys they went in with, at every depth the
     * new fields live: nothing is defaulted into a section that never set
     * one.
     */
    it("writes none of the new fields into a section that never set them", () => {
        const NEW_KEYS = [
            "productIds",
            "icon",
            "button",
            "intro",
            "client",
            "size",
            "image",
            "imageBrief",
            "showAsk",
            "reasonLine",
        ];
        const keysIn = (value: unknown, out = new Set<string>()) => {
            if (value && typeof value === "object") {
                for (const [k, v] of Object.entries(value)) {
                    out.add(k);
                    keysIn(v, out);
                }
            }
            return out;
        };
        let checked = 0;
        for (const type of Object.keys(BLOCK_META) as SectionType[]) {
            for (const content of Object.values(BLOCK_META[type].fixtures)) {
                const result = parseLatest(type, content);
                if (!result.success) continue;
                checked += 1;
                const before = keysIn(content);
                const after = keysIn(result.data);
                for (const key of NEW_KEYS) {
                    if (!before.has(key)) expect(after.has(key)).toBe(false);
                }
            }
        }
        expect(checked).toBeGreaterThan(20);
    });
});

/* U6: a choice field picks one of 2 to 12 options; no migration, Form.fields is JSON. */
describe("enquiry choice field", () => {
    const withChoice = (options: string[]) => ({
        formId: "form_1",
        fields: [
            { name: "email", label: "Email", type: "email" },
            { name: "about", label: "About", type: "choice", options },
        ],
    });
    const parses = (options: string[]) =>
        parseSectionContent(
            "enquiry",
            latestContractVersion("enquiry"),
            withChoice(options),
        ).success;

    it("takes two options or more, blank lines ignored", () => {
        expect(parses(["An order", "A group booking", ""])).toBe(true);
        expect(parses(["Only one", "  "])).toBe(false);
    });

    it("keeps its options on the published form", () => {
        const rendered = parseRenderedContent(
            "enquiry",
            withChoice(["A", "B"]),
        );
        expect(rendered.success && rendered.data.fields[1]?.options).toEqual([
            "A",
            "B",
        ]);
    });
});

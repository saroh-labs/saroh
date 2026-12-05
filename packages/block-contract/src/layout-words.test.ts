import { describe, expect, it } from "vitest";

import { BLOCK_META } from "./fixtures";
import { parseRenderedContent } from "./rendered";
import type { SectionType } from "./section-contract";
import { latestContractVersion, parseSectionContent } from "./section-contract";
import { toRendered } from "./to-rendered";

/**
 * The 5 Dec layouts' own words (owner, 5 Dec: every word a site shows is
 * the merchant's to change). Each is optional, round-trips as written,
 * reaches the published copy, and is never written into a section that
 * did not set it.
 */

const WORDS: [SectionType, Record<string, unknown>][] = [
    [
        "hero",
        {
            heading: "Hi",
            panel: {
                kind: "shelf",
                viewLabel: "Open",
                shopLabel: "Whole shop",
                shopLine: "All of it is here.",
            },
        },
    ],
    [
        "cta",
        {
            label: "Book",
            action: { kind: "url", href: "/book" },
            heading: "Come in",
            text: "Any day.",
        },
    ],
    [
        "gallery",
        {
            images: [{ src: "https://cdn.example.com/a.jpg" }],
            title: "The room",
            intro: "Light all day.",
        },
    ],
    [
        "faq",
        {
            items: [{ question: "Open Sunday?", answer: "Yes." }],
            askLine: "Still stuck?",
            callLabel: "Ring us",
            whatsappLabel: "Chat",
            messageLabel: "Write",
        },
    ],
    [
        "testimonials",
        {
            items: [{ quote: "Good.", name: "Sam" }],
            reviewsNote: "Verified buyers only.",
        },
    ],
    ["visitUs", { directionsLabel: "Find us", callLabel: "Ring" }],
    ["journal", { indexLabel: "Every story" }],
    ["plans", { leadNote: "Pause or stop any month" }],
    ["productGrid", { rowButton: true, buttonStyle: "soft" }],
    [
        "projects",
        {
            items: [{ title: "Hotel menu" }],
            intro: "Rooms we have done.",
            roleLabel: "Our part",
            clientLabel: "Client",
            sizeLabel: "Scale",
            linkLabel: "Read the case",
        },
    ],
    [
        "enquiry",
        {
            fields: [{ name: "email", label: "Email", type: "email" }],
            callLabel: "Ring",
            whatsappLabel: "Chat",
        },
    ],
    [
        "booking",
        {
            nextOpenLabel: "Soonest",
            bookLabel: "Take",
            allTimesLabel: "More times",
            pickDayLabel: "Choose a day",
            pickTimeLabel: "Choose a time on",
            nextLabel: "Go on",
            callLabel: "Phone",
            whatsappLabel: "Chat",
            messageLabel: "Ask",
        },
    ],
];

const NEW_KEYS: string[] = Array.from(
    new Set(
        WORDS.flatMap(([, c]) => [
            ...Object.keys(c),
            ...Object.keys((c.panel as object | undefined) ?? {}),
        ]),
    ),
).filter(
    (k) =>
        ![
            "heading",
            "label",
            "action",
            "images",
            "items",
            "fields",
            "panel",
            "kind",
        ].includes(k),
);

const parseLatest = (type: SectionType, content: unknown) =>
    parseSectionContent(type, latestContractVersion(type), content);

describe("the 5 Dec layouts' words", () => {
    it.each(WORDS)("%s keeps the merchant's words", (type, c) => {
        const result = parseLatest(type, c);
        if (!result.success) throw new Error(result.error.message);
        expect(result.data).toMatchObject(c);
        const rendered = toRendered(type, result.data, {
            resolvePage: () => "/book",
        });
        const published = parseRenderedContent(type, rendered);
        if (!published.success) {
            throw new Error(JSON.stringify(published.issues));
        }
        const words = (value: object) =>
            Object.fromEntries(
                Object.entries(value).filter(([k]) => NEW_KEYS.includes(k)),
            );
        expect(published.data).toMatchObject(words(c));
        if (c.panel) {
            expect((published.data as { panel: object }).panel).toMatchObject(
                words(c.panel),
            );
        }
    });

    it("refuses a button's words past 40 characters", () => {
        expect(
            parseLatest("journal", { indexLabel: "x".repeat(41) }).success,
        ).toBe(false);
    });

    it("writes none of them into a section that never set them", () => {
        const keysIn = (value: unknown, out = new Set<string>()) => {
            if (value && typeof value === "object") {
                for (const [k, v] of Object.entries(value)) {
                    out.add(k);
                    keysIn(v, out);
                }
            }
            return out;
        };
        for (const type of Object.keys(BLOCK_META) as SectionType[]) {
            for (const content of Object.values(BLOCK_META[type].fixtures)) {
                const result = parseLatest(type, content);
                if (!result.success) continue;
                const before = keysIn(content);
                const after = keysIn(result.data);
                for (const key of NEW_KEYS) {
                    if (!before.has(key)) expect(after.has(key)).toBe(false);
                }
            }
        }
    });
});

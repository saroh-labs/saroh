import { describe, expect, it } from "vitest";

import {
    ASK_AI_CARD_ITEMS,
    ASK_AI_IMAGE_MAX_BYTES,
    ASK_AI_IMAGES_MAX,
    ASK_AI_INFO_KINDS,
    askAiEvent,
    askAiInfoCard,
    askAiMessage,
    askAiTurnBody,
    isAskAiStarter,
} from "./ask-ai";

const table = {
    kind: "table",
    data: {
        title: "Unpaid bills",
        columns: ["Bill", "Customer"],
        rows: [["INV-1", "Asha"]],
        more: 3,
        link: { label: "Open in Invoices", href: "/billing/invoices" },
    },
};

const product = {
    id: "p1",
    name: "Sourdough",
    imageUrl: null,
    price: "INR 180.00",
    sold: 12,
    amount: null,
    stock: null,
    href: "/commerce/products/p1",
};

describe("Ask AI's answer cards", () => {
    it("parses a table and a products card, as an event and on a saved message", () => {
        expect(askAiInfoCard.parse(table)).toEqual(table);
        const products = {
            kind: "products",
            data: { title: "Best sellers", items: [product] },
        };
        expect(askAiInfoCard.parse(products)).toEqual(products);
        expect(askAiEvent.parse({ type: "card", ...table })).toMatchObject({
            kind: "table",
        });
        expect(
            askAiMessage.parse({
                id: "m1",
                role: "ASSISTANT",
                outcome: "ANSWERED",
                text: "Three bills.",
                cards: [table],
                createdAt: "2026-11-14T10:00:00Z",
            }).cards,
        ).toEqual([table]);
    });

    it("refuses an unknown kind and more items than a card shows", () => {
        expect(
            askAiInfoCard.safeParse({ kind: "chart", data: {} }).success,
        ).toBe(false);
        expect(
            askAiInfoCard.safeParse({
                kind: "products",
                data: {
                    title: "Products",
                    items: Array.from(
                        { length: ASK_AI_CARD_ITEMS + 1 },
                        () => product,
                    ),
                },
            }).success,
        ).toBe(false);
    });
});

describe("record and stat cards (DEC-308, catalogue 1 and 2)", () => {
    const record = {
        kind: "record",
        data: {
            title: "Rahul Verma",
            subtitle: "Cleaning · 30 min",
            person: "Rahul Verma",
            status: { label: "Confirmed", tone: "success" },
            fields: [
                { label: "When", value: "Sat 20 Dec, 10:00" },
                { label: "Ref", value: "BK-2041", mono: true },
            ],
            link: { label: "Open booking", href: "/bookings/b1" },
        },
    };
    const stat = {
        kind: "stat",
        data: {
            title: "Bookings this week",
            period: "15 to 21 Dec",
            figure: "42",
            compare: "6 more than last week",
            bars: [
                { label: "Mon", value: 4 },
                { label: "Sat", value: 9 },
            ],
        },
    };

    it("parses both, as an event and on a saved message", () => {
        expect(askAiInfoCard.parse(record)).toEqual(record);
        expect(askAiInfoCard.parse(stat)).toEqual(stat);
        expect(askAiEvent.parse({ type: "card", ...stat })).toMatchObject({
            kind: "stat",
        });
        for (const kind of ASK_AI_INFO_KINDS) {
            expect(
                askAiInfoCard.options.map((o) => o.shape.kind.value),
            ).toContain(kind);
        }
    });

    it("refuses a link off the app, an unknown tone and a negative bar", () => {
        const off = structuredClone(record);
        off.data.link.href = "//evil.example";
        expect(askAiInfoCard.safeParse(off).success).toBe(false);
        const tone = structuredClone(record);
        tone.data.status.tone = "loud";
        expect(askAiInfoCard.safeParse(tone).success).toBe(false);
        const bar = structuredClone(stat);
        bar.data.bars[0].value = -1;
        expect(askAiInfoCard.safeParse(bar).success).toBe(false);
    });
});

describe("Ask AI's page and common questions", () => {
    it("takes a question about a page, and refuses an unknown kind", () => {
        const about = { kind: "customer", id: "c1", label: "Kavya Menon" };
        expect(askAiTurnBody.parse({ question: "Hi", about }).about).toEqual(
            about,
        );
        expect(
            askAiTurnBody.safeParse({
                question: "Hi",
                about: { kind: "admin", label: "x" },
            }).success,
        ).toBe(false);
    });

    it("tells a common question by its words alone", () => {
        expect(isAskAiStarter("What's my busiest day this week?")).toBe(true);
        expect(isAskAiStarter("  What's my busiest day this week? ")).toBe(
            true,
        );
        expect(isAskAiStarter("What's my busiest day this year?")).toBe(false);
        expect(
            isAskAiStarter("How could this section's words be clearer?"),
        ).toBe(true);
    });

    it("takes a page, a section and a post of the website", () => {
        for (const about of [
            { kind: "site_page", id: "s1:p1", label: "Home page" },
            {
                kind: "site_section",
                id: "s1:p1:hero-1",
                label: "Home · Top of the page",
            },
            { kind: "post", id: "s1:post1", label: "Our new menu" },
        ]) {
            expect(
                askAiTurnBody.parse({ question: "Hi", about }).about,
            ).toEqual(about);
        }
    });
});

describe("images on a turn (owner, 22 Nov)", () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `m${i}`);

    it("takes up to ten images, and refuses an eleventh", () => {
        expect(
            askAiTurnBody.safeParse({ question: "Hi", images: ids(10) })
                .success,
        ).toBe(true);
        expect(
            askAiTurnBody.safeParse({ question: "Hi", images: ids(11) })
                .success,
        ).toBe(false);
    });

    it("lets images go without words, but not nothing at all", () => {
        expect(
            askAiTurnBody.safeParse({ question: "  ", images: ["m1"] }).success,
        ).toBe(true);
        expect(askAiTurnBody.safeParse({ question: "  " }).success).toBe(false);
        expect(
            askAiTurnBody.safeParse({ question: "", images: [] }).success,
        ).toBe(false);
    });

    it("says the limits the composer and the media store share", () => {
        expect(ASK_AI_IMAGES_MAX).toBe(10);
        expect(ASK_AI_IMAGE_MAX_BYTES).toBe(5 * 1024 * 1024);
    });
});

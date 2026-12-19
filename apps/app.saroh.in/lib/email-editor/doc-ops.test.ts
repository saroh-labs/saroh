import type { EmailDocument, EmailLook, Run } from "@saroh/email-blocks";
import {
    DEFAULT_BUSINESS_LOOK,
    parseBusinessDocument,
} from "@saroh/email-blocks";
import { describe, expect, it } from "vitest";

import {
    addBlock,
    blockName,
    changeCount,
    checkDocument,
    lookChangeCount,
    moveBlock,
    paragraphsToTip,
    record,
    redo,
    removeBlock,
    startHistory,
    tipToLine,
    tipToParagraphs,
    undo,
} from "./doc-ops";

const t = (text: string): Run => ({ text });
const d = (detail: string): Run => ({ detail });

const DOC: EmailDocument = {
    subject: [t("Invoice "), d("number")],
    preview: [d("business"), t(" sent you an invoice.")],
    blocks: [
        {
            type: "text",
            id: "intro",
            paragraphs: [[t("Hi "), d("firstName"), t(",")]],
        },
        {
            type: "facts",
            id: "invoice",
            locked: true,
            rows: [{ label: "Invoice", detail: "number" }],
            total: { label: "Amount", detail: "total" },
        },
        {
            type: "button",
            id: "pay",
            locked: true,
            label: "Open invoice",
            href: { detail: "payLink" },
        },
    ],
};

describe("blocks: add, move, remove", () => {
    it("adds a block after the chosen one, with an id no block has", () => {
        const { doc, id } = addBlock(DOC, "text", 1);
        expect(id).toBe("text-1");
        expect(doc.blocks.map((b) => b.id)).toEqual([
            "intro",
            "text-1",
            "invoice",
            "pay",
        ]);
        expect(addBlock(doc, "text").id).toBe("text-2");
        // Every new block is one the API accepts.
        for (const type of [
            "text",
            "image",
            "button",
            "divider",
            "space",
            "socials",
            "note",
        ] as const) {
            expect(() =>
                parseBusinessDocument(addBlock(DOC, type).doc),
            ).not.toThrow();
        }
    });

    it("moves a block, locked or not", () => {
        expect(moveBlock(DOC, 2, 0).blocks.map((b) => b.id)).toEqual([
            "pay",
            "intro",
            "invoice",
        ]);
        expect(moveBlock(DOC, 0, 9)).toBe(DOC);
    });

    it("removes an unlocked block and never a locked one", () => {
        expect(removeBlock(DOC, "intro").blocks.map((b) => b.id)).toEqual([
            "invoice",
            "pay",
        ]);
        expect(removeBlock(DOC, "invoice")).toBe(DOC);
        expect(removeBlock(DOC, "pay")).toBe(DOC);
    });

    it("names a block by its words, details as their samples", () => {
        const fill = (k: string) => (k === "firstName" ? "Meera" : "");
        expect(blockName(DOC.blocks[0], fill)).toBe("Text · Hi Meera,");
        expect(blockName(DOC.blocks[1], fill)).toBe("Invoice details");
        expect(blockName(DOC.blocks[2], fill)).toBe("Button · Open invoice");
        expect(
            blockName(
                {
                    type: "text",
                    id: "two",
                    paragraphs: [[t("Hi,")], [t("Thanks")]],
                },
                fill,
            ),
        ).toBe("Text · Hi, Thanks");
    });

    it("says a document too long to save before sending it", () => {
        expect(checkDocument(DOC)).toBeNull();
        const long = {
            ...DOC,
            blocks: [
                {
                    type: "text" as const,
                    id: "x",
                    paragraphs: [[t("a".repeat(2001))]],
                },
            ],
        };
        expect(checkDocument(long)).toMatch(/too long/);
    });
});

describe("words <-> Tiptap", () => {
    it("round-trips runs with marks, a link, a line break and details", () => {
        const ps: Run[][] = [
            [
                t("Hi "),
                d("firstName"),
                { text: ", see ", bold: true },
                { text: "here", href: "https://example.com/a", italic: true },
            ],
            [t("Line one\nline two")],
            [],
        ];
        expect(tipToParagraphs(paragraphsToTip(ps))).toEqual(ps);
    });

    it("writes a detail as one atom with its key, and reads it back", () => {
        const tip = paragraphsToTip([[t("Hi "), d("firstName")]]);
        expect(tip.content?.[0].content?.[1]).toEqual({
            type: "detail",
            attrs: { key: "firstName" },
        });
        expect(
            tipToParagraphs({
                type: "doc",
                content: [
                    {
                        type: "paragraph",
                        content: [
                            { type: "detail", attrs: { key: "number" } },
                            { type: "text", text: "a" },
                            { type: "text", text: "b" },
                        ],
                    },
                ],
            }),
        ).toEqual([[d("number"), t("ab")]]);
    });

    it("joins paragraphs into one line for a heading or the subject", () => {
        expect(
            tipToLine(
                paragraphsToTip([[t("Invoice "), d("number")], [t("x")]]),
            ),
        ).toEqual([t("Invoice "), d("number"), t(" x")]);
        expect(tipToLine({ type: "doc" })).toEqual([t("")]);
    });
});

describe("Publish's count", () => {
    it("is nothing for the same words", () => {
        expect(changeCount(DOC, structuredClone(DOC))).toBe(0);
        expect(changeCount(null, DOC)).toBe(0);
    });

    it("counts each block changed, added or removed, the subject, and a new order", () => {
        const edited: EmailDocument = {
            ...DOC,
            subject: [t("Your invoice")],
            blocks: [
                DOC.blocks[2],
                DOC.blocks[1],
                { type: "divider", id: "divider-1" },
            ],
        };
        // subject + divider added + intro removed + order (pay before invoice)
        expect(changeCount(edited, DOC)).toBe(4);
        expect(changeCount(moveBlock(DOC, 0, 2), DOC)).toBe(1);
    });

    it("counts the Look's changed fields, the footer's each", () => {
        const look: EmailLook = {
            ...DEFAULT_BUSINESS_LOOK,
            buttons: "soft",
            footer: { ...DEFAULT_BUSINESS_LOOK.footer, signOff: "Team" },
        };
        expect(lookChangeCount(look, DEFAULT_BUSINESS_LOOK)).toBe(2);
        expect(
            lookChangeCount(DEFAULT_BUSINESS_LOOK, DEFAULT_BUSINESS_LOOK),
        ).toBe(0);
    });
});

describe("Undo", () => {
    it("joins typing within a second into one step, and redoes it", () => {
        let h = startHistory(0);
        h = record(h, 1, 1000, true);
        h = record(h, 2, 1500, true);
        h = record(h, 3, 5000, false);
        expect(h.past).toEqual([0, 2]);
        h = undo(h);
        expect(h.present).toBe(2);
        h = undo(h);
        expect(h.present).toBe(0);
        expect(undo(h)).toBe(h);
        h = redo(h);
        expect(h.present).toBe(2);
    });
});

// @vitest-environment jsdom
import type { EmailDocument } from "@saroh/email-blocks";
import { DEFAULT_BUSINESS_LOOK } from "@saroh/email-blocks";
import { describe, expect, it } from "vitest";

import { partOf, previewHtml } from "./preview";

const DOC: EmailDocument = {
    subject: [{ text: "Hello" }],
    blocks: [
        {
            type: "text",
            id: "intro",
            paragraphs: [[{ text: "Hi " }, { detail: "firstName" }]],
        },
        { type: "divider", id: "line" },
    ],
};

function draw(selected: Parameters<typeof previewHtml>[0]["selected"]) {
    return previewHtml({
        doc: DOC,
        look: DEFAULT_BUSINESS_LOOK,
        brand: { kind: "business", name: "Prana <Yoga>" },
        details: { firstName: "Meera" },
        selected,
        ring: "hsl(38 87% 55%)",
        pickable: true,
    });
}

describe("the canvas's email", () => {
    it("is the send's HTML with each block, the header and the footer marked", () => {
        const doc = new DOMParser().parseFromString(draw(null), "text/html");
        const intro = doc.querySelector('[data-block="intro"]');
        expect(intro?.textContent).toContain("Hi Meera");
        expect(doc.querySelector('[data-block="line"] hr')).not.toBeNull();
        expect(
            doc.querySelector('[data-part="header"]')?.textContent,
        ).toContain("Prana <Yoga>");
        expect(doc.querySelector('[data-part="footer"]')).not.toBeNull();
        // Nothing runs in it.
        expect(doc.querySelector("script")).toBeNull();
        expect(partOf(intro?.querySelector("p") ?? null)).toEqual({
            kind: "block",
            id: "intro",
        });
        expect(partOf(doc.querySelector('[data-part="footer"] p'))).toEqual({
            kind: "footer",
        });
    });

    it("outlines the chosen part", () => {
        expect(draw({ kind: "block", id: "intro" })).toContain(
            '[data-block="intro"],[data-block="intro"]:hover{outline:2px solid hsl(38 87% 55%)}',
        );
        expect(draw({ kind: "header" })).toContain('[data-part="header"],');
    });
});

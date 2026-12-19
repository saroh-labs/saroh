// @vitest-environment jsdom
import type { Run } from "@saroh/email-blocks";
import { Editor } from "@tiptap/react";
import { describe, expect, it } from "vitest";

import type { TipNode } from "@/lib/email-editor/doc-ops";
import { paragraphsToTip, tipToParagraphs } from "@/lib/email-editor/doc-ops";

import { runsExtensions } from "./runs-editor";

const LABELS = { firstName: "First name", number: "Invoice number" };

function through(ps: Run[][]) {
    const editor = new Editor({
        extensions: runsExtensions(LABELS, false),
        content: paragraphsToTip(ps),
    });
    const out = {
        runs: tipToParagraphs(editor.getJSON() as TipNode),
        html: editor.getHTML(),
        text: editor.getText(),
    };
    editor.destroy();
    return out;
}

describe("the words' Tiptap schema", () => {
    it("keeps runs as they were through a real editor", () => {
        const ps: Run[][] = [
            [
                { text: "Hi " },
                { detail: "firstName" },
                { text: ", invoice ", bold: true },
                { detail: "number" },
                { text: " is " },
                { text: "here", href: "https://example.com/i", italic: true },
            ],
            [{ text: "Two\nlines" }],
        ];
        expect(through(ps).runs).toEqual(ps);
    });

    it("draws a detail as a chip with its label, and writes it as {Label} in plain text", () => {
        const { html, text } = through([
            [{ text: "Hi " }, { detail: "firstName" }],
        ]);
        expect(html).toContain('data-detail="firstName"');
        expect(html).toContain(">First name</span>");
        expect(text).toBe("Hi {First name}");
    });

    it("drops formatting runs can't hold (strike, headings) from pasted HTML", () => {
        const editor = new Editor({
            extensions: runsExtensions(LABELS, false),
            content:
                '<h1>Big</h1><p><s>gone</s> <u>under</u> <span data-detail="number">x</span></p>',
        });
        const runs = tipToParagraphs(editor.getJSON() as TipNode);
        editor.destroy();
        expect(runs).toEqual([
            [{ text: "Big" }],
            [{ text: "gone under " }, { detail: "number" }],
        ]);
    });
});

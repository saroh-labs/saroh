import type { EmailDocument } from "@saroh/email-blocks";
import { DEFAULT_BUSINESS_LOOK } from "@saroh/email-blocks";
import { describe, expect, it } from "vitest";

import {
    changesLine,
    contrastLine,
    EMAIL_SWATCHES,
    lookChanges,
    sameAsWebsite,
    startingLook,
    swatchName,
} from "./look-form";
import { previewMessage, subjectWithLabels } from "./preview";
import type { EmailDetail, LookState } from "./queries";

const STATE: LookState = {
    default: { ...DEFAULT_BUSINESS_LOOK, colour: "#2F5D4A" },
    draft: null,
    published: null,
    revision: 0,
};

describe("the Look page's form", () => {
    it("starts from the draft, else what goes out, else the default", () => {
        expect(startingLook(STATE)).toBe(STATE.default);
        const published = { ...STATE.default, buttons: "soft" as const };
        expect(startingLook({ ...STATE, published })).toBe(published);
        const draft = { ...published, corners: "pill" as const };
        expect(startingLook({ ...STATE, published, draft })).toBe(draft);
    });

    it("counts what changed, footer included, and says it once", () => {
        const base = STATE.default;
        expect(lookChanges(base, base)).toBe(0);
        // A colour typed in another case is no change.
        expect(lookChanges(base, { ...base, colour: "#2f5d4a" })).toBe(0);
        const next = {
            ...base,
            colour: "#8A3324",
            footer: { ...base.footer, signOff: "Team Prana" },
        };
        expect(lookChanges(base, next)).toBe(2);
        expect(changesLine(1)).toBe(
            "1 unsaved change · customers see it from the next email",
        );
        expect(changesLine(2)).toMatch(/^2 unsaved changes/);
    });

    it("same as my website is the default's colour", () => {
        expect(sameAsWebsite(STATE.default, STATE)).toBe(true);
        expect(
            sameAsWebsite({ ...STATE.default, colour: "#8A3324" }, STATE),
        ).toBe(false);
    });

    it("says which words read on the colour, and how well", () => {
        const brick = contrastLine("#8A3324");
        expect(brick.ok).toBe(true);
        expect(brick.text).toMatch(
            /^White words on it read clearly \(\d+\.\d : 1\)$/,
        );
        expect(contrastLine("#F5D76E").text).toMatch(/^Dark words/);
        // Every offered swatch takes white words and has a name.
        for (const hex of EMAIL_SWATCHES) {
            expect(contrastLine(hex).ok).toBe(true);
            expect(swatchName(hex)).not.toBe(hex);
        }
    });
});

const DOC: EmailDocument = {
    subject: [{ text: "Invoice " }, { detail: "invoiceNumber" }],
    blocks: [
        {
            type: "heading",
            id: "h",
            runs: [{ text: "Invoice " }, { detail: "invoiceNumber" }],
        },
    ],
};

const DETAIL: EmailDetail = {
    key: "invoice",
    label: "Invoices and receipts",
    look: STATE,
    messages: [
        {
            key: "sent",
            label: "Invoice sent",
            editable: true,
            details: [
                {
                    key: "invoiceNumber",
                    label: "Invoice number",
                    sample: "INV-0142",
                },
            ],
            default: DOC,
            draft: null,
            published: null,
            revision: 0,
        },
    ],
};

describe("the preview", () => {
    it("renders the email in the look with its samples, escaped", () => {
        const shown = previewMessage(
            DETAIL,
            DETAIL.messages[0],
            STATE.default,
            "Prana <Yoga>",
        );
        expect(shown?.subject).toBe("Invoice INV-0142");
        expect(shown?.html).toContain("INV-0142");
        expect(shown?.html).not.toContain("<Yoga>");
    });

    it("draws nothing for an email Saroh writes, whose default is null", () => {
        const lookOnly = { ...DETAIL.messages[0], default: null };
        expect(
            previewMessage(DETAIL, lookOnly, STATE.default, "Prana"),
        ).toBeNull();
        expect(subjectWithLabels(lookOnly)).toBeNull();
    });

    it("names a subject's details by their label", () => {
        expect(subjectWithLabels(DETAIL.messages[0])).toEqual([
            { text: "Invoice " },
            { detail: "Invoice number" },
        ]);
    });
});

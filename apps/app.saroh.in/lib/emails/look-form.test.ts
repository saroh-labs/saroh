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
import {
    previewMessage,
    rowMessages,
    stoppedLine,
    subjectWithLabels,
} from "./preview";
import type { EmailDetail, EmailMessage, LookState } from "./queries";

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

    it("frames it with why they got it, and a stop link only on a switchable email (DEC-305)", () => {
        const message = {
            ...DETAIL.messages[0],
            reason: "You're getting this because you booked with Prana.",
        };
        const always = previewMessage(DETAIL, message, STATE.default, "Prana");
        expect(always?.html).toContain("because you booked with Prana.");
        expect(always?.html).not.toContain("Stop these emails");
        const switchable = previewMessage(
            { ...DETAIL, stopped: 0 },
            message,
            STATE.default,
            "Prana",
        );
        expect(switchable?.html).toContain("Stop these emails");
    });

    it("says how many stopped a switchable email, and nothing for one always on", () => {
        expect(stoppedLine(null)).toBeNull();
        expect(stoppedLine(undefined)).toBeNull();
        expect(stoppedLine(0)).toBe("No customers have stopped these");
        expect(stoppedLine(1)).toBe("1 customer stopped these");
        expect(stoppedLine(12)).toBe("12 customers stopped these");
    });

    it("draws nothing for an email Saroh writes, whose default is null", () => {
        const lookOnly = { ...DETAIL.messages[0], default: null };
        expect(
            previewMessage(DETAIL, lookOnly, STATE.default, "Prana"),
        ).toBeNull();
        expect(subjectWithLabels(lookOnly)).toBeNull();
    });

    it("draws an email Saroh writes from its sampled preview", () => {
        const lookOnly = {
            ...DETAIL.messages[0],
            default: null,
            editable: false,
            preview: {
                subject: [{ text: "You're booked with Prana" }],
                blocks: [
                    {
                        type: "trusted" as const,
                        id: "body",
                        html: "<p>Hi Meera,</p>",
                    },
                ],
            },
        };
        const shown = previewMessage(DETAIL, lookOnly, STATE.default, "Prana");
        expect(shown?.subject).toBe("You're booked with Prana");
        expect(shown?.html).toContain("Hi Meera,");
        expect(subjectWithLabels(lookOnly)).toEqual([
            { text: "You're booked with Prana" },
        ]);
    });

    it("names a subject's details by their label", () => {
        expect(subjectWithLabels(DETAIL.messages[0])).toEqual([
            { text: "Invoice " },
            { detail: "Invoice number" },
        ]);
    });
});

describe("a row's messages, when none is chosen", () => {
    const m = (key: string, editable: boolean, published: unknown = null) =>
        ({
            ...DETAIL.messages[0],
            key,
            editable,
            published,
            draft: null,
        }) as EmailMessage;

    it("tests the first editable message, not the first one", () => {
        const detail = {
            messages: [m("A", false), m("B", true), m("C", true)],
        };
        expect(rowMessages(detail, "test")).toEqual(["B"]);
    });

    it("puts back every message with its own words", () => {
        const detail = {
            messages: [m("A", true), m("B", true, DOC), m("C", true, DOC)],
        };
        expect(rowMessages(detail, "reset")).toEqual(["B", "C"]);
        expect(rowMessages({ messages: [m("A", false)] }, "test")).toEqual([]);
    });
});

import { describe, expect, it } from "vitest";

import type { TemplateDraft } from "./form";
import {
    EMPTY_DRAFT,
    addableButtons,
    draftFromRow,
    draftProblems,
    previewOfComponents,
    previewOfDraft,
    statusWords,
    toInput,
} from "./form";
import type { TemplateRow } from "./queries";

/** The template builder's pure half (WA3): the same limits the API holds. */
const draft = (patch: Partial<TemplateDraft>): TemplateDraft => ({
    ...EMPTY_DRAFT,
    label: "Class reminder",
    body: "Hi {{first_name}}, see you tomorrow.",
    examples: { first_name: "Meera" },
    ...patch,
});

describe("template builder", () => {
    it("is happy with a whole template and sends only the examples in use", () => {
        const d = draft({ examples: { first_name: "Meera", gone: "x" } });
        expect(draftProblems(d)).toEqual({});
        expect(toInput(d)).toEqual({
            label: "Class reminder",
            category: "UTILITY",
            language: "en",
            body: "Hi {{first_name}}, see you tomorrow.",
            examples: { first_name: "Meera" },
            buttons: [],
        });
    });

    it("says what Meta would refuse, by field", () => {
        const refused = Object.keys(
            draftProblems(
                draft({
                    label: "!!",
                    body: "{{first_name}} hi",
                    header: "x".repeat(61),
                    footer: "Bye {{x}}",
                    examples: {},
                }),
            ),
        );
        for (const field of [
            "label",
            "body",
            "header",
            "footer",
            "examples.first_name",
        ]) {
            expect(refused).toContain(field);
        }
        const p = draftProblems(
            draft({
                buttons: [
                    { type: "URL", text: "Go", url: "http://x.com", phone: "" },
                ],
            }),
        );
        expect(p["buttons.0"]).toMatch(/https/);
    });

    it("offers only the buttons Meta still allows", () => {
        const url = { type: "URL" as const, text: "a", url: "", phone: "" };
        const call = {
            type: "PHONE_NUMBER" as const,
            text: "a",
            url: "",
            phone: "",
        };
        expect(addableButtons([url, url, call])).toEqual(["QUICK_REPLY"]);
    });

    it("previews details with their examples", () => {
        expect(
            previewOfDraft(draft({ header: "For {{first_name}}" })),
        ).toMatchObject({
            header: "For Meera",
            body: "Hi Meera, see you tomorrow.",
        });
        expect(previewOfDraft(draft({ examples: {} })).body).toBe(
            "Hi [first_name], see you tomorrow.",
        );
    });

    it("turns Meta's components back into a draft", () => {
        const row = {
            name: "class_reminder",
            language: "hi",
            category: "MARKETING",
            components: [
                {
                    type: "BODY",
                    text: "Hi {{first_name}}!",
                    example: {
                        body_text_named_params: [
                            { param_name: "first_name", example: "Meera" },
                        ],
                    },
                },
                {
                    type: "BUTTONS",
                    buttons: [
                        {
                            type: "URL",
                            text: "Visit",
                            url: "https://example.com",
                        },
                    ],
                },
            ],
        } as unknown as TemplateRow;
        expect(draftFromRow(row)).toMatchObject({
            label: "Class reminder",
            category: "MARKETING",
            language: "hi",
            body: "Hi {{first_name}}!",
            examples: { first_name: "Meera" },
            buttons: [
                {
                    type: "URL",
                    text: "Visit",
                    url: "https://example.com",
                    phone: "",
                },
            ],
        });
    });

    it("says Meta's decisions in words", () => {
        expect(statusWords("PENDING").label).toBe("In review");
        expect(statusWords("PAUSED").tone).toBe("warning");
    });

    it("previews a template's components alone, without its name", () => {
        expect(
            previewOfComponents([{ type: "BODY", text: "Hi {{1}}" }]).body,
        ).toBe("Hi [1]");
    });
});

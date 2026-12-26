import type { TemplateInput } from "./template-rules";
import { buildTemplate, metaName, variablesOf } from "./template-rules";

/** The builder's checks against Meta's limits (WA3). */
const base: TemplateInput = {
    label: "New batch this month",
    category: "MARKETING",
    language: "en",
    body: "Hi {{first_name}}! A new batch starts on {{date}}. Reply YES.",
    examples: { first_name: "Meera", date: "5 Jan" },
};

const problem = (patch: Partial<TemplateInput>) => {
    const r = buildTemplate({ ...base, ...patch });
    return r.ok ? null : r.problem;
};

describe("template rules", () => {
    it("names it as Meta wants", () => {
        expect(metaName("New batch — this month!")).toBe(
            "new_batch_this_month",
        );
        expect(metaName("Café offer")).toBe("cafe_offer");
        expect(metaName("!!!")).toBe("");
    });

    it("lists each variable once, in order", () => {
        expect(variablesOf("{{a}} {{ b }} {{a}}")).toEqual(["a", "b"]);
    });

    it("builds Meta's components with named examples and grouped buttons", () => {
        const r = buildTemplate({
            ...base,
            header: "News for {{first_name}}",
            footer: "Reply STOP to stop offers",
            buttons: [
                {
                    type: "URL",
                    text: "Timetable",
                    url: "https://example.com/classes",
                },
                { type: "QUICK_REPLY", text: "YES, hold a spot" },
                {
                    type: "PHONE_NUMBER",
                    text: "Call us",
                    phone: "+919876543210",
                },
            ],
        });
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        expect(r.template.name).toBe("new_batch_this_month");
        expect(r.template.components).toEqual([
            {
                type: "HEADER",
                format: "TEXT",
                text: "News for {{first_name}}",
                example: {
                    header_text_named_params: [
                        { param_name: "first_name", example: "Meera" },
                    ],
                },
            },
            {
                type: "BODY",
                text: base.body,
                example: {
                    body_text_named_params: [
                        { param_name: "first_name", example: "Meera" },
                        { param_name: "date", example: "5 Jan" },
                    ],
                },
            },
            { type: "FOOTER", text: "Reply STOP to stop offers" },
            {
                type: "BUTTONS",
                buttons: [
                    { type: "QUICK_REPLY", text: "YES, hold a spot" },
                    {
                        type: "URL",
                        text: "Timetable",
                        url: "https://example.com/classes",
                    },
                    {
                        type: "PHONE_NUMBER",
                        text: "Call us",
                        phone_number: "+919876543210",
                    },
                ],
            },
        ]);
    });

    it.each<[string, Partial<TemplateInput>, string]>([
        ["an empty name", { label: "  " }, "label"],
        ["an unknown language", { language: "english" }, "language"],
        ["a header over 60", { header: "x".repeat(61) }, "header"],
        ["two header details", { header: "{{first_name}} {{date}}" }, "header"],
        ["an empty body", { body: " " }, "body"],
        ["a body over 1024", { body: `Hi ${"x".repeat(1024)}` }, "body"],
        [
            "a body starting with a detail",
            { body: "{{first_name}}, hello there" },
            "body",
        ],
        [
            "a body ending with a detail",
            { body: "See you on {{date}}." },
            "body",
        ],
        [
            "a positional detail",
            { body: "Hi {{1}} there", examples: { 1: "Meera" } },
            "body",
        ],
        [
            "a detail without an example",
            { examples: { first_name: "Meera" } },
            "examples.date",
        ],
        ["a footer over 60", { footer: "x".repeat(61) }, "footer"],
        ["a footer with a detail", { footer: "Bye {{first_name}}" }, "footer"],
    ])("refuses %s", (_, patch, field) => {
        expect(problem(patch)?.field).toBe(field);
    });

    it("holds buttons to Meta's limits", () => {
        const qr = (n: number) =>
            Array.from({ length: n }, (_, i) => ({
                type: "QUICK_REPLY" as const,
                text: `Reply ${i}`,
            }));
        expect(problem({ buttons: qr(10) })).toBeNull();
        expect(problem({ buttons: qr(11) })?.field).toBe("buttons");
        const url = {
            type: "URL" as const,
            text: "Visit",
            url: "https://example.com",
        };
        expect(problem({ buttons: [url, url, url] })?.field).toBe("buttons");
        const call = {
            type: "PHONE_NUMBER" as const,
            text: "Call",
            phone: "+919876543210",
        };
        expect(problem({ buttons: [call, call] })?.field).toBe("buttons");
        expect(
            problem({
                buttons: [{ type: "QUICK_REPLY", text: "x".repeat(26) }],
            })?.field,
        ).toBe("buttons.0");
        expect(
            problem({ buttons: [{ ...url, url: "http://example.com" }] })
                ?.field,
        ).toBe("buttons.0");
        expect(problem({ buttons: [{ ...call, phone: "98765" }] })?.field).toBe(
            "buttons.0",
        );
    });
});

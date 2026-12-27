import {
    missingVariables,
    renderedBody,
    sendComponents,
    templateSend,
    templateVariables,
} from "./template-params";

const named = [
    { type: "HEADER", format: "TEXT", text: "For {{first_name}}" },
    { type: "BODY", text: "Hi {{first_name}}, see you at {{time}}." },
    { type: "BUTTONS", buttons: [] },
];

describe("template details (DEC-306)", () => {
    it("names each variable once, header and body", () => {
        expect(templateVariables(named)).toEqual(["first_name", "time"]);
        expect(
            missingVariables(named, { first_name: "Meera", time: " " }),
        ).toEqual(["time"]);
    });

    it("sends named variables by name, per part", () => {
        expect(
            sendComponents(named, { first_name: "Meera", time: "7:00" }),
        ).toEqual([
            {
                type: "header",
                parameters: [
                    {
                        type: "text",
                        parameter_name: "first_name",
                        text: "Meera",
                    },
                ],
            },
            {
                type: "body",
                parameters: [
                    {
                        type: "text",
                        parameter_name: "first_name",
                        text: "Meera",
                    },
                    { type: "text", parameter_name: "time", text: "7:00" },
                ],
            },
        ]);
    });

    it("sends numbered variables in number order, without names", () => {
        const numbered = [{ type: "BODY", text: "{{2}} then {{1}}" }];
        expect(sendComponents(numbered, { "1": "a", "2": "b" })).toEqual([
            {
                type: "body",
                parameters: [
                    { type: "text", text: "a" },
                    { type: "text", text: "b" },
                ],
            },
        ]);
        expect(renderedBody(numbered, { "1": "a", "2": "b" })).toBe("b then a");
    });

    it("has nothing to send for a template without variables or with an image header", () => {
        expect(
            sendComponents(
                [
                    { type: "HEADER", format: "IMAGE" },
                    { type: "BODY", text: "Hello" },
                ],
                {},
            ),
        ).toEqual([]);
        expect(templateVariables("not a list")).toEqual([]);
    });

    it("sends an automatic notice's ready-made components as they are", () => {
        const ready = [
            { type: "body", parameters: [{ type: "text", text: "x" }] },
        ];
        expect(templateSend(named, ready)).toBe(ready);
        expect(
            templateSend([{ type: "BODY", text: "Hi {{1}}" }], { "1": "Asha" }),
        ).toEqual([
            { type: "body", parameters: [{ type: "text", text: "Asha" }] },
        ]);
        expect(templateSend(named, null)).toEqual([
            {
                type: "header",
                parameters: [
                    { type: "text", parameter_name: "first_name", text: "" },
                ],
            },
            {
                type: "body",
                parameters: [
                    { type: "text", parameter_name: "first_name", text: "" },
                    { type: "text", parameter_name: "time", text: "" },
                ],
            },
        ]);
    });
});

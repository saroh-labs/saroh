/**
 * What Meta takes in a WhatsApp template (WA3, DEC-306), checked here so a
 * business hears what to fix before Meta is asked. Pure: the builder's
 * fields in, Meta's `components` out, or the first problem with its field.
 *
 * Meta's limits: a name of lowercase letters, digits and underscores up to
 * 512; a text header up to 60 with at most one variable; a body up to
 * 1,024 that neither starts nor ends with a variable; a footer up to 60
 * with none; up to 10 buttons, each up to 25 characters, of which at most
 * 2 visit a website and 1 calls; quick replies grouped before the rest.
 * Variables are named (`{{first_name}}`), each with an example.
 */

export const TEMPLATE_LIMITS = {
    name: 512,
    header: 60,
    body: 1024,
    footer: 60,
    buttons: 10,
    buttonText: 25,
    urlButtons: 2,
    phoneButtons: 1,
    url: 2000,
    phone: 20,
    example: 200,
} as const;

export const TEMPLATE_CATEGORIES = ["UTILITY", "MARKETING"] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const BUTTON_TYPES = ["QUICK_REPLY", "URL", "PHONE_NUMBER"] as const;
export type ButtonType = (typeof BUTTON_TYPES)[number];

export interface TemplateButtonInput {
    type: ButtonType;
    text: string;
    url?: string;
    phone?: string;
}

export interface TemplateInput {
    /** The name as the business typed it; Meta gets {@link metaName} of it. */
    label: string;
    category: TemplateCategory;
    language: string;
    header?: string;
    body: string;
    footer?: string;
    /** An example of each variable, by its name. */
    examples?: Record<string, string>;
    buttons?: TemplateButtonInput[];
}

export interface TemplateProblem {
    field: string;
    message: string;
}

export interface BuiltTemplate {
    name: string;
    language: string;
    category: TemplateCategory;
    components: Record<string, unknown>[];
}

const VAR = /\{\{([^{}]*)\}\}/g;
const NAMED = /^[a-z][a-z0-9_]*$/;
const LANGUAGE = /^[a-z]{2,3}(_[A-Z]{2})?$/;

/** "New batch this month!" → "new_batch_this_month", as Meta wants it. */
export function metaName(label: string): string {
    return (
        label
            .normalize("NFKD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "_")
            // Runs are one "_" by now; plain end checks keep the regex linear.
            .replace(/^_/, "")
            .replace(/_$/, "")
            .slice(0, TEMPLATE_LIMITS.name)
    );
}

/** The variables a text names, in order, each once. */
export function variablesOf(text: string): string[] {
    const names = [...text.matchAll(VAR)].map((m) => m[1].trim());
    return [...new Set(names)];
}

/** Check the builder's fields; the first problem, or Meta's template. */
export function buildTemplate(
    input: TemplateInput,
):
    | { ok: true; template: BuiltTemplate }
    | { ok: false; problem: TemplateProblem } {
    const problem = templateProblem(input);
    if (problem) return { ok: false, problem };
    return { ok: true, template: componentsOf(input) };
}

function templateProblem(input: TemplateInput): TemplateProblem | null {
    const L = TEMPLATE_LIMITS;
    const name = metaName(input.label);
    if (!name) {
        return {
            field: "label",
            message: "Give the template a name with letters or numbers in it.",
        };
    }
    if (!(TEMPLATE_CATEGORIES as readonly string[]).includes(input.category)) {
        return { field: "category", message: "Choose Utility or Offer." };
    }
    if (!LANGUAGE.test(input.language)) {
        return { field: "language", message: "Choose a language." };
    }

    const header = input.header?.trim() ?? "";
    const body = input.body.trim();
    const footer = input.footer?.trim() ?? "";

    if (header.length > L.header) {
        return {
            field: "header",
            message: `The top line can be up to ${L.header} characters.`,
        };
    }
    const headerVars = variablesOf(header);
    if (headerVars.length > 1) {
        return {
            field: "header",
            message: "The top line can have one detail at most.",
        };
    }
    if (!body) return { field: "body", message: "Write the message." };
    if (body.length > L.body) {
        return {
            field: "body",
            message: `The message can be up to ${L.body} characters.`,
        };
    }
    if (/^\{\{[^{}]*\}\}/.test(body) || /\{\{[^{}]*\}\}[.!?]?$/.test(body)) {
        return {
            field: "body",
            message:
                "Meta refuses a message that starts or ends with a detail. Add words before or after it.",
        };
    }
    if (footer.length > L.footer) {
        return {
            field: "footer",
            message: `The small line can be up to ${L.footer} characters.`,
        };
    }
    if (variablesOf(footer).length > 0) {
        return {
            field: "footer",
            message: "The small line can't have details in it.",
        };
    }

    for (const [field, text] of [
        ["header", header],
        ["body", body],
    ] as const) {
        for (const v of variablesOf(text)) {
            if (!NAMED.test(v)) {
                return {
                    field,
                    message: `"{{${v}}}" isn't a detail name: use lowercase letters, numbers and _, like {{first_name}}.`,
                };
            }
            const given: unknown = input.examples?.[v];
            const example = typeof given === "string" ? given.trim() : "";
            if (!example) {
                return {
                    field: `examples.${v}`,
                    message: `Meta needs an example for {{${v}}}.`,
                };
            }
            if (example.length > L.example || /[{}]/.test(example)) {
                return {
                    field: `examples.${v}`,
                    message: `The example for {{${v}}} is too long or has braces in it.`,
                };
            }
        }
    }

    const buttons = input.buttons ?? [];
    if (buttons.length > L.buttons) {
        return {
            field: "buttons",
            message: `A template can have up to ${L.buttons} buttons.`,
        };
    }
    if (buttons.filter((b) => b.type === "URL").length > L.urlButtons) {
        return {
            field: "buttons",
            message: `Up to ${L.urlButtons} buttons can open a website.`,
        };
    }
    if (
        buttons.filter((b) => b.type === "PHONE_NUMBER").length > L.phoneButtons
    ) {
        return { field: "buttons", message: "One button can call you." };
    }
    for (const [i, b] of buttons.entries()) {
        const text = b.text.trim();
        if (!text || text.length > L.buttonText) {
            return {
                field: `buttons.${i}`,
                message: `Each button needs words, up to ${L.buttonText} characters.`,
            };
        }
        if (variablesOf(text).length > 0) {
            return {
                field: `buttons.${i}`,
                message: "A button's words can't have details in them.",
            };
        }
        if (b.type === "URL") {
            const url = b.url?.trim() ?? "";
            if (
                !/^https:\/\/[^\s{}]+\.[^\s{}]+$/.test(url) ||
                url.length > L.url
            ) {
                return {
                    field: `buttons.${i}`,
                    message:
                        "A website button needs a full address starting https://.",
                };
            }
        }
        if (b.type === "PHONE_NUMBER") {
            const phone = b.phone?.trim() ?? "";
            if (!/^\+[1-9]\d{6,18}$/.test(phone)) {
                return {
                    field: `buttons.${i}`,
                    message:
                        "A call button needs a number with its country code, starting +.",
                };
            }
        }
    }
    return null;
}

const named = (text: string, examples: Record<string, string>) =>
    variablesOf(text).map((v) => ({
        param_name: v,
        example: examples[v].trim(),
    }));

function componentsOf(input: TemplateInput): BuiltTemplate {
    const examples = input.examples ?? {};
    const header = input.header?.trim() ?? "";
    const body = input.body.trim();
    const footer = input.footer?.trim() ?? "";
    const components: Record<string, unknown>[] = [];
    if (header) {
        const params = named(header, examples);
        components.push({
            type: "HEADER",
            format: "TEXT",
            text: header,
            ...(params.length
                ? { example: { header_text_named_params: params } }
                : {}),
        });
    }
    const bodyParams = named(body, examples);
    components.push({
        type: "BODY",
        text: body,
        ...(bodyParams.length
            ? { example: { body_text_named_params: bodyParams } }
            : {}),
    });
    if (footer) components.push({ type: "FOOTER", text: footer });
    const buttons = input.buttons ?? [];
    if (buttons.length) {
        // Meta wants quick replies together, before the website and call buttons.
        const ordered = [
            ...buttons.filter((b) => b.type === "QUICK_REPLY"),
            ...buttons.filter((b) => b.type !== "QUICK_REPLY"),
        ];
        components.push({
            type: "BUTTONS",
            buttons: ordered.map((b) =>
                b.type === "URL"
                    ? { type: "URL", text: b.text.trim(), url: b.url?.trim() }
                    : b.type === "PHONE_NUMBER"
                      ? {
                            type: "PHONE_NUMBER",
                            text: b.text.trim(),
                            phone_number: b.phone?.trim(),
                        }
                      : { type: "QUICK_REPLY", text: b.text.trim() },
            ),
        });
    }
    return {
        name: metaName(input.label),
        language: input.language,
        category: input.category,
        components,
    };
}

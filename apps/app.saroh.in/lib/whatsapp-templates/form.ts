import type { TemplateComponent, TemplateInput, TemplateRow } from "./queries";

/**
 * The template builder's pure half (WA3): the draft, what it sends, the
 * checks the API makes first (`template-rules.ts` there, the same limits),
 * the phone preview's words, and how a status or kind is said.
 */

export const LIMITS = {
    header: 60,
    body: 1024,
    footer: 60,
    buttons: 10,
    buttonText: 25,
    urlButtons: 2,
    phoneButtons: 1,
} as const;

export type ButtonType = "QUICK_REPLY" | "URL" | "PHONE_NUMBER";

export interface DraftButton {
    type: ButtonType;
    text: string;
    url: string;
    phone: string;
}

export interface TemplateDraft {
    label: string;
    category: "UTILITY" | "MARKETING";
    language: string;
    header: string;
    body: string;
    footer: string;
    examples: Record<string, string>;
    buttons: DraftButton[];
}

export const EMPTY_DRAFT: TemplateDraft = {
    label: "",
    category: "UTILITY",
    language: "en",
    header: "",
    body: "",
    footer: "",
    examples: {},
    buttons: [],
};

/** The languages offered, by Meta's codes. */
export const LANGUAGES: { value: string; label: string }[] = [
    { value: "en", label: "English" },
    { value: "en_US", label: "English (US)" },
    { value: "en_GB", label: "English (UK)" },
    { value: "hi", label: "Hindi" },
    { value: "bn", label: "Bengali" },
    { value: "gu", label: "Gujarati" },
    { value: "kn", label: "Kannada" },
    { value: "ml", label: "Malayalam" },
    { value: "mr", label: "Marathi" },
    { value: "pa", label: "Punjabi" },
    { value: "ta", label: "Tamil" },
    { value: "te", label: "Telugu" },
    { value: "ur", label: "Urdu" },
    { value: "ar", label: "Arabic" },
    { value: "es", label: "Spanish" },
    { value: "fr", label: "French" },
    { value: "de", label: "German" },
    { value: "pt_BR", label: "Portuguese (Brazil)" },
];

export const languageLabel = (code: string): string =>
    LANGUAGES.find((l) => l.value === code)?.label ?? code;

const VAR = /\{\{\s*([^{}]*?)\s*\}\}/g;
const NAMED = /^[a-z][a-z0-9_]*$/;

/** The variables a text names, in order, each once. */
export function variablesOf(text: string): string[] {
    return Array.from(new Set(Array.from(text.matchAll(VAR), (m) => m[1])));
}

export const draftVariables = (d: TemplateDraft): string[] =>
    Array.from(new Set(variablesOf(d.header).concat(variablesOf(d.body))));

/** "new_batch_this_month" → "New batch this month". */
export function humanName(name: string): string {
    const words = name.replace(/_/g, " ").trim();
    return words ? words[0].toUpperCase() + words.slice(1) : name;
}

/** As Meta will name it: "New batch!" → "new_batch". */
export function metaName(label: string): string {
    return label
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
}

/** What the builder sends: trimmed, examples only for details in use. */
export function toInput(d: TemplateDraft): TemplateInput {
    const used = draftVariables(d);
    return {
        label: d.label.trim(),
        category: d.category,
        language: d.language,
        ...(d.header.trim() ? { header: d.header.trim() } : {}),
        body: d.body.trim(),
        ...(d.footer.trim() ? { footer: d.footer.trim() } : {}),
        examples: Object.fromEntries(
            used.map((v) => [v, (d.examples[v] ?? "").trim()]),
        ),
        buttons: d.buttons.map((b) => ({
            type: b.type,
            text: b.text.trim(),
            ...(b.type === "URL" ? { url: b.url.trim() } : {}),
            ...(b.type === "PHONE_NUMBER" ? { phone: b.phone.trim() } : {}),
        })),
    };
}

/** What's wrong with the draft, by field (`examples.<name>`, `buttons.<i>`). */
export function draftProblems(d: TemplateDraft): Record<string, string> {
    const p: Record<string, string> = {};
    if (!metaName(d.label)) p.label = "Give the template a name.";
    const header = d.header.trim();
    if (header.length > LIMITS.header) {
        p.header = `Up to ${LIMITS.header} characters.`;
    } else if (variablesOf(header).length > 1) {
        p.header = "The top line can have one detail at most.";
    }
    const body = d.body.trim();
    if (!body) p.body = "Write the message.";
    else if (body.length > LIMITS.body) {
        p.body = `Up to ${LIMITS.body} characters.`;
    } else if (
        /^\{\{[^{}]*\}\}/.test(body) ||
        /\{\{[^{}]*\}\}[.!?]?$/.test(body)
    ) {
        p.body =
            "Meta refuses a message that starts or ends with a detail. Add words before or after it.";
    }
    const footer = d.footer.trim();
    if (footer.length > LIMITS.footer) {
        p.footer = `Up to ${LIMITS.footer} characters.`;
    } else if (variablesOf(footer).length) {
        p.footer = "The small line can't have details in it.";
    }
    for (const v of draftVariables(d)) {
        if (!NAMED.test(v)) {
            p[header.includes(`{{${v}`) ? "header" : "body"] ??=
                `Name each detail in lowercase with _, like {{first_name}}.`;
        } else if (!(d.examples[v] ?? "").trim()) {
            p[`examples.${v}`] = "Meta needs an example.";
        }
    }
    if (d.buttons.length > LIMITS.buttons) {
        p.buttons = `Up to ${LIMITS.buttons} buttons.`;
    }
    d.buttons.forEach((b, i) => {
        const text = b.text.trim();
        if (!text || text.length > LIMITS.buttonText) {
            p[`buttons.${i}`] = `Words up to ${LIMITS.buttonText} characters.`;
        } else if (
            b.type === "URL" &&
            !/^https:\/\/\S+\.\S+$/.test(b.url.trim())
        ) {
            p[`buttons.${i}`] = "A full address starting https://.";
        } else if (
            b.type === "PHONE_NUMBER" &&
            !/^\+[1-9]\d{6,18}$/.test(b.phone.trim())
        ) {
            p[`buttons.${i}`] = "A number with its country code, starting +.";
        }
    });
    return p;
}

/** Which buttons can still be added under Meta's limits. */
export function addableButtons(buttons: DraftButton[]): ButtonType[] {
    if (buttons.length >= LIMITS.buttons) return [];
    const count = (t: ButtonType) => buttons.filter((b) => b.type === t).length;
    return (["QUICK_REPLY", "URL", "PHONE_NUMBER"] as const).filter(
        (t) =>
            (t !== "URL" || count("URL") < LIMITS.urlButtons) &&
            (t !== "PHONE_NUMBER" ||
                count("PHONE_NUMBER") < LIMITS.phoneButtons),
    );
}

/** Meta's components back into a draft: a copy to fix and send again. */
export function draftFromRow(row: TemplateRow): TemplateDraft {
    const of = (type: string) => row.components.find((c) => c.type === type);
    const examples: Record<string, string> = {};
    for (const c of row.components) {
        for (const list of Object.values(c.example ?? {})) {
            if (!Array.isArray(list)) continue;
            for (const e of list as unknown[]) {
                const { param_name: name, example } = (e ?? {}) as Record<
                    string,
                    unknown
                >;
                if (typeof name === "string" && typeof example === "string") {
                    examples[name] = example;
                }
            }
        }
    }
    const header = of("HEADER");
    return {
        label: humanName(row.name),
        category: row.category === "MARKETING" ? "MARKETING" : "UTILITY",
        language: row.language,
        header:
            header?.format === "TEXT" || !header?.format
                ? (header?.text ?? "")
                : "",
        body: of("BODY")?.text ?? "",
        footer: of("FOOTER")?.text ?? "",
        examples,
        buttons: (of("BUTTONS")?.buttons ?? [])
            .filter((b): b is typeof b & { type: ButtonType } =>
                ["QUICK_REPLY", "URL", "PHONE_NUMBER"].includes(b.type),
            )
            .map((b) => ({
                type: b.type,
                text: b.text,
                url: b.url ?? "",
                phone: b.phone_number ?? "",
            })),
    };
}

export interface PreviewWords {
    header: string | null;
    body: string;
    footer: string | null;
    buttons: { type: string; text: string }[];
}

/** A detail as the customer would see it: its example, else its name in brackets. */
const fill = (text: string, examples: Record<string, string>) =>
    text.replace(VAR, (_, v: string) => (examples[v] ?? "").trim() || `[${v}]`);

export function previewOfDraft(d: TemplateDraft): PreviewWords {
    return {
        header: d.header.trim() ? fill(d.header, d.examples) : null,
        body: fill(d.body, d.examples),
        footer: d.footer.trim() || null,
        buttons: d.buttons.map((b) => ({ type: b.type, text: b.text })),
    };
}

/** A draft from a template's components alone (pickers have no name to label). */
export const draftFromComponents = (components: TemplateComponent[]) =>
    draftFromRow({
        name: "",
        category: "UTILITY",
        language: "",
        components,
    } as unknown as TemplateRow);

export const previewOfComponents = (
    components: TemplateComponent[],
): PreviewWords => previewOfDraft(draftFromComponents(components));

export type Tone = "success" | "warning" | "error" | "info" | "neutral";

/** Meta's decision in words, with its tone. */
export function statusWords(status: string): { label: string; tone: Tone } {
    switch (status) {
        case "APPROVED":
            return { label: "Approved", tone: "success" };
        case "PENDING":
        case "IN_APPEAL":
            return { label: "In review", tone: "info" };
        case "REJECTED":
            return { label: "Rejected", tone: "error" };
        case "PAUSED":
            return { label: "Paused by Meta", tone: "warning" };
        case "DISABLED":
            return { label: "Turned off by Meta", tone: "error" };
        case "FLAGGED":
            return { label: "Flagged by Meta", tone: "warning" };
        case "PENDING_DELETION":
            return { label: "Being deleted", tone: "neutral" };
        default:
            return { label: humanName(status.toLowerCase()), tone: "neutral" };
    }
}

/** "Needs a fix": what the list's filter and the row's hint gather. */
export const needsFix = (status: string): boolean =>
    ["REJECTED", "PAUSED", "DISABLED", "FLAGGED"].includes(status);

export function categoryWords(category: string): string {
    if (category === "MARKETING") return "Offer";
    if (category === "AUTHENTICATION") return "Sign-in";
    return "Utility";
}

/** Meta's reason a template was refused, in words. */
export function rejectedWords(reason: string | null): string | null {
    if (!reason) return null;
    const words: Record<string, string> = {
        INVALID_FORMAT:
            "Meta found the format wrong: check the details and their examples.",
        PROMOTIONAL: "Meta reads it as an offer: send it as an Offer instead.",
        TAG_CONTENT_MISMATCH: "The words don't match the kind chosen.",
        ABUSIVE_CONTENT: "Meta found words it doesn't allow.",
        SCAM: "Meta thought it could mislead people.",
    };
    return (
        words[reason] ?? `Meta's reason: ${humanName(reason.toLowerCase())}.`
    );
}

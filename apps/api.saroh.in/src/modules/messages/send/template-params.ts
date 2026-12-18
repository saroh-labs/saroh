/**
 * A WhatsApp template's details filled in for a send (DEC-306): which
 * variables its header and body name, the send's `components` as Meta
 * takes them, and the words the customer will read, kept on the message.
 * Saroh's templates name their variables (`{{first_name}}`); ones made in
 * Meta's own tools may number them (`{{1}}`), sent in number order.
 */

/** One of Meta's template components, as stored on `WhatsAppTemplate`. */
interface Component {
    type?: unknown;
    format?: unknown;
    text?: unknown;
}

const VAR = /\{\{\s*([^{}]*?)\s*\}\}/g;

/** The header (text only) and body, as Meta keeps them. */
interface Part {
    type: "header" | "body";
    text: string;
}

function filled(components: unknown): Part[] {
    if (!Array.isArray(components)) return [];
    return (components as Component[]).flatMap((c): Part[] => {
        const type = typeof c.type === "string" ? c.type.toUpperCase() : "";
        if (typeof c.text !== "string") return [];
        if (type === "BODY") return [{ type: "body", text: c.text }];
        if (
            type === "HEADER" &&
            (typeof c.format === "string" ? c.format.toUpperCase() : "TEXT") ===
                "TEXT"
        ) {
            return [{ type: "header", text: c.text }];
        }
        return [];
    });
}

const namesIn = (text: string): string[] =>
    Array.from(new Set(Array.from(text.matchAll(VAR), (m) => m[1])));

/** Every variable the template's header and body name, each once. */
export function templateVariables(components: unknown): string[] {
    return Array.from(
        new Set(filled(components).flatMap((p) => namesIn(p.text))),
    );
}

/** The variables left without a value. */
export function missingVariables(
    components: unknown,
    values: Record<string, string>,
): string[] {
    // A detail sent without a value is missing too.
    return templateVariables(components).filter(
        (v) => !(v in values) || !values[v].trim(),
    );
}

/** The send's `components`: one per part that has variables. */
export function sendComponents(
    components: unknown,
    values: Record<string, string>,
): unknown[] {
    return filled(components).flatMap((part) => {
        const names = namesIn(part.text);
        if (names.length === 0) return [];
        const positional = names.every((n) => /^\d+$/.test(n));
        const ordered = positional
            ? [...names].sort((a, b) => Number(a) - Number(b))
            : names;
        return [
            {
                type: part.type,
                parameters: ordered.map((n) => ({
                    type: "text",
                    ...(positional ? {} : { parameter_name: n }),
                    text: (values[n] ?? "").trim(),
                })),
            },
        ];
    });
}

/** What the customer reads: the body with its details in. */
export function renderedBody(
    components: unknown,
    values: Record<string, string>,
): string {
    const body = filled(components).find((p) => p.type === "body");
    return (body?.text ?? "").replace(VAR, (_, v: string) =>
        (values[v] ?? "").trim(),
    );
}

/**
 * A template's `components` for the send. Automatic notices (U7) store
 * Meta's ready-to-send array in `variables`, sent as it is; the inbox
 * stores the details by name, filled into the template's own parts here.
 */
export function templateSend(
    components: unknown,
    variables: unknown,
): unknown[] {
    if (Array.isArray(variables)) return variables;
    const named =
        variables && typeof variables === "object"
            ? (variables as Record<string, string>)
            : {};
    return sendComponents(components, named);
}

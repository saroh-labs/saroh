import type { ReactNode } from "react";

/**
 * A heading's starred words (DEC-317, the gym boards' "Recover *better*",
 * "and train, *then decide*"): the one inline mark a heading may carry.
 *
 * Only words wrapped in single stars, the opening star after a space, a
 * bracket or a quote (or at the start) and before a letter, the closing
 * one after a letter and before a space or punctuation (or at the end).
 * So "5* rated" or "4 * 5" stay as written. Nothing else is read as
 * markup, and the words stay text: React escapes them.
 *
 * The stars never show to a visitor, whatever the look: a gym look sets
 * the words as its board does (`look-dress.ts`), any other draws them
 * plain. The editor's typing field shows the stars as typed.
 */
const STARRED =
    /(^|[\s([{"'“‘])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?=$|[\s.,;:!?)\]}"'”’-])/g;

export type EmphasisPart = string | { em: string };

/** The text in plain runs and starred words, in order. */
export function emphasisParts(text: string): EmphasisPart[] {
    const parts: EmphasisPart[] = [];
    let at = 0;
    STARRED.lastIndex = 0;
    for (let m = STARRED.exec(text); m; m = STARRED.exec(text)) {
        const start = m.index + m[1].length;
        if (start > at) parts.push(text.slice(at, start));
        parts.push({ em: m[2] });
        at = start + m[2].length + 2;
    }
    if (at < text.length) parts.push(text.slice(at));
    return parts;
}

/** The words less the stars of the starred ones, for a plain line. */
export function withoutStars(text: string): string {
    return emphasisParts(text)
        .map((p) => (typeof p === "string" ? p : p.em))
        .join("");
}

/** The blocks that set a title's starred words themselves (`Emphasised`). */
const STARS_ITS_TITLE = ["timetable", "gallery", "person", "plans", "packs"];

/**
 * A section's content for a house block, less the stars in the words the
 * block draws as they are: a title and a customer's quote.
 */
export function plainStars(type: string, content: unknown): unknown {
    if (content === null || typeof content !== "object") return content;
    const c = content as Record<string, unknown>;
    const out = { ...c };
    if (typeof c.title === "string" && !STARS_ITS_TITLE.includes(type)) {
        out.title = withoutStars(c.title);
    }
    if (type === "testimonials" && Array.isArray(c.items)) {
        out.items = c.items.map((item: { quote?: unknown } | null) =>
            typeof item?.quote === "string"
                ? { ...item, quote: withoutStars(item.quote) }
                : item,
        );
    }
    return out;
}

/** The heading's words, its starred ones marked for the look to set. */
export function Emphasised({ text }: { text: string }): ReactNode {
    const parts = emphasisParts(text);
    if (parts.length === 1 && typeof parts[0] === "string") return text;
    return parts.map((p, i) =>
        typeof p === "string" ? (
            p
        ) : (
            <em key={i} data-site-em="" className="not-italic">
                {p.em}
            </em>
        ),
    );
}

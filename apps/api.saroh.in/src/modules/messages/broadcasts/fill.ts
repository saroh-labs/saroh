import type { Slot } from "../automatic/notice-details";
import { slotKey } from "../automatic/notice-details";

/** One blank of a broadcast: the customer's first name, or the same words for everyone. */
export type BlankValue = { field: "first_name" } | { text: string };

/** The variables as stored, cleaned: only known blanks, only these two shapes. */
export function cleanBlanks(
    slots: Slot[],
    raw: Record<string, unknown> | undefined,
): Record<string, BlankValue> {
    const out: Record<string, BlankValue> = {};
    for (const s of slots) {
        const v = raw?.[slotKey(s)] as Record<string, unknown> | undefined;
        if (v?.field === "first_name")
            out[slotKey(s)] = { field: "first_name" };
        else if (typeof v?.text === "string")
            out[slotKey(s)] = {
                text: v.text.replace(/\s+/g, " ").slice(0, 200),
            };
    }
    return out;
}

/** The first blank left empty, or null when every one is filled. */
export function missingBlank(
    slots: Slot[],
    blanks: Partial<Record<string, BlankValue>>,
): string | null {
    for (const s of slots) {
        const v = blanks[slotKey(s)];
        if (!v || ("text" in v && v.text.trim() === "")) return slotKey(s);
    }
    return null;
}

/** Meta's send components for one person. */
export function fillFor(
    slots: Slot[],
    blanks: Partial<Record<string, BlankValue>>,
    firstName: string | null,
): Record<string, unknown>[] {
    const parts: Record<"header" | "body", Record<string, unknown>[]> = {
        header: [],
        body: [],
    };
    for (const s of slots) {
        const v = blanks[slotKey(s)];
        const text =
            v && "field" in v
                ? // An empty name reads as "there" too.
                  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
                  firstName?.trim() || "there"
                : (v?.text.trim() ?? "");
        parts[s.part].push({
            type: "text",
            text,
            ...(/^\d+$/.test(s.name) ? {} : { parameter_name: s.name }),
        });
    }
    return (["header", "body"] as const)
        .filter((p) => parts[p].length > 0)
        .map((p) => ({ type: p, parameters: parts[p] }));
}

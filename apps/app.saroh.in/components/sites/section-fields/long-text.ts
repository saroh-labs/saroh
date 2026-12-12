import type { SectionType } from "@saroh/block-contract";
import {
    getSectionContract,
    latestContractVersion,
} from "@saroh/block-contract";

/**
 * Which block fields the editor draws as a text box that grows (DEC-295)
 * rather than a one-line input. Decided by the field, never per screen:
 *
 * - one-line by name: headings, titles, names, labels, button words,
 *   addresses to type (URL, email, phone), prices;
 * - long by name: descriptions, bodies, quotes, lines, notes, summaries,
 *   intros, answers, messages, a hero's subheading;
 * - otherwise long when the contract allows more than 80 characters.
 */
const ONE_LINE =
    /((?<!sub)heading|title|name|label|url|href|src|link|price|email|phone|anchor|eyebrow|subject|year|role|size|client|value|words)$/i;
const LONG =
    /(description|body|quote|line|note|summary|intro|answer|message|text|bio|caption|subheading)$/i;

/** Over this many characters a field is long whatever its name. */
export const LONG_TEXT_OVER = 80;

/** The rule on a field's own key and its contract's max length. */
export function isLongTextField(name: string, maxLength?: number): boolean {
    if (ONE_LINE.test(name)) return false;
    if (LONG.test(name)) return true;
    return (maxLength ?? 0) > LONG_TEXT_OVER;
}

/** A block field's long-text answer, its max length read from the contract. */
export function isLongText(block: SectionType, path: string): boolean {
    const name = path.split(".").at(-1) ?? path;
    return isLongTextField(name, contractMaxLength(block, path));
}

interface ZodNode {
    _zod: {
        def: Record<string, unknown> & { type: string };
    };
    /** A string schema's `.max()`, `null` when it sets none. */
    maxLength?: number | null;
}

/**
 * The max length the newest contract sets on a dot-path (`items.body`;
 * arrays are stepped through). `undefined` when the path is not a string.
 */
export function contractMaxLength(
    block: SectionType,
    path: string,
): number | undefined {
    const contract = getSectionContract(block, latestContractVersion(block));
    if (!contract) return undefined;
    return maxAt(contract.schema as unknown as ZodNode, path.split("."));
}

function maxAt(node: ZodNode | undefined, keys: string[]): number | undefined {
    if (!node) return undefined;
    const def = node._zod.def;
    switch (def.type) {
        case "optional":
        case "nullable":
        case "default":
        case "prefault":
        case "readonly":
        case "catch":
        case "nonoptional":
            return maxAt(def.innerType as ZodNode, keys);
        case "pipe":
            return maxAt(def.in as ZodNode, keys);
        case "lazy":
            return maxAt((def.getter as () => ZodNode)(), keys);
        case "array":
            return maxAt(def.element as ZodNode, keys);
        case "union":
            for (const option of def.options as ZodNode[]) {
                const max = maxAt(option, keys);
                if (max !== undefined) return max;
            }
            return undefined;
        case "object": {
            const key = keys[0];
            if (!key) return undefined;
            const shape = def.shape as Partial<Record<string, ZodNode>>;
            return maxAt(shape[key], keys.slice(1));
        }
        case "string":
            return keys.length === 0
                ? (node.maxLength ?? undefined)
                : undefined;
        default:
            return undefined;
    }
}

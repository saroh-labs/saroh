import type {
    BlockVariant,
    SectionType,
    SiteLookId,
} from "@saroh/block-contract";
import {
    BLOCK_META,
    defaultVariant,
    isKnownVariant,
    LOOKS,
    orderedVariants,
    variantRequirements,
} from "@saroh/block-contract";

/**
 * The layout picker's rules (U8, KTD-3): which layouts lead, which a
 * browse card draws, and what a layout still needs. Pure, so the picker
 * only draws.
 */

/** A block's layouts: the recommended ones first, the rest under "More layouts". */
export function layoutGroups(type: SectionType): {
    recommended: BlockVariant[];
    more: BlockVariant[];
} {
    const all = orderedVariants(type);
    return {
        recommended: all.filter((v) => v.recommended === true),
        more: all.filter((v) => v.recommended !== true),
    };
}

/**
 * The layout a block's browse card draws: the look's own default for it
 * where the look has one, else the block's default. Never `variants[0]`
 * on a site whose look draws the block another way.
 */
export function browseVariant(type: SectionType, look?: SiteLookId): string {
    const own = look ? LOOKS[look].defaultVariants[type] : undefined;
    return own && isKnownVariant(type, own) ? own : defaultVariant(type);
}

const present = (value: unknown): boolean => {
    if (value === undefined || value === null) return false;
    if (typeof value === "string") return value.trim() !== "";
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === "object" && "src" in value) {
        return present((value as { src?: unknown }).src);
    }
    return value !== false;
};

/**
 * The first thing `variantId` needs that `content` lacks, or `undefined`.
 * A need the contract lets another field meet (a hero's photo or its
 * photo brief) counts as met by either.
 */
export function unmetNeed(
    type: SectionType,
    variantId: string,
    content: unknown,
): string | undefined {
    const variants: readonly BlockVariant[] = BLOCK_META[type].variants;
    const variant = variants.find((v) => v.id === variantId);
    const fields =
        content !== null && typeof content === "object"
            ? (content as Record<string, unknown>)
            : {};
    const alternatives = variantRequirements(type, variantId);
    return (variant?.needs ?? []).find(
        (need) =>
            !present(fields[need]) &&
            !alternatives.some(
                (r) =>
                    r.field === need &&
                    r.orField !== undefined &&
                    present(fields[r.orField]),
            ),
    );
}

/** What a need is called on a layout's card: "Needs a photo". */
const NEED_WORDS: Record<string, string> = {
    image: "Needs a photo",
};

export function needWords(need: string): string {
    return NEED_WORDS[need] ?? "Needs more filled in";
}

/** The labels of the field a need is met in, as the Content tab draws them. */
const NEED_FIELD_LABELS: Partial<Record<string, string[]>> = {
    image: ["Image", "Photo"],
};

/**
 * Bring the field a need is met in to the merchant: scrolled to and
 * focused, once the Content tab has drawn it. Tries for a short while, as
 * the tab draws on the next render. A need with no known field does
 * nothing more than open the tab.
 */
export function focusNeededField(need: string, tries = 20): void {
    const labels = NEED_FIELD_LABELS[need];
    if (!labels || typeof document === "undefined") return;
    const field = Array.from(
        document.querySelectorAll<HTMLElement>('[data-slot="field"]'),
    ).find((f) => {
        const label = f.firstElementChild?.textContent.trim() ?? "";
        return labels.some((l) => label === l || label.startsWith(`${l} (`));
    });
    const control = field?.querySelector<HTMLElement>(
        "button:not([disabled]), input:not([disabled]), textarea:not([disabled])",
    );
    if (!field || !control) {
        if (tries > 0) {
            window.setTimeout(() => focusNeededField(need, tries - 1), 50);
        }
        return;
    }
    field.scrollIntoView({ block: "center" });
    control.focus();
}

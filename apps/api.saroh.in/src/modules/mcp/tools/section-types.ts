import type { SectionType } from "@saroh/block-contract";
import {
    BLOCK_META,
    blockFamilies,
    blockHeading,
    orderedVariants,
    SECTION_TYPES,
} from "@saroh/block-contract";

/**
 * A block's layouts as an agent may pick them: every variant the registry
 * has (`blockVariantIds`), recommended first (KTD-3), as the editor offers
 * them.
 */
export function layoutChoices(type: SectionType) {
    const ordered = orderedVariants(type);
    return {
        variants: ordered.map((v) => v.id),
        recommended: ordered.filter((v) => v.recommended).map((v) => v.id),
    };
}

/** "split (recommended), centered, …": the layouts as an agent reads them. */
export function layoutsText(type: SectionType): string {
    const { variants, recommended } = layoutChoices(type);
    return variants
        .map((id) => (recommended.includes(id) ? `${id} (recommended)` : id))
        .join(", ");
}

/**
 * `list_section_types`' catalogue (U3, KD5): one entry per family with its
 * layouts, beside the flat `types` list it always returned. A layout is
 * still added by its own type ("hours", "contact", "packs"); a family is a
 * view, never a type. Subscribe (`COMING_BLOCKS`) is not offered: it is
 * not a section type.
 */
export function sectionTypeListing() {
    const types = SECTION_TYPES.map((t) => ({
        type: t,
        label: blockHeading(t),
        description: BLOCK_META[t].description,
        ...layoutChoices(t),
    }));
    const byType = new Map(types.map((t) => [t.type, t]));
    const of = (t: SectionType) => {
        const entry = byType.get(t);
        if (!entry) throw new Error(`No section type ${t}`);
        return entry;
    };
    const families = blockFamilies(SECTION_TYPES).map((f) => ({
        family: f.name,
        description: BLOCK_META[f.head].description,
        layouts: f.layouts.map((l) => ({
            type: l.type,
            label: l.label,
            variants: of(l.type).variants,
        })),
    }));
    const text = [
        `${families.length} blocks (${types.length} section types). Add a layout by its type. Call again with type for one type's fields and an example.`,
        ...families.map((f) =>
            f.layouts.length === 1
                ? `- ${f.layouts[0].type} (${f.family}): ${f.description} Variants: ${layoutsText(f.layouts[0].type)}.`
                : `- ${f.family}: ${f.description} Layouts: ${f.layouts
                      .map(
                          (l) =>
                              `${l.type} (${l.label}; variants ${layoutsText(l.type)})`,
                      )
                      .join(", ")}.`,
        ),
    ].join("\n");
    return { types, families, text };
}

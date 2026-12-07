import type { BlockFamily, SectionType } from "@saroh/block-contract";
import {
    getSectionContract,
    latestContractVersion,
} from "@saroh/block-contract";

import { emptySection } from "@/components/sites/blocks/empty-section";
import type { Section } from "@/lib/sites/service";

/**
 * A placed section changing to another layout of its family (KTD-5): Visit
 * us, Hours and Talk to us; Plans and Class packs. Pure, so the confirm can
 * list what drops before anything does.
 */

/** The family `type` belongs to among `families`, when it has more than one layout. */
export function familyOf(
    type: SectionType,
    families: readonly BlockFamily[],
): BlockFamily | undefined {
    const family = families.find((f) => f.layouts.some((l) => l.type === type));
    return family && family.layouts.length > 1 ? family : undefined;
}

/** The section's frame rides beside every block's fields and always moves. */
const ALWAYS_KEPT = new Set(["anchor", "navLabel", "band", "eyebrow", "frame"]);

/** One field called two names across the family: Talk to us has a heading. */
const SAME_FIELD: Record<string, string> = {
    heading: "title",
    title: "heading",
};

/** What a dropped field is called in the confirm. */
const FIELD_WORDS: Record<string, string> = {
    extraLine: "your extra line",
    showMap: "the directions link",
    showHours: "the opening hours",
    showClosed: "closed days",
    groupDays: "days grouped together",
    showAddress: "the address",
    storeId: "the chosen place",
    intro: "the intro",
    address: "the address",
    hours: "the hours you typed",
    phone: "the phone number",
    email: "the email",
    whatsapp: "the WhatsApp number",
    mapUrl: "the map link",
    highlight: "the highlighted plan",
    layout: "Show as",
    showPrices: "prices",
    show: "what it shows",
    includes: "the comparison rows",
    buttonLabel: "the button words",
    showDescriptions: "descriptions",
};

function fieldsOf(type: SectionType): Set<string> {
    const schema = getSectionContract(type, latestContractVersion(type))
        ?.schema as { shape?: Record<string, unknown> } | undefined;
    return new Set(Object.keys(schema?.shape ?? {}));
}

const filled = (value: unknown) =>
    value !== undefined && value !== null && value !== "";

/**
 * `section` as a `target`, keeping its key (and so its notes) and every
 * field the two share; the target's own starting content fills the rest.
 * `dropped` names, in the merchant's words, what had a value and won't
 * move. The layout (`variant`) is the old block's and never moves.
 */
export function switchSectionType(
    section: Section,
    target: SectionType,
): { section: Section; dropped: string[] } {
    const fields = fieldsOf(target);
    const start = emptySection(target);
    const moved: Record<string, unknown> = {};
    const dropped: string[] = [];
    for (const [key, value] of Object.entries(
        section.content as Record<string, unknown>,
    )) {
        if (key === "variant" || !filled(value)) continue;
        if (ALWAYS_KEPT.has(key) || fields.has(key)) moved[key] = value;
        else if (SAME_FIELD[key] && fields.has(SAME_FIELD[key])) {
            moved[SAME_FIELD[key]] = value;
        } else dropped.push(FIELD_WORDS[key] ?? key);
    }
    return {
        section: {
            ...section,
            type: target,
            contractVersion: start.contractVersion,
            content: { ...start.content, ...moved },
        } as Section,
        dropped,
    };
}

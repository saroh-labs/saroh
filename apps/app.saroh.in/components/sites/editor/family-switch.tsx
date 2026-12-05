"use client";

import type { BlockFamily, SectionType } from "@saroh/block-contract";
import { ChipGroup } from "@saroh/ui/choice-group";
import { ConfirmDialog } from "@saroh/ui/confirm-dialog";
import { useId, useState } from "react";

import type { Section } from "@/lib/sites/service";

import { familyOf, switchSectionType } from "./family-fields";

/**
 * Show a placed section as another layout of its family (KTD-5): Visit us
 * as Hours or Talk to us, Plans as Class packs. What the two share moves
 * across; what won't is named in a confirm before anything changes. With
 * nothing to drop it switches at once, and Undo takes it back either way.
 * Nothing for a block that is no family's.
 */
export function FamilySwitch({
    section,
    families,
    onSwitch,
    disabled = false,
}: {
    section: Section;
    /** The families this site can add (the shop and packs as they are on). */
    families: readonly BlockFamily[];
    onSwitch: (type: SectionType) => void;
    disabled?: boolean;
}) {
    const headingId = useId();
    const [asking, setAsking] = useState<{
        type: SectionType;
        label: string;
        dropped: string[];
    } | null>(null);
    const family = familyOf(section.type, families);
    if (!family) return null;

    const choose = (type: SectionType) => {
        if (type === section.type) return;
        const { dropped } = switchSectionType(section, type);
        const label =
            family.layouts.find((l) => l.type === type)?.label ?? type;
        if (dropped.length === 0) onSwitch(type);
        else setAsking({ type, label, dropped });
    };

    return (
        <div className="grid gap-2" data-family-switch={family.head}>
            <p id={headingId} className="text-sm font-semibold">
                Show {family.name} as
            </p>
            <ChipGroup<SectionType>
                labelledBy={headingId}
                value={section.type}
                choices={family.layouts.map((l) => ({
                    value: l.type,
                    label: l.label,
                }))}
                onChange={choose}
                disabled={disabled}
            />
            <ConfirmDialog
                open={asking !== null}
                onOpenChange={(open) => {
                    if (!open) setAsking(null);
                }}
                tone="neutral"
                title={`Show it as ${asking?.label ?? ""}?`}
                description={
                    asking ? (
                        <>
                            {asking.label} has no place for{" "}
                            {listWords(asking.dropped)}, so{" "}
                            {asking.dropped.length === 1 ? "it" : "they"} will
                            be dropped. Everything else moves across, and Undo
                            puts it back.
                        </>
                    ) : null
                }
                confirmLabel={`Show as ${asking?.label ?? ""}`}
                keepLabel="Keep it as it is"
                onConfirm={() => {
                    if (asking) onSwitch(asking.type);
                }}
            />
        </div>
    );
}

/** "a, b and c". */
function listWords(words: string[]): string {
    return words.length < 2
        ? (words[0] ?? "")
        : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

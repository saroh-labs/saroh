"use client";

import type { FeatureIcon } from "@saroh/block-contract";
import { FEATURE_ICONS } from "@saroh/block-contract";
import { FeatureIconMark } from "@saroh/site-blocks";
import { cn } from "@saroh/ui/lib/utils";
import { useId } from "react";

import { FIELD_LABEL } from "./constants";

/** The icons as the owner reads them: each button's name. */
const ICON_WORDS: Record<FeatureIcon, string> = {
    leaf: "Leaf",
    box: "Box",
    truck: "Delivery",
    cup: "Cup",
    gift: "Gift",
    calendar: "Calendar",
    clock: "Clock",
    pin: "Place",
    phone: "Phone",
    chat: "Chat",
    mail: "Mail",
    check: "Tick",
    bag: "Bag",
    user: "Person",
};

const CELL =
    "grid size-9 cursor-pointer place-items-center rounded-lg border text-foreground transition-[background-color,border-color] duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 coarse:size-11";

/**
 * A Highlights point's icon (U2): None, then the house line icons as a
 * small grid, the chosen one outlined. Buttons with `aria-pressed` in a
 * labelled group, as `ChoiceField`'s answers are; each is named.
 */
export function IconPicker({
    value,
    onChange,
}: {
    value: FeatureIcon | undefined;
    onChange: (next: FeatureIcon | undefined) => void;
}) {
    const id = useId();
    const cell = (on: boolean) =>
        cn(
            CELL,
            on
                ? "border-foreground bg-secondary"
                : "border-border bg-card hover:bg-secondary",
        );
    return (
        <div role="group" aria-labelledby={id} className="grid gap-1.5">
            <span id={id} className={FIELD_LABEL}>
                Icon
            </span>
            <div className="flex flex-wrap gap-1.5">
                <button
                    type="button"
                    aria-pressed={value === undefined}
                    onClick={() => onChange(undefined)}
                    className={cn(cell(value === undefined), "w-auto px-2.5")}
                >
                    <span className="text-[0.78125rem] font-medium">None</span>
                </button>
                {FEATURE_ICONS.map((name) => (
                    <button
                        key={name}
                        type="button"
                        aria-pressed={value === name}
                        aria-label={ICON_WORDS[name]}
                        onClick={() => onChange(name)}
                        className={cell(value === name)}
                    >
                        <FeatureIconMark name={name} size={18} />
                    </button>
                ))}
            </div>
        </div>
    );
}

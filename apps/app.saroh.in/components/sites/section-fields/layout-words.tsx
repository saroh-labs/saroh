"use client";

import { Field } from "@saroh/ui/field";

import { BlockText } from "./block-text";

/**
 * One of a layout's own words (owner, 5 Dec: every word a site shows is the
 * merchant's to change). The default shows as the placeholder; empty stores
 * nothing, so the site keeps the default.
 */
export function LayoutWordField({
    field,
    label,
    value,
    fallback,
    onChange,
    maxLength = 40,
}: {
    /** The content key it writes, which says whether it is long text. */
    field: string;
    label: string;
    value: string | undefined;
    /** The words the site shows when this is empty. */
    fallback: string;
    onChange: (next: string | undefined) => void;
    maxLength?: number;
}) {
    return (
        <Field optional label={label}>
            <BlockText
                field={field}
                value={value ?? ""}
                onChange={(e) => onChange(e.target.value || undefined)}
                maxLength={maxLength}
                placeholder={fallback}
            />
        </Field>
    );
}

/** The Call, WhatsApp and Message buttons' words. */
export interface AskWords {
    callLabel?: string;
    whatsappLabel?: string;
    messageLabel?: string;
}

/**
 * The ways to ask's buttons, each its own word. `only` limits it to the
 * buttons the layout draws; `whatsappFallback` is the layout's own default.
 */
export function AskWordFields({
    value,
    onChange,
    only = ["callLabel", "whatsappLabel", "messageLabel"],
    whatsappFallback = "WhatsApp",
}: {
    value: AskWords;
    onChange: (next: AskWords) => void;
    only?: readonly (keyof AskWords)[];
    whatsappFallback?: string;
}) {
    const rows = [
        ["callLabel", "Call button", "Call"],
        ["whatsappLabel", "WhatsApp button", whatsappFallback],
        ["messageLabel", "Message button", "Message"],
    ] as const;
    return (
        <>
            {rows
                .filter(([key]) => only.includes(key))
                .map(([key, label, fallback]) => (
                    <LayoutWordField
                        key={key}
                        label={label}
                        field={key}
                        value={value[key]}
                        fallback={fallback}
                        onChange={(next) => onChange({ [key]: next })}
                    />
                ))}
        </>
    );
}

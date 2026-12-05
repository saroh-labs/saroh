"use client";

import { Field } from "@saroh/ui/field";
import { Input } from "@saroh/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@saroh/ui/select";
import { Textarea } from "@saroh/ui/textarea";

import {
    CtaActionFields,
    actionOf,
} from "@/components/sites/section-fields/cta-action-fields";
import { PhoneTextField } from "@/components/sites/section-fields/phone-text-field";
import type { SectionFieldsProps } from "@/components/sites/section-fields/props";
import type { CtaContent, CtaStyle } from "@/lib/sites/service";

import { TextPhotoFields } from "./text-photo";

/**
 * The `cta` section's editor fields.
 *
 * Split out of `site-editor.tsx` (#260), which had grown to 2759 lines against
 * a repo standard of 400 — and which every new block type had to edit. Adding a
 * block is now adding a file.
 *
 * Moved verbatim: this is the same markup, in the same order, with the same
 * handlers. The refactor changes where the code lives and nothing about what it
 * does.
 */
export function CtaFields({
    section,
    pages,
    onChange,
}: SectionFieldsProps<"cta">) {
    const c = section.content;
    const patch = (next: Partial<CtaContent>) =>
        onChange({ ...section, content: { ...c, ...next } });
    return (
        <div className="grid gap-3">
            {/* The band's words over the button (5 Dec): empty, words that
                say where the button goes. */}
            <Field
                optional
                label="Heading"
                hint="Leave empty for words that say what the button does."
            >
                <Input
                    value={c.heading ?? ""}
                    onChange={(e) =>
                        patch({ heading: e.target.value || undefined })
                    }
                    maxLength={160}
                    placeholder="Book a time with us"
                />
            </Field>
            <Field optional label="Line under the heading">
                <Textarea
                    value={c.text ?? ""}
                    onChange={(e) =>
                        patch({ text: e.target.value || undefined })
                    }
                    maxLength={300}
                    rows={2}
                />
            </Field>
            <Field label="Label">
                <Input
                    value={c.label}
                    onChange={(e) => patch({ label: e.target.value })}
                    placeholder="Start now"
                />
            </Field>
            <PhoneTextField
                label="Label"
                value={c.phoneLabel}
                fallback={c.label}
                maxLength={40}
                onChange={(phoneLabel) => patch({ phoneLabel })}
            />
            <CtaActionFields
                action={actionOf(c)}
                pages={pages}
                onChange={(action) =>
                    onChange({
                        ...section,
                        contractVersion: 2,
                        content: { ...c, href: undefined, action },
                    })
                }
            />
            <Field label="Style">
                <Select
                    value={c.style ?? "primary"}
                    onValueChange={(v) => patch({ style: v as CtaStyle })}
                >
                    <SelectTrigger>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="primary">Primary</SelectItem>
                        <SelectItem value="secondary">Secondary</SelectItem>
                        <SelectItem value="link">Link</SelectItem>
                    </SelectContent>
                </Select>
            </Field>
            {/* The Photo layout's picture (U2); no other layout reads it. */}
            {c.variant === "photo" ? (
                <TextPhotoFields
                    sides={false}
                    note="Behind the button, full width."
                    value={{ image: c.image }}
                    brief={c.imageBrief}
                    onChange={({ image }) => patch({ image })}
                />
            ) : null}
        </div>
    );
}

"use client";

import { RadioCards } from "@saroh/ui/choice-group";
import { Field } from "@saroh/ui/field";
import { FormSheet } from "@saroh/ui/form-sheet";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@saroh/ui/select";
import { showError, showSuccess } from "@saroh/ui/toast";
import type { FormEvent } from "react";
import { useState } from "react";

import { TemplatePhone } from "@/components/messages/templates/template-phone";
import { runAction } from "@/lib/api/run-action";
import type {
    AutomaticRow,
    ChoosableTemplate,
} from "@/lib/messages-automatic/queries";
import { useAutomaticSaved } from "@/lib/messages-automatic/use-automatic";
import { saveAutomatic } from "@/lib/messages/automatic-actions";
import { useOrgId } from "@/lib/query/org";
import {
    draftFromRow,
    humanName,
    languageLabel,
    previewOfComponents,
    previewOfDraft,
} from "@/lib/whatsapp-templates/form";
import type { TemplateRow } from "@/lib/whatsapp-templates/queries";

/** "body.1" → "1": the blank as the template writes it. */
const blankName = (slot: string) => slot.slice(slot.indexOf(".") + 1);

/** Blanks named like a detail fill themselves, as the API does. */
function startMap(row: AutomaticRow, t: ChoosableTemplate | undefined) {
    if (!t) return {};
    const saved =
        row.whatsapp?.template.id === t.id ? row.whatsapp.variableMap : {};
    const map: Record<string, string> = {};
    for (const s of t.slots) {
        const named = row.details.find((d) => d.key === blankName(s));
        const v = saved[s] ?? named?.key;
        if (v) map[s] = v;
    }
    return map;
}

/**
 * Choose a row's WhatsApp template (WA5): one of the approved utility
 * templates, what fills each of its blanks from the notice, and how the
 * customer will see it. Saving turns the row's WhatsApp on.
 */
export function TemplateSheet({
    row,
    templates,
    onClose,
}: {
    row: AutomaticRow;
    templates: ChoosableTemplate[];
    onClose: () => void;
}) {
    const orgId = useOrgId();
    const saved = useAutomaticSaved();
    const [chosen, setChosen] = useState<string | null>(
        templates.some((t) => t.id === row.whatsapp?.template.id)
            ? (row.whatsapp?.template.id ?? null)
            : null,
    );
    const template = templates.find((t) => t.id === chosen);
    const [map, setMap] = useState<Record<string, string>>(() =>
        startMap(row, template),
    );
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    const examples: Record<string, string> = {};
    for (const s of template?.slots ?? []) {
        const d = row.details.find((x) => x.key === map[s]);
        if (d) examples[blankName(s)] ??= d.example;
    }
    const words = template
        ? previewOfDraft({
              ...draftFromRow({
                  components: template.components,
              } as TemplateRow),
              examples,
          })
        : null;

    async function save(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!template) return setErrors({ chosen: "Choose a template." });
        const empty = template.slots.find((s) => !map[s]);
        if (empty) {
            return setErrors({ [empty]: "Choose what fills this blank." });
        }
        const res = await runAction(
            () =>
                saveAutomatic(
                    row.key,
                    {
                        enabled: true,
                        templateId: template.id,
                        variableMap: map,
                    },
                    orgId,
                ),
            { setBusy: setSaving },
        );
        if (!res) return;
        if (!res.ok) return showError(res.error);
        await saved();
        showSuccess(
            row.whatsapp?.enabled
                ? `${row.label} now uses ${humanName(template.name)}.`
                : `${row.label} will also go on WhatsApp.`,
        );
        onClose();
    }

    return (
        <FormSheet
            open
            wide
            title={row.label}
            description="Choose the WhatsApp template it goes as. Your customer's details fill its blanks."
            pending={saving}
            dirty={chosen !== null}
            saveLabel={row.whatsapp?.enabled ? "Save" : "Turn on WhatsApp"}
            onClose={onClose}
            onSubmit={save}
        >
            <Field label="Template" group error={errors.chosen}>
                <RadioCards<string>
                    label="Template"
                    value={chosen}
                    onChange={(id) => {
                        setChosen(id);
                        setMap(
                            startMap(
                                row,
                                templates.find((t) => t.id === id),
                            ),
                        );
                        setErrors({});
                    }}
                    options={templates.map((t) => ({
                        value: t.id,
                        label: `${humanName(t.name)} · ${languageLabel(t.language)}`,
                        note: previewOfComponents(t.components).body,
                    }))}
                />
            </Field>
            {template?.slots.map((s) => (
                <Field
                    key={s}
                    holdsData
                    htmlFor={`blank-${s}`}
                    label={`{{${blankName(s)}}}${s.startsWith("header.") ? " in the heading" : ""}`}
                    error={errors[s]}
                >
                    <Select
                        value={map[s] ?? ""}
                        onValueChange={(v) => {
                            setMap((m) => ({ ...m, [s]: v }));
                            setErrors({});
                        }}
                    >
                        <SelectTrigger
                            id={`blank-${s}`}
                            aria-invalid={errors[s] ? true : undefined}
                        >
                            <SelectValue placeholder="Choose a detail" />
                        </SelectTrigger>
                        <SelectContent>
                            {row.details.map((d) => (
                                <SelectItem key={d.key} value={d.key}>
                                    {d.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </Field>
            ))}
            {words ? (
                <TemplatePhone
                    words={words}
                    caption="How a customer sees it, with sample details."
                />
            ) : null}
        </FormSheet>
    );
}

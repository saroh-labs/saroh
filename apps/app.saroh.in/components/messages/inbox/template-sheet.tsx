"use client";

import { RadioCards } from "@saroh/ui/choice-group";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { Field } from "@saroh/ui/field";
import { FormSheet } from "@saroh/ui/form-sheet";
import { Input } from "@saroh/ui/input";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Skeleton } from "@saroh/ui/skeleton";
import { showError } from "@saroh/ui/toast";
import type { FormEvent } from "react";
import { useState } from "react";

import { TemplatePhone } from "@/components/messages/templates/template-phone";
import { runAction } from "@/lib/api/run-action";
import type { Conversation } from "@/lib/messages/inbox";
import { sendInboxTemplate } from "@/lib/messages/inbox-actions";
import { useOrgId } from "@/lib/query/org";
import {
    categoryWords,
    draftFromRow,
    draftVariables,
    humanName,
    previewOfDraft,
} from "@/lib/whatsapp-templates/form";
import { useTemplateList } from "@/lib/whatsapp-templates/use-templates";

/** A first-name detail is filled from the chat's name; the rest are typed. */
const FIRST_NAME = /^(first_?name|name|1)$/i;

/**
 * Send a template (WA2): Meta's approved templates, the details each
 * names, and the message as the customer will read it. Outside the 24
 * hours this is the only way to write; the API checks the customer's yes.
 */
export function TemplateSheet({
    open,
    conversation,
    firstName,
    onClose,
    onSent,
}: {
    open: boolean;
    conversation: Conversation;
    firstName: string;
    onClose: () => void;
    onSent: () => Promise<void>;
}) {
    const orgId = useOrgId();
    const list = useTemplateList();
    const [chosen, setChosen] = useState<string | null>(null);
    const [values, setValues] = useState<Record<string, string>>({});
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const approved = (list.data?.templates ?? []).filter(
        (t) => t.status === "APPROVED",
    );
    const row = approved.find((t) => t.id === chosen) ?? null;
    const draft = row ? draftFromRow(row) : null;
    const variables = draft ? draftVariables(draft) : [];
    const valueOf = (v: string) =>
        values[v] ?? (FIRST_NAME.test(v) ? firstName : "");
    const preview = draft
        ? previewOfDraft({
              ...draft,
              examples: Object.fromEntries(
                  variables.map((v) => [v, valueOf(v)]),
              ),
          })
        : null;

    function close() {
        setChosen(null);
        setValues({});
        setError(null);
        onClose();
    }

    async function send(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!row) return setError("Pick a template.");
        const filled = Object.fromEntries(
            variables.map((v) => [v, valueOf(v).trim()]),
        );
        const missing = variables.filter((v) => !filled[v]);
        if (missing.length > 0) {
            return setError(
                `Fill in ${missing.map((v) => `{{${v}}}`).join(", ")}.`,
            );
        }
        const res = await runAction(
            () =>
                sendInboxTemplate(
                    conversation.id,
                    { templateId: row.id, variables: filled },
                    orgId,
                ),
            { setBusy: setSaving },
        );
        if (!res) return;
        if (!res.ok) return showError(res.error);
        close();
        await onSent();
    }

    return (
        <FormSheet
            open={open}
            title="Send a template"
            description="Messages Meta approved. Details fill in from the chat, so check them before sending."
            pending={saving}
            dirty={chosen !== null}
            saveLabel="Send template"
            onClose={close}
            onSubmit={send}
        >
            {list.isError && !list.data ? (
                <FailedState
                    size="panel"
                    title={couldntLoad("your templates")}
                    onRetry={() => void list.refetch()}
                    retrying={list.isFetching}
                />
            ) : !list.data ? (
                <Skeleton className="h-40 w-full" />
            ) : approved.length === 0 ? (
                <EmptyState
                    data-ph-unmask=""
                    size="panel"
                    title="No approved templates yet"
                    description="Make one in Messages › Templates. It can be sent once Meta approves it."
                />
            ) : (
                <Field label="Template" group error={error ?? undefined}>
                    <RadioCards<string>
                        label="Template"
                        value={chosen}
                        onChange={(v) => {
                            setChosen(v);
                            setValues({});
                            setError(null);
                        }}
                        options={approved.map((t) => ({
                            value: t.id,
                            label: humanName(t.name),
                            note: categoryWords(t.category),
                        }))}
                    />
                </Field>
            )}
            {variables.map((v) => (
                <Field key={v} label={`{{${v}}}`} htmlFor={`tpl-${v}`}>
                    <Input
                        id={`tpl-${v}`}
                        data-ph-mask=""
                        autoComplete="off"
                        maxLength={1024}
                        value={valueOf(v)}
                        onChange={(e) =>
                            setValues((all) => ({
                                ...all,
                                [v]: e.target.value,
                            }))
                        }
                    />
                </Field>
            ))}
            {preview ? (
                <section aria-label="Preview" data-ph-mask="">
                    <TemplatePhone words={preview} />
                </section>
            ) : null}
        </FormSheet>
    );
}

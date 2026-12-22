"use client";

import { RadioCards } from "@saroh/ui/choice-group";
import { FailedState } from "@saroh/ui/data-state";
import { Field } from "@saroh/ui/field";
import { FormSheet } from "@saroh/ui/form-sheet";
import { Input } from "@saroh/ui/input";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Skeleton } from "@saroh/ui/skeleton";
import { showError, showSuccess } from "@saroh/ui/toast";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";

import { BusinessPhoneInput } from "@/components/shared/fields/business-phone-input";
import { runAction } from "@/lib/api/run-action";
import { adoptLibraryTemplate } from "@/lib/messages/template-actions";
import { useOrgId } from "@/lib/query/org";
import { humanName } from "@/lib/whatsapp-templates/form";
import {
    useTemplateLibrary,
    useTemplatesChanged,
} from "@/lib/whatsapp-templates/use-templates";

/**
 * Meta's ready-made utility templates (WA3): for bookings, orders and
 * invoices, approved in minutes. Pick one; a button that opens a website
 * or calls asks for its address here.
 */
export function LibrarySheet({
    open,
    onClose,
}: {
    open: boolean;
    onClose: () => void;
}) {
    const library = useTemplateLibrary(open);
    const orgId = useOrgId();
    const changed = useTemplatesChanged();
    const router = useRouter();
    const [chosen, setChosen] = useState<string | null>(null);
    const [url, setUrl] = useState("");
    const [phone, setPhone] = useState("");
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    const pick = library.data?.find(
        (t) => `${t.name}:${t.language}` === chosen,
    );
    const needsUrl = pick?.buttons.some((b) => b.type === "URL") ?? false;
    const needsPhone =
        pick?.buttons.some((b) => b.type === "PHONE_NUMBER") ?? false;

    async function save(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!pick) {
            setErrors({ chosen: "Choose a template." });
            return;
        }
        const res = await runAction(
            () =>
                adoptLibraryTemplate(
                    pick.name,
                    {
                        language: pick.language,
                        ...(needsUrl ? { url: url.trim() } : {}),
                        ...(needsPhone ? { phone: phone.trim() } : {}),
                    },
                    orgId,
                ),
            { setBusy: setSaving },
        );
        if (!res) return;
        if (!res.ok) {
            if (res.field === "url" || res.field === "phone") {
                setErrors({ [res.field]: res.error });
            } else showError(res.error);
            return;
        }
        await changed();
        showSuccess("Sent to Meta. We'll show its answer here.");
        onClose();
        router.push(`/messages/templates/${res.data.id}`);
    }

    return (
        <FormSheet
            open={open}
            wide
            title="Ready-made by Meta"
            description="Approved in minutes. Your details fill the blanks when it's sent."
            pending={saving}
            dirty={chosen !== null}
            saveLabel="Send to Meta"
            onClose={onClose}
            onSubmit={save}
        >
            {library.data ? (
                library.data.length === 0 ? (
                    <p
                        data-ph-unmask=""
                        className="text-sm text-muted-foreground"
                    >
                        Meta has no ready-made templates to offer right now.
                    </p>
                ) : (
                    <Field label="Template" group error={errors.chosen}>
                        <RadioCards<string>
                            label="Template"
                            value={chosen}
                            onChange={(v) => {
                                setChosen(v);
                                setErrors({});
                            }}
                            options={library.data.map((t) => ({
                                value: `${t.name}:${t.language}`,
                                label: humanName(t.name.replace(/_\d+$/, "")),
                                note: t.body,
                            }))}
                        />
                    </Field>
                )
            ) : library.isError ? (
                <FailedState
                    size="inline"
                    title={couldntLoad("Meta's templates")}
                    onRetry={() => void library.refetch()}
                    retrying={library.isFetching}
                />
            ) : (
                <div
                    className="flex flex-col gap-2"
                    aria-label="Loading Meta's templates"
                >
                    <Skeleton className="h-14" />
                    <Skeleton className="h-14" />
                    <Skeleton className="h-14" />
                </div>
            )}
            {needsUrl ? (
                <Field
                    label="Your website"
                    hint="Where its button takes people, starting https://."
                    error={errors.url}
                >
                    <Input
                        type="url"
                        inputMode="url"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://example.com/orders"
                    />
                </Field>
            ) : null}
            {needsPhone ? (
                <Field
                    htmlFor="library-phone"
                    label="Number to call"
                    error={errors.phone}
                >
                    <BusinessPhoneInput
                        id="library-phone"
                        value={phone}
                        aria-invalid={errors.phone ? true : undefined}
                        aria-describedby="library-phone-note"
                        onValueChange={setPhone}
                    />
                </Field>
            ) : null}
        </FormSheet>
    );
}

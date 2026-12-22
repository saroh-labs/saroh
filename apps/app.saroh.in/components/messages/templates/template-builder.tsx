"use client";

import { Button } from "@saroh/ui/button";
import { RadioCards } from "@saroh/ui/choice-group";
import { Field, focusFirstError } from "@saroh/ui/field";
import { IconButton } from "@saroh/ui/icon-button";
import { Input } from "@saroh/ui/input";
import { OptionSelect } from "@saroh/ui/option-select";
import { Textarea } from "@saroh/ui/textarea";
import { showError, showSuccess } from "@saroh/ui/toast";
import { useLeaveGuard } from "@saroh/ui/use-leave-guard";
import { CornerUpLeft, ExternalLink, Phone, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { BusinessPhoneInput } from "@/components/shared/fields/business-phone-input";
import { runAction } from "@/lib/api/run-action";
import { createTemplate } from "@/lib/messages/template-actions";
import { useOrgId } from "@/lib/query/org";
import type { ButtonType, TemplateDraft } from "@/lib/whatsapp-templates/form";
import {
    LANGUAGES,
    LIMITS,
    addableButtons,
    draftProblems,
    draftVariables,
    metaName,
    previewOfDraft,
    toInput,
} from "@/lib/whatsapp-templates/form";
import { useTemplatesChanged } from "@/lib/whatsapp-templates/use-templates";

import { TemplatePhone } from "./template-phone";

const BUTTON_KIND: Record<ButtonType, { add: string; icon: React.ReactNode }> =
    {
        QUICK_REPLY: { add: "Quick reply", icon: <CornerUpLeft aria-hidden /> },
        URL: { add: "Website", icon: <ExternalLink aria-hidden /> },
        PHONE_NUMBER: { add: "Call", icon: <Phone aria-hidden /> },
    };

const SECTION = "flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5";

/**
 * Messages › Templates › New template (WA3): what it's for (Utility or
 * Offer, with Meta's rule), the message with its details and an example
 * of each for Meta, the buttons, and a live preview as the customer sees
 * it. Send to Meta can't be taken back, so it is the form's one button and
 * not its Enter (`frontend-forms.md`). Meta's limits are checked here and
 * again by the API.
 */
export function TemplateBuilder({ initial }: { initial: TemplateDraft }) {
    const [draft, setDraft] = useState<TemplateDraft>(initial);
    const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
    const [tried, setTried] = useState(false);
    const [server, setServer] = useState<Record<string, string>>({});
    const [sending, setSending] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);
    const orgId = useOrgId();
    const changed = useTemplatesChanged();
    const router = useRouter();

    const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
    const guard = useLeaveGuard({
        dirty,
        lost: "The template isn't sent to Meta yet, so nothing you've written will be kept.",
    });

    const problems = { ...draftProblems(draft), ...server };
    const errorOf = (field: string) =>
        tried || seen.has(field) ? problems[field] : undefined;
    const leave = (field: string) => () =>
        setSeen((s) => (s.has(field) ? s : new Set(s).add(field)));
    const set = (patch: Partial<TemplateDraft>) => {
        setServer({});
        setDraft((d) => ({ ...d, ...patch }));
    };
    const vars = draftVariables(draft);

    async function send() {
        setTried(true);
        if (Object.keys(draftProblems(draft)).length) {
            requestAnimationFrame(() => {
                if (formRef.current) focusFirstError(formRef.current);
            });
            return;
        }
        const res = await runAction(
            () => createTemplate(toInput(draft), orgId),
            {
                setBusy: setSending,
            },
        );
        if (!res) return;
        if (!res.ok) {
            if (res.field) setServer({ [res.field]: res.error });
            else showError(res.error);
            return;
        }
        await changed();
        guard.release();
        showSuccess("Sent to Meta. We'll show its answer here.");
        router.push(`/messages/templates/${res.data.id}`);
    }

    return (
        <form
            ref={formRef}
            noValidate
            onSubmit={(e) => e.preventDefault()}
            className="grid min-w-0 items-start gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_340px]"
        >
            <div className="flex min-w-0 flex-col gap-4">
                <section className={SECTION} aria-labelledby="tpl-for">
                    <h2
                        data-ph-unmask=""
                        id="tpl-for"
                        className="text-[15px] font-semibold"
                    >
                        What it&apos;s for
                    </h2>
                    <Field
                        holdsData
                        label="Name"
                        hint={
                            metaName(draft.label)
                                ? `Only you see this. Meta sees it as ${metaName(draft.label)}.`
                                : "Only you see this."
                        }
                        error={errorOf("label")}
                    >
                        <Input
                            value={draft.label}
                            maxLength={200}
                            onChange={(e) => set({ label: e.target.value })}
                            onBlur={leave("label")}
                        />
                    </Field>
                    <Field
                        label="Kind"
                        group
                        hint="Meta decides in the end: a utility message that reads like an offer is approved as an offer, at the offer rate."
                    >
                        <RadioCards<TemplateDraft["category"]>
                            label="Kind"
                            className="sm:grid-cols-2"
                            value={draft.category}
                            onChange={(category) => set({ category })}
                            options={[
                                {
                                    value: "UTILITY",
                                    label: "Utility",
                                    note: "About something they booked, bought or asked.",
                                },
                                {
                                    value: "MARKETING",
                                    label: "Offer",
                                    note: "News, offers and invitations. Only to people who said yes.",
                                },
                            ]}
                        />
                    </Field>
                    <Field label="Language">
                        <OptionSelect
                            value={draft.language}
                            onValueChange={(language) => set({ language })}
                            options={LANGUAGES}
                        />
                    </Field>
                </section>

                <section className={SECTION} aria-labelledby="tpl-message">
                    <h2
                        data-ph-unmask=""
                        id="tpl-message"
                        className="text-[15px] font-semibold"
                    >
                        Message
                    </h2>
                    <Field
                        label="Top line"
                        optional
                        hint={`Bold, above the message. Up to ${LIMITS.header} characters.`}
                        error={errorOf("header")}
                    >
                        <Input
                            value={draft.header}
                            maxLength={LIMITS.header + 20}
                            onChange={(e) => set({ header: e.target.value })}
                            onBlur={leave("header")}
                        />
                    </Field>
                    <Field
                        holdsData
                        label="Words"
                        hint={`Put a detail that changes per person in double braces, like {{first_name}}. ${draft.body.trim().length}/${LIMITS.body}`}
                        error={errorOf("body")}
                    >
                        <Textarea
                            grow
                            rows={4}
                            value={draft.body}
                            maxLength={LIMITS.body + 100}
                            onChange={(e) => set({ body: e.target.value })}
                            onBlur={leave("body")}
                        />
                    </Field>
                    {vars.length ? (
                        <div className="flex flex-col gap-3">
                            <p
                                data-ph-unmask=""
                                className="text-[13px] text-muted-foreground"
                            >
                                Meta needs an example of each detail.
                            </p>
                            {vars.map((v) => (
                                <Field
                                    key={v}
                                    label={`Example for {{${v}}}`}
                                    error={errorOf(`examples.${v}`)}
                                >
                                    <Input
                                        value={draft.examples[v] ?? ""}
                                        maxLength={200}
                                        onChange={(e) =>
                                            set({
                                                examples: {
                                                    ...draft.examples,
                                                    [v]: e.target.value,
                                                },
                                            })
                                        }
                                        onBlur={leave(`examples.${v}`)}
                                    />
                                </Field>
                            ))}
                        </div>
                    ) : null}
                    <Field
                        label="Small line at the bottom"
                        optional
                        hint={
                            draft.category === "MARKETING"
                                ? "Offers always carry a way to stop them, like \u201cReply STOP to stop offers\u201d."
                                : `Up to ${LIMITS.footer} characters.`
                        }
                        error={errorOf("footer")}
                    >
                        <Input
                            value={draft.footer}
                            maxLength={LIMITS.footer + 20}
                            onChange={(e) => set({ footer: e.target.value })}
                            onBlur={leave("footer")}
                        />
                    </Field>
                </section>

                <section className={SECTION} aria-labelledby="tpl-buttons">
                    <h2 id="tpl-buttons" className="text-[15px] font-semibold">
                        Buttons{" "}
                        <span className="text-sm font-normal text-muted-foreground">
                            up to {LIMITS.buttons}
                        </span>
                    </h2>
                    {draft.buttons.map((b, i) => (
                        <div
                            key={i}
                            className="flex min-w-0 flex-col gap-2 rounded-lg border p-3"
                        >
                            <div className="flex items-center gap-2 text-sm font-medium">
                                {BUTTON_KIND[b.type].icon}
                                {BUTTON_KIND[b.type].add}
                                <span className="flex-1" />
                                <IconButton
                                    variant="ghost"
                                    label="Remove button"
                                    icon={<X />}
                                    onClick={() =>
                                        set({
                                            buttons: draft.buttons.filter(
                                                (_, j) => j !== i,
                                            ),
                                        })
                                    }
                                />
                            </div>
                            <Field
                                label="Words on it"
                                error={errorOf(`buttons.${i}`)}
                            >
                                <Input
                                    value={b.text}
                                    maxLength={LIMITS.buttonText + 10}
                                    onChange={(e) =>
                                        set({
                                            buttons: draft.buttons.map(
                                                (x, j) =>
                                                    j === i
                                                        ? {
                                                              ...x,
                                                              text: e.target
                                                                  .value,
                                                          }
                                                        : x,
                                            ),
                                        })
                                    }
                                    onBlur={leave(`buttons.${i}`)}
                                />
                            </Field>
                            {b.type === "URL" ? (
                                <Field label="Website address">
                                    <Input
                                        type="url"
                                        inputMode="url"
                                        value={b.url}
                                        placeholder="https://example.com"
                                        onChange={(e) =>
                                            set({
                                                buttons: draft.buttons.map(
                                                    (x, j) =>
                                                        j === i
                                                            ? {
                                                                  ...x,
                                                                  url: e.target
                                                                      .value,
                                                              }
                                                            : x,
                                                ),
                                            })
                                        }
                                        onBlur={leave(`buttons.${i}`)}
                                    />
                                </Field>
                            ) : null}
                            {b.type === "PHONE_NUMBER" ? (
                                <Field
                                    htmlFor={`tpl-call-${i}`}
                                    label="Number to call"
                                >
                                    <BusinessPhoneInput
                                        id={`tpl-call-${i}`}
                                        value={b.phone}
                                        autoComplete="off"
                                        aria-describedby={`tpl-call-${i}-note`}
                                        onValueChange={(phone) =>
                                            set({
                                                buttons: draft.buttons.map(
                                                    (x, j) =>
                                                        j === i
                                                            ? { ...x, phone }
                                                            : x,
                                                ),
                                            })
                                        }
                                        onBlur={leave(`buttons.${i}`)}
                                    />
                                </Field>
                            ) : null}
                        </div>
                    ))}
                    {addableButtons(draft.buttons).length ? (
                        <div className="flex flex-wrap gap-2">
                            {addableButtons(draft.buttons).map((type) => (
                                <Button
                                    key={type}
                                    type="button"
                                    variant="outline"
                                    onClick={() =>
                                        set({
                                            buttons: [
                                                ...draft.buttons,
                                                {
                                                    type,
                                                    text: "",
                                                    url: "",
                                                    phone: "",
                                                },
                                            ],
                                        })
                                    }
                                >
                                    <Plus aria-hidden />
                                    {BUTTON_KIND[type].add}
                                </Button>
                            ))}
                        </div>
                    ) : null}
                </section>

                <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
                    <p
                        data-ph-unmask=""
                        className="min-w-0 flex-1 text-[13px] text-muted-foreground"
                    >
                        Meta usually decides within minutes, sometimes up to a
                        day. We tell you either way.
                    </p>
                    <Button
                        type="button"
                        busy={sending}
                        busyLabel="Sending…"
                        onClick={() => void send()}
                    >
                        Send to Meta
                    </Button>
                </div>
            </div>

            <aside
                aria-label="Preview"
                className="flex flex-col gap-3 rounded-xl border bg-card p-4 min-[1100px]:sticky min-[1100px]:top-[77px]"
            >
                <p data-ph-unmask="" className="text-sm font-semibold">
                    Preview
                </p>
                <TemplatePhone
                    words={previewOfDraft(draft)}
                    caption={
                        draft.category === "MARKETING"
                            ? "Offers go only to people who said yes to offers on WhatsApp."
                            : "Details show their examples here."
                    }
                />
            </aside>
            {guard.dialog}
        </form>
    );
}

"use client";

import type { EmailBlock, Run } from "@saroh/email-blocks";
import { safeUrl } from "@saroh/email-blocks";
import { Field } from "@saroh/ui/field";
import { Input } from "@saroh/ui/input";
import { OptionSelect } from "@saroh/ui/option-select";
import { Segmented } from "@saroh/ui/segmented";
import dynamic from "next/dynamic";

import { runsPlain } from "@/lib/email-editor/doc-ops";
import type { EmailDetailInfo } from "@/lib/email-editor/types";

import { CHIP } from "./runs-editor";

/** Tiptap draws only in the browser. */
const RunsEditor = dynamic(
    () => import("./runs-editor").then((m) => m.RunsEditor),
    {
        ssr: false,
        loading: () => <div className="min-h-24 rounded-md border bg-field" />,
    },
);

export type Tab = "content" | "style";

/** "Hi {First name}, …": Saroh's words, details named. */
export function wordsWithNames(
    runs: readonly Run[],
    details: readonly EmailDetailInfo[],
): string {
    return runsPlain(
        runs,
        (key) => `{${details.find((d) => d.key === key)?.label ?? key}}`,
    );
}

/** A heading's, text's or note's words, as paragraphs. */
function paragraphsOf(block: EmailBlock): Run[][] | null {
    if (block.type === "heading") return [block.runs];
    if (block.type === "text" || block.type === "note") return block.paragraphs;
    return null;
}

/** The words a block holds, put back into it. */
function withParagraphs(block: EmailBlock, ps: Run[][]): EmailBlock {
    if (block.type === "heading") return { ...block, runs: ps[0] ?? [] };
    if (block.type === "text" || block.type === "note")
        return { ...block, paragraphs: ps.length ? ps : [[]] };
    return block;
}

/** Words that can carry details: the editor, then Saroh's own beside it. */
export function WordsField({
    value,
    onChange,
    details,
    oneLine = false,
    changed,
    label,
    editorKey,
}: {
    value: Run[][];
    onChange: (ps: Run[][]) => void;
    details: readonly EmailDetailInfo[];
    oneLine?: boolean;
    changed: boolean;
    label: string;
    /** A new editor for each block and message. */
    editorKey: string;
}) {
    const sample = details.find((d) => d.key === "firstName")?.sample;
    return (
        <div className="space-y-3">
            <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{label}</span>
                {changed ? (
                    <span
                        data-ph-unmask=""
                        className="rounded bg-warning-subtle px-1.5 text-xs font-semibold text-warning-subtle-foreground"
                    >
                        Changed
                    </span>
                ) : null}
            </div>
            <RunsEditor
                key={editorKey}
                value={value}
                onChange={onChange}
                details={details}
                oneLine={oneLine}
                label={label}
            />
            {details.length > 0 ? (
                <>
                    <p className="text-xs text-muted-foreground">
                        Details fill in for each customer.
                        {sample
                            ? ` The preview shows a sample: ${sample}.`
                            : null}
                    </p>
                    <div>
                        <p
                            data-ph-unmask=""
                            className="mb-2 text-sm font-semibold"
                        >
                            Details you can add
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            {details.map((d) => (
                                <span key={d.key} className={CHIP}>
                                    {d.label}
                                </span>
                            ))}
                        </div>
                    </div>
                </>
            ) : null}
        </div>
    );
}

/** One block's Content or Style (EME1). */
export function BlockPanel({
    block,
    saroh,
    tab,
    details,
    onChange,
    editorKey,
}: {
    block: EmailBlock;
    /** Saroh's block of the same id, when it has one. */
    saroh: EmailBlock | null;
    tab: Tab;
    details: readonly EmailDetailInfo[];
    onChange: (next: EmailBlock, typing?: boolean) => void;
    editorKey: string;
}) {
    const label = (key: string) =>
        details.find((d) => d.key === key)?.label ?? key;
    const ps = paragraphsOf(block);
    const sarohPs = saroh ? paragraphsOf(saroh) : null;

    if (tab === "style") {
        if (block.type === "text") {
            return (
                <Segmented
                    label="Size"
                    value={block.size ?? "body"}
                    options={[
                        { value: "body", label: "Body" },
                        { value: "small", label: "Small" },
                    ]}
                    onValueChange={(size) => onChange({ ...block, size })}
                />
            );
        }
        if (block.type === "space") {
            return (
                <Segmented
                    label="Height"
                    value={block.size}
                    options={[
                        { value: "small", label: "Small" },
                        { value: "medium", label: "Medium" },
                        { value: "large", label: "Large" },
                    ]}
                    onValueChange={(size) => onChange({ ...block, size })}
                />
            );
        }
        if (block.type === "image") {
            return (
                <Field label="Width" hint="In pixels, up to 600.">
                    <Input
                        type="number"
                        min={40}
                        max={600}
                        value={block.width ?? 600}
                        onChange={(e) => {
                            const w = Math.round(Number(e.target.value));
                            if (Number.isFinite(w))
                                onChange(
                                    {
                                        ...block,
                                        width: Math.min(600, Math.max(40, w)),
                                    },
                                    true,
                                );
                        }}
                    />
                </Field>
            );
        }
        return (
            <p data-ph-unmask="" className="text-sm text-muted-foreground">
                This block follows your Look: its colour, buttons, corners and
                font. Change them under Look, for every email.
            </p>
        );
    }

    if (ps) {
        return (
            <div className="space-y-4">
                <WordsField
                    editorKey={editorKey}
                    label="Words"
                    value={ps}
                    oneLine={block.type === "heading"}
                    details={details}
                    changed={
                        sarohPs !== null &&
                        JSON.stringify(sarohPs) !== JSON.stringify(ps)
                    }
                    onChange={(next) =>
                        onChange(withParagraphs(block, next), true)
                    }
                />
                {sarohPs ? (
                    <div className="rounded-lg bg-muted p-3">
                        <p data-ph-unmask="" className="text-sm font-semibold">
                            Saroh&rsquo;s wording
                        </p>
                        <p className="mt-1 whitespace-pre-line text-xs leading-5 text-muted-foreground">
                            {sarohPs
                                .map((p) => wordsWithNames(p, details))
                                .join("\n")}
                        </p>
                    </div>
                ) : null}
            </div>
        );
    }

    switch (block.type) {
        case "button": {
            const byDetail = "detail" in block.href;
            return (
                <div className="space-y-4">
                    <Field label="Label">
                        <Input
                            value={block.label}
                            maxLength={60}
                            onChange={(e) =>
                                onChange(
                                    { ...block, label: e.target.value },
                                    true,
                                )
                            }
                        />
                    </Field>
                    {block.locked && "detail" in block.href ? (
                        <p className="text-sm text-muted-foreground">
                            Opens {label(block.href.detail)}. Saroh fills it in
                            for each customer, so this button always works.
                        </p>
                    ) : (
                        <>
                            <Segmented
                                label="Opens"
                                value={byDetail ? "detail" : "url"}
                                options={[
                                    { value: "url", label: "A web address" },
                                    {
                                        value: "detail",
                                        label: "A detail",
                                        disabled: details.length === 0,
                                    },
                                ]}
                                onValueChange={(v) =>
                                    onChange({
                                        ...block,
                                        href:
                                            v === "detail"
                                                ? {
                                                      detail:
                                                          details[0]?.key ?? "",
                                                  }
                                                : { url: "" },
                                    })
                                }
                            />
                            {"detail" in block.href ? (
                                <OptionSelect
                                    aria-label="Detail"
                                    value={block.href.detail}
                                    options={details.map((d) => ({
                                        value: d.key,
                                        label: d.label,
                                    }))}
                                    onValueChange={(detail) =>
                                        onChange({ ...block, href: { detail } })
                                    }
                                />
                            ) : (
                                <Field
                                    label="Web address"
                                    error={
                                        block.href.url &&
                                        !safeUrl(block.href.url)
                                            ? "Enter a web address starting https://"
                                            : undefined
                                    }
                                >
                                    <Input
                                        placeholder="https://"
                                        value={block.href.url}
                                        maxLength={500}
                                        onChange={(e) =>
                                            onChange(
                                                {
                                                    ...block,
                                                    href: {
                                                        url: e.target.value,
                                                    },
                                                },
                                                true,
                                            )
                                        }
                                    />
                                </Field>
                            )}
                        </>
                    )}
                </div>
            );
        }
        case "facts":
            return (
                <div className="space-y-4">
                    <p
                        data-ph-unmask=""
                        className="text-sm text-muted-foreground"
                    >
                        The values fill in from the invoice. You can change what
                        each row is called.
                    </p>
                    {block.rows.map((row, i) => (
                        <Field
                            key={row.detail}
                            label={label(row.detail)}
                            holdsData={false}
                        >
                            <Input
                                value={row.label}
                                maxLength={60}
                                onChange={(e) =>
                                    onChange(
                                        {
                                            ...block,
                                            rows: block.rows.map((r, j) =>
                                                j === i
                                                    ? {
                                                          ...r,
                                                          label: e.target.value,
                                                      }
                                                    : r,
                                            ),
                                        },
                                        true,
                                    )
                                }
                            />
                        </Field>
                    ))}
                    {block.total ? (
                        <Field
                            label={label(block.total.detail)}
                            holdsData={false}
                        >
                            <Input
                                value={block.total.label}
                                maxLength={60}
                                onChange={(e) =>
                                    block.total &&
                                    onChange(
                                        {
                                            ...block,
                                            total: {
                                                ...block.total,
                                                label: e.target.value,
                                            },
                                        },
                                        true,
                                    )
                                }
                            />
                        </Field>
                    ) : null}
                </div>
            );
        case "image":
            return (
                <div className="space-y-4">
                    <Field
                        label="Picture's web address"
                        hint="An https address. Pictures from elsewhere may not show in every email app."
                        error={
                            block.url && !block.url.startsWith("https://")
                                ? "Enter a web address starting https://"
                                : undefined
                        }
                    >
                        <Input
                            placeholder="https://"
                            value={block.url}
                            maxLength={500}
                            onChange={(e) =>
                                onChange(
                                    { ...block, url: e.target.value },
                                    true,
                                )
                            }
                        />
                    </Field>
                    <Field
                        label="What it shows"
                        hint="Read out by screen readers, and shown when pictures are off."
                    >
                        <Input
                            value={block.alt}
                            maxLength={200}
                            onChange={(e) =>
                                onChange(
                                    { ...block, alt: e.target.value },
                                    true,
                                )
                            }
                        />
                    </Field>
                </div>
            );
        case "socials":
            return (
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    Your social links, from Business details.
                </p>
            );
        case "code":
            return (
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    The customer&rsquo;s code, filled in by Saroh.
                </p>
            );
        default:
            return (
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    Nothing to write here. Its look is under Style.
                </p>
            );
    }
}

/** Whether a block's words differ from Saroh's block of the same id. */
export function wordsChanged(block: EmailBlock, saroh: EmailBlock | null) {
    return saroh !== null && JSON.stringify(block) !== JSON.stringify(saroh);
}

"use client";

import type { EmailBlock, Run } from "@saroh/email-blocks";
import { Button } from "@saroh/ui/button";
import { IconButton } from "@saroh/ui/icon-button";
import { TabStrip } from "@saroh/ui/tabs";
import { TextLink } from "@saroh/ui/text-link";
import { ArrowDown, ArrowUp, ChevronRight, Trash2, X } from "lucide-react";
import { useContext, useState } from "react";

import {
    blockName,
    isLocked,
    lookChangeCount,
    moveBlock,
    removeBlock,
    replaceBlock,
} from "@/lib/email-editor/doc-ops";

import type { Tab } from "./block-panels";
import { BlockPanel, WordsField, wordsChanged } from "./block-panels";
import { FooterPanel, HeaderPanel, LookPanel } from "./look-panels";
import type { EmailEditorState, Subject } from "./use-email-editor";
import { ViewOnly } from "./view-only";

/**
 * The right of the editor (U12, EME1/EME2): the chosen block's Content and
 * Style, or Look, Header or Footer for every email, or the subject and
 * preview line. A locked block is moved and styled, never removed.
 */
export function EmailInspector({
    editor,
    subject,
    onSelect,
    onClose,
    phone = false,
}: {
    editor: EmailEditorState;
    subject: Subject | null;
    onSelect: (s: Subject | null) => void;
    onClose: () => void;
    /** In a phone's sheet: its own head names it, and Done closes it. */
    phone?: boolean;
}) {
    const [tab, setTab] = useState<Tab>("content");
    const viewOnly = useContext(ViewOnly);
    const { view, message, present, change } = editor;
    const { doc, look } = present;
    const details = message.details;
    const lookBase = view.look.default;

    if (subject === null) {
        return (
            <p
                data-ph-unmask=""
                className="m-auto max-w-56 p-6 text-center text-sm text-muted-foreground"
            >
                Pick a block in the email or the list to change its words or
                style.
            </p>
        );
    }

    const setLook = (next: typeof look, typing?: boolean) =>
        change({ look: next }, typing);
    const block =
        subject.kind === "block"
            ? (doc?.blocks.find((b) => b.id === subject.id) ?? null)
            : null;
    const index = block && doc ? doc.blocks.indexOf(block) : -1;
    const saroh =
        block && message.default
            ? (message.default.blocks.find((b) => b.id === block.id) ?? null)
            : null;
    const every =
        subject.kind === "look" ||
        subject.kind === "header" ||
        subject.kind === "footer";
    const title = block
        ? blockName(block, () => "").split(" · ")[0]
        : {
              look: "Look",
              header: "Header",
              footer: "Footer",
              subject: "Subject",
              preview: "Preview line",
              block: "Block",
          }[subject.kind];

    const setBlock = (next: EmailBlock, typing?: boolean) =>
        doc &&
        block &&
        change({ doc: replaceBlock(doc, block.id, next) }, typing);

    let body: React.ReactNode = null;
    let foot: React.ReactNode = null;
    if (subject.kind === "look") {
        body = <LookPanel look={look} base={lookBase} setLook={setLook} />;
        const n = lookChangeCount(look, lookBase);
        foot =
            n > 0 ? (
                <>
                    <span>
                        {n === 1 ? "1 change" : `${n} changes`} from your
                        website
                    </span>
                    <TextLink
                        data-ph-unmask=""
                        onClick={() => setLook(lookBase)}
                    >
                        Reset look
                    </TextLink>
                </>
            ) : null;
    } else if (subject.kind === "header") {
        body = (
            <HeaderPanel
                look={look}
                brand={view.look.brand}
                setLook={setLook}
            />
        );
    } else if (subject.kind === "footer") {
        body = (
            <FooterPanel
                look={look}
                brand={view.look.brand}
                setLook={setLook}
            />
        );
    } else if (
        (subject.kind === "subject" || subject.kind === "preview") &&
        doc
    ) {
        const runs: Run[] =
            subject.kind === "subject" ? doc.subject : (doc.preview ?? []);
        const sarohRuns =
            subject.kind === "subject"
                ? message.default?.subject
                : message.default?.preview;
        body = (
            <WordsField
                editorKey={`${message.key}:${subject.kind}`}
                label={subject.kind === "subject" ? "Subject" : "Preview line"}
                oneLine
                value={[runs]}
                details={details}
                changed={
                    JSON.stringify(sarohRuns ?? []) !== JSON.stringify(runs)
                }
                onChange={([next = []]) =>
                    change(
                        {
                            doc:
                                subject.kind === "subject"
                                    ? {
                                          ...doc,
                                          subject: next.length
                                              ? next
                                              : [{ text: "" }],
                                      }
                                    : { ...doc, preview: next },
                        },
                        true,
                    )
                }
            />
        );
    } else if (block && doc) {
        body = (
            <div className="space-y-6">
                <BlockPanel
                    editorKey={`${message.key}:${block.id}`}
                    block={block}
                    saroh={saroh}
                    tab={tab}
                    details={details}
                    onChange={setBlock}
                />
                <div className="flex flex-wrap gap-2 border-t pt-4">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={index <= 0}
                        onClick={() =>
                            change({ doc: moveBlock(doc, index, index - 1) })
                        }
                    >
                        <ArrowUp aria-hidden className="size-4" />
                        Move up
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={index >= doc.blocks.length - 1}
                        onClick={() =>
                            change({ doc: moveBlock(doc, index, index + 1) })
                        }
                    >
                        <ArrowDown aria-hidden className="size-4" />
                        Move down
                    </Button>
                    {isLocked(block) ? null : (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                change({ doc: removeBlock(doc, block.id) });
                                onSelect(null);
                            }}
                        >
                            <Trash2 aria-hidden className="size-4" />
                            Remove
                        </Button>
                    )}
                </div>
                {isLocked(block) ? (
                    <p
                        data-ph-unmask=""
                        className="text-xs text-muted-foreground"
                    >
                        Locked: it carries the invoice&rsquo;s real details, so
                        it can be moved and styled, not removed.
                    </p>
                ) : null}
            </div>
        );
        if (saroh && wordsChanged(block, saroh)) {
            foot = (
                <>
                    <span data-ph-unmask="">
                        Changed from Saroh&rsquo;s wording
                    </span>
                    <TextLink data-ph-unmask="" onClick={() => setBlock(saroh)}>
                        Reset this text
                    </TextLink>
                </>
            );
        }
    }

    return (
        <section aria-label={title} className="flex h-full min-h-0 flex-col">
            {phone ? null : (
                <header className="space-y-1 px-4 pt-4">
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        {every ? (
                            "Every email to your customers"
                        ) : (
                            <>
                                {view.label}
                                <ChevronRight aria-hidden className="size-3" />
                                {title}
                            </>
                        )}
                    </p>
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold">{title}</h2>
                        <IconButton
                            label="Close"
                            icon={<X className="size-4" />}
                            onClick={onClose}
                        />
                    </div>
                </header>
            )}
            {block ? (
                <TabStrip
                    label={`${title} settings`}
                    className="px-4"
                    value={tab}
                    onValueChange={setTab}
                    tabs={[
                        { value: "content", label: "Content" },
                        { value: "style", label: "Style" },
                    ]}
                />
            ) : null}
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <fieldset disabled={viewOnly} className="contents">
                    {body}
                </fieldset>
            </div>
            {foot || phone ? (
                <footer className="flex min-h-12 items-center justify-between gap-3 border-t px-4 py-2 text-xs text-muted-foreground">
                    <fieldset disabled={viewOnly} className="contents">
                        {foot ?? <span />}
                    </fieldset>
                    {phone ? (
                        <Button type="button" size="sm" onClick={onClose}>
                            Done
                        </Button>
                    ) : null}
                </footer>
            ) : null}
        </section>
    );
}

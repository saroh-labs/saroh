"use client";

import type { EmailDocument } from "@saroh/email-blocks";
import { Button } from "@saroh/ui/button";
import { cn } from "@saroh/ui/lib/utils";
import { Notice } from "@saroh/ui/notice";
import type { LucideIcon } from "lucide-react";
import { Layers, Palette, Plus, RotateCw, Send } from "lucide-react";
import { useState } from "react";

import { EditorSheet } from "@/components/sites/editor/editor-sheet";
import {
    PHONE_BAR,
    PHONE_BAR_CELL,
} from "@/components/sites/editor/phone/phone-bar";
import {
    changedSinceLine,
    COULDNT_SAVE,
    WORDS_KEPT,
} from "@/components/sites/editor/save-failed";
import {
    useEditorLayout,
    useLayoutKnown,
} from "@/components/sites/editor/use-editor-layout";
import type { AddableType } from "@/lib/email-editor/doc-ops";
import { addBlock, blockName, moveBlock } from "@/lib/email-editor/doc-ops";
import type { EmailView } from "@/lib/email-editor/types";

import { ConnectEmailService } from "@/components/emails/emails-header";
import { SendTestDialog } from "@/components/emails/send-test-dialog";
import { lookOnlyWords, previewFooter } from "@/lib/emails/preview";
import type { PreviewWidth } from "./email-canvas";
import { EmailCanvas } from "./email-canvas";
import { EmailInspector } from "./email-inspector";
import { AddBlockList, EmailRail } from "./email-rail";
import { EmailTopBar } from "./email-top-bar";
import type { Subject } from "./use-email-editor";
import { useEmailEditor } from "./use-email-editor";
import { ViewOnly } from "./view-only";

/** Said once for a message whose words can't change yet (U13). */
export { LOOK_ONLY } from "@/lib/emails/preview";

/** Said once to someone without `comms:manage`. */
export const VIEW_ONLY =
    "You can look. Ask an owner or admin to change emails.";

type Sheet = "blocks" | "add" | "inspector" | null;

/**
 * The email editor (ADR-012, DEC-303, U12/U13), built like the website
 * editor: blocks on the left, the email in the middle, Content and Style
 * on the right; Publish and Send test at the top. Narrow, the right column
 * opens as a sheet beside the email; on a phone the email fills the screen
 * over a bar of Blocks · Add · Look · Test, each a sheet from the foot.
 * The layout and the sheets are the site editor's (`useEditorLayout`,
 * `EditorSheet`).
 */
export function EmailEditor({
    orgId,
    initial,
    initialMessage,
    from,
}: {
    orgId: string;
    initial: EmailView;
    initialMessage: string;
    from: string;
}) {
    const editor = useEmailEditor({ orgId, initial, initialMessage });
    const { message, present, change } = editor;
    const layout = useEditorLayout();
    const known = useLayoutKnown();
    const phone = layout === "phone";
    const wide = layout === "wide";
    const [subject, setSubject] = useState<Subject | null>(null);
    const [width, setWidth] = useState<PreviewWidth>("desk");
    const [sheet, setSheet] = useState<Sheet>(null);
    const [testing, setTesting] = useState(false);
    const [body, setBody] = useState<HTMLDivElement | null>(null);
    const canChange = initial.canChange;
    const readOnly = !message.editable || !canChange;
    const doc = present.doc;

    const select = (s: Subject | null) => {
        setSubject(s);
        setSheet(s && !wide ? "inspector" : null);
    };
    const add = (type: AddableType) => {
        if (!doc) return;
        const at =
            subject?.kind === "block"
                ? doc.blocks.findIndex((b) => b.id === subject.id) + 1
                : doc.blocks.length;
        const next = addBlock(doc, type, at || doc.blocks.length);
        change({ doc: next.doc });
        select({ kind: "block", id: next.id });
    };
    const move = (from: number, to: number) =>
        doc && change({ doc: moveBlock(doc, from, to) });
    // A detail with no sample yet (no UPI set, say) names itself in the rail.
    const fill = (key: string) => {
        const detail = message.details.find((d) => d.key === key);
        return detail ? detail.sample || detail.label : "";
    };

    const rail = (
        <EmailRail
            doc={doc}
            fill={fill}
            selected={subject}
            onSelect={select}
            onMove={move}
            onAdd={canChange ? add : undefined}
            phone={phone}
        />
    );
    const inspector = (
        <EmailInspector
            // A fresh Content tab for each thing chosen.
            key={subject ? JSON.stringify(subject) : "none"}
            editor={editor}
            subject={subject}
            onSelect={select}
            onClose={() => (wide ? setSubject(null) : setSheet(null))}
            phone={phone}
        />
    );

    return (
        <ViewOnly.Provider value={!canChange}>
            <div className="flex h-dvh flex-col bg-background">
                <EmailTopBar
                    editor={editor}
                    width={phone ? "phone" : width}
                    setWidth={setWidth}
                    phone={phone}
                    onTest={() => setTesting(true)}
                />
                <div
                    ref={setBody}
                    data-layout={known ? layout : undefined}
                    className={cn(
                        "relative grid min-h-0 flex-1",
                        wide
                            ? "grid-cols-[240px_minmax(0,1fr)_360px]"
                            : phone
                              ? "grid-cols-[minmax(0,1fr)]"
                              : "grid-cols-[240px_minmax(0,1fr)]",
                        !known && "invisible",
                    )}
                >
                    {phone ? null : (
                        <aside className="min-h-0 border-r bg-background">
                            {rail}
                        </aside>
                    )}
                    <main className="min-h-0 overflow-y-auto bg-muted px-3 py-5 sm:px-6">
                        <div className="mx-auto mb-4 max-w-[600px] space-y-3 empty:hidden">
                            {editor.conflict ? (
                                <Notice tone="error" data-save-conflict="">
                                    <p className="font-medium">
                                        {changedSinceLine(null, "this email")}
                                    </p>
                                    <p
                                        data-ph-unmask=""
                                        className="mt-1 text-muted-foreground"
                                    >
                                        Nothing you have written here has been
                                        lost, and nothing more will save until
                                        you reload. Reloading shows the saved
                                        version and discards this one, so copy
                                        anything you want to keep first.
                                    </p>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="mt-3"
                                        onClick={() => window.location.reload()}
                                    >
                                        Reload the latest
                                    </Button>
                                </Notice>
                            ) : editor.failed ? (
                                <Notice
                                    tone="error"
                                    title={COULDNT_SAVE}
                                    action={
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={editor.retry}
                                        >
                                            <RotateCw
                                                aria-hidden
                                                className="size-4"
                                            />
                                            Try again
                                        </Button>
                                    }
                                >
                                    {WORDS_KEPT}
                                </Notice>
                            ) : null}
                            {!canChange ? (
                                <Notice tone="info" data-view-only="">
                                    {VIEW_ONLY}
                                </Notice>
                            ) : readOnly ? (
                                <Notice
                                    tone="info"
                                    data-look-only=""
                                    action={
                                        message.key === "SIGN_IN_CODE" ? (
                                            <ConnectEmailService />
                                        ) : undefined
                                    }
                                >
                                    {lookOnlyWords(message.key)}
                                </Notice>
                            ) : null}
                        </div>
                        <EmailCanvas
                            doc={
                                doc ??
                                message.preview ??
                                message.default ??
                                lookOnlyDoc(message.label)
                            }
                            look={present.look}
                            brand={editor.view.look.brand}
                            details={message.details}
                            selected={subject}
                            onPick={select}
                            width={phone ? "phone" : width}
                            from={from}
                            phone={phone}
                            pickable={message.editable}
                            footer={previewFooter(editor.view, message)}
                        />
                        {phone ? <div className="h-20" aria-hidden /> : null}
                    </main>
                    {wide ? (
                        <aside className="min-h-0 border-l bg-card">
                            {inspector}
                        </aside>
                    ) : null}
                </div>

                {wide ? null : (
                    <EditorSheet
                        open={sheet === "inspector" && subject !== null}
                        onClose={() => setSheet(null)}
                        container={body}
                        side={phone ? "bottom" : "right"}
                        title={subject ? sheetTitle(subject, doc) : "Block"}
                        closeLabel="Close the block panel"
                        modal={!phone}
                    >
                        {inspector}
                    </EditorSheet>
                )}
                {phone ? (
                    <>
                        <EditorSheet
                            open={sheet === "blocks" || sheet === "add"}
                            onClose={() => setSheet(null)}
                            container={body}
                            side="bottom"
                            title={sheet === "add" ? "Add a block" : "Blocks"}
                            closeLabel={
                                sheet === "add"
                                    ? "Close Add a block"
                                    : "Close the block list"
                            }
                        >
                            {sheet === "add" ? (
                                <AddBlockList onAdd={add} />
                            ) : (
                                rail
                            )}
                        </EditorSheet>
                        {/* EME1 phone: a block's sheet covers the bar; Blocks and Add keep it. */}
                        {sheet === "inspector" && subject !== null ? null : (
                            <PhoneEmailBar
                                open={sheet}
                                readOnly={readOnly}
                                testing={editor.busy === "test"}
                                onBlocks={() => setSheet("blocks")}
                                onAdd={() => setSheet("add")}
                                onLook={() => select({ kind: "look" })}
                                onTest={() => setTesting(true)}
                            />
                        )}
                    </>
                ) : null}
                {message.editable && canChange ? (
                    <SendTestDialog
                        open={testing}
                        onOpenChange={setTesting}
                        onSend={editor.sendTest}
                    />
                ) : null}
            </div>
        </ViewOnly.Provider>
    );
}

/** The sheet's title: a block's own name ("Text"), as the desk inspector says. */
function sheetTitle(s: Subject, doc: EmailDocument | null | undefined): string {
    const block =
        s.kind === "block" ? doc?.blocks.find((b) => b.id === s.id) : null;
    if (block) return blockName(block, () => "").split(" · ")[0] ?? "Block";
    return {
        look: "Look",
        header: "Header",
        footer: "Footer",
        subject: "Subject",
        preview: "Preview line",
        block: "Block",
    }[s.kind];
}

/** The frame alone, for a message whose words are Saroh's for now (U13). */
function lookOnlyDoc(label: string): EmailDocument {
    return {
        subject: [{ text: label }],
        blocks: [
            {
                type: "heading",
                id: "look-only-heading",
                runs: [{ text: label }],
            },
            {
                type: "text",
                id: "look-only-text",
                paragraphs: [
                    [
                        {
                            text: "Saroh writes this email's words. It goes out in your look: your logo, colour, buttons and footer.",
                        },
                    ],
                ],
            },
        ],
    };
}

/** A phone's bar (EDA phone): Blocks · Add · Look · Test, drawn as the site editor's. */
function PhoneEmailBar({
    open,
    readOnly,
    testing,
    onBlocks,
    onAdd,
    onLook,
    onTest,
}: {
    open: Sheet;
    readOnly: boolean;
    testing: boolean;
    onBlocks: () => void;
    onAdd: () => void;
    onLook: () => void;
    onTest: () => void;
}) {
    const cells: {
        label: string;
        icon: LucideIcon;
        on: () => void;
        current?: boolean;
        disabled?: boolean;
    }[] = [
        {
            label: "Blocks",
            icon: Layers,
            on: onBlocks,
            current: open === "blocks",
        },
        {
            label: "Add",
            icon: Plus,
            on: onAdd,
            current: open === "add",
            disabled: readOnly,
        },
        { label: "Look", icon: Palette, on: onLook },
        {
            label: "Test",
            icon: Send,
            on: onTest,
            disabled: readOnly || testing,
        },
    ];
    return (
        // EDA phone: the bar floats as an ink pill over the email's foot.
        <div className="shrink-0 bg-background px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-2">
            <nav
                aria-label="Editor"
                className={cn(
                    PHONE_BAR,
                    "h-[62px] rounded-2xl border-0 bg-primary pb-0 text-primary-foreground",
                )}
            >
                {cells.map(({ label, icon: Icon, on, current, disabled }) => (
                    <button
                        key={label}
                        type="button"
                        aria-current={current ? "true" : undefined}
                        aria-label={
                            label === "Test" ? "Send a test" : undefined
                        }
                        disabled={disabled}
                        onClick={on}
                        className={cn(
                            PHONE_BAR_CELL,
                            "text-primary-foreground/75 hover:text-primary-foreground disabled:text-primary-foreground/35",
                            current && "font-semibold text-primary-foreground",
                        )}
                    >
                        <Icon aria-hidden className="size-[22px]" />
                        {label}
                    </button>
                ))}
            </nav>
        </div>
    );
}

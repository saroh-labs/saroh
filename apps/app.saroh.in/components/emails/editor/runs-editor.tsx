"use client";

import type { Run } from "@saroh/email-blocks";
import { safeUrl } from "@saroh/email-blocks";
import { Button } from "@saroh/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@saroh/ui/dropdown-menu";
import { Input } from "@saroh/ui/input";
import { cn } from "@saroh/ui/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@saroh/ui/popover";
import type { AnyExtension, JSONContent } from "@tiptap/react";
import {
    EditorContent,
    Extension,
    mergeAttributes,
    Node,
    useEditor,
    useEditorState,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Plus } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";

import type { TipNode } from "@/lib/email-editor/doc-ops";
import {
    paragraphsToTip,
    tipToLine,
    tipToParagraphs,
} from "@/lib/email-editor/doc-ops";
import type { EmailDetailInfo } from "@/lib/email-editor/types";

import { ViewOnly } from "./view-only";

/** A detail chip's look, here and in the envelope bar. */
export const CHIP =
    "inline-flex items-center rounded border border-warning-subtle-foreground/25 bg-warning-subtle px-1 text-[0.8125rem] font-semibold leading-5 text-warning-subtle-foreground";

/**
 * A detail (First name, Invoice number) as one atom in the words: the
 * customer's value when the email is sent, a chip here. Only this
 * message's details are offered and kept (U12).
 */
const DetailChip = Node.create<{ labels: Record<string, string> }>({
    name: "detail",
    group: "inline",
    inline: true,
    atom: true,
    selectable: true,
    addOptions() {
        return { labels: {} };
    },
    addAttributes() {
        return {
            key: {
                default: null,
                parseHTML: (el) => el.getAttribute("data-detail"),
                renderHTML: (attrs) => ({ "data-detail": attrs.key as string }),
            },
        };
    },
    parseHTML() {
        return [{ tag: "span[data-detail]" }];
    },
    renderHTML({ node, HTMLAttributes }) {
        const key = node.attrs.key as string;
        return [
            "span",
            mergeAttributes(HTMLAttributes, { class: CHIP }),
            this.options.labels[key] ?? key,
        ];
    },
    renderText({ node }) {
        const key = node.attrs.key as string;
        return `{${this.options.labels[key] ?? key}}`;
    },
});

/** One line: Enter does nothing (a heading, the subject). */
const OneLine = Extension.create({
    name: "oneLine",
    addKeyboardShortcuts() {
        return { Enter: () => true, "Shift-Enter": () => true };
    },
});

/** The schema the words are edited in: paragraphs, bold, italic, a link, details. */
export function runsExtensions(
    labels: Record<string, string>,
    oneLine: boolean,
): AnyExtension[] {
    return [
        StarterKit.configure({
            blockquote: false,
            bulletList: false,
            code: false,
            codeBlock: false,
            heading: false,
            horizontalRule: false,
            listItem: false,
            listKeymap: false,
            orderedList: false,
            strike: false,
            underline: false,
            trailingNode: false,
            hardBreak: oneLine ? false : {},
            link: { openOnClick: false, autolink: false },
        }),
        DetailChip.configure({ labels }),
        ...(oneLine ? [OneLine] : []),
    ];
}

/** Drop details this message hasn't got (pasted from another email). */
function keepKnown(runs: Run[], known: Set<string>): Run[] {
    return runs.filter((r) => !("detail" in r) || known.has(r.detail));
}

/**
 * The words of a block (U12, EME1): bold, italic, a link, and details as
 * chips, nothing else, because an email's runs hold nothing else. Not the
 * site's `RichTextEditor`: its toolbar writes colours, fonts and tables
 * these runs can't keep, and formatting that vanishes on save is the
 * failure that editor's own notes warn of.
 */
export function RunsEditor({
    value,
    onChange,
    details,
    oneLine = false,
    label,
}: {
    /** Paragraphs of runs; a one-line editor gets one. */
    value: Run[][];
    onChange: (paragraphs: Run[][]) => void;
    details: readonly EmailDetailInfo[];
    oneLine?: boolean;
    /** The field's name, for assistive tech. */
    label: string;
}) {
    const labels = Object.fromEntries(details.map((d) => [d.key, d.label]));
    const known = new Set(details.map((d) => d.key));
    const read = (json: JSONContent): Run[][] =>
        oneLine
            ? [keepKnown(tipToLine(json as TipNode), known)]
            : tipToParagraphs(json as TipNode).map((p) => keepKnown(p, known));
    // The editor keeps the first `onUpdate` it was given: read the latest.
    const changed = useRef(onChange);
    useEffect(() => {
        changed.current = onChange;
    });
    const viewOnly = useContext(ViewOnly);
    const editor = useEditor({
        immediatelyRender: false,
        editable: !viewOnly,
        extensions: runsExtensions(labels, oneLine),
        content: paragraphsToTip(value),
        editorProps: {
            attributes: {
                "aria-label": label,
                class: cn(
                    "px-3 py-2 text-sm leading-7 outline-none [&_p]:m-0",
                    oneLine ? "min-h-10" : "min-h-24",
                ),
            },
        },
        onUpdate: ({ editor: e }) => changed.current(read(e.getJSON())),
    });

    // Undo, Reset or another block: the words came from outside.
    useEffect(() => {
        if (!editor) return;
        const now = JSON.stringify(read(editor.getJSON()));
        if (now !== JSON.stringify(value)) {
            editor
                .chain()
                .setContent(paragraphsToTip(value), { emitUpdate: false })
                .run();
        }
    });

    if (!editor) {
        return <div className="min-h-24 rounded-md border bg-field" />;
    }
    return (
        <div className="rounded-md border bg-field focus-within:ring-2 focus-within:ring-ring">
            {viewOnly ? null : <Toolbar editor={editor} details={details} />}
            <EditorContent editor={editor} />
        </div>
    );
}

function Toolbar({
    editor,
    details,
}: {
    editor: NonNullable<ReturnType<typeof useEditor>>;
    details: readonly EmailDetailInfo[];
}) {
    const marks = useEditorState({
        editor,
        selector: ({ editor: e }) => ({
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            link: e.isActive("link"),
        }),
    });
    const [linkOpen, setLinkOpen] = useState(false);
    const [href, setHref] = useState("");
    const [linkError, setLinkError] = useState<string | null>(null);
    const mark =
        "h-8 min-w-8 rounded px-2 text-sm font-semibold transition-colors duration-fast hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-secondary coarse:h-11 coarse:min-w-11";
    const setLink = () => {
        const url = href.trim();
        if (!url) {
            editor.chain().focus().unsetLink().run();
            setLinkOpen(false);
            return;
        }
        if (!safeUrl(url)) {
            setLinkError("Enter a web address starting https://");
            return;
        }
        editor
            .chain()
            .focus()
            .extendMarkRange("link")
            .setLink({ href: url })
            .run();
        setLinkOpen(false);
    };
    return (
        <div
            role="toolbar"
            aria-label="Format the words"
            className="flex items-center gap-0.5 border-b bg-muted/40 px-1.5 py-1"
        >
            <button
                data-ph-unmask=""
                type="button"
                aria-label="Bold"
                aria-pressed={marks.bold}
                className={mark}
                onClick={() => editor.chain().focus().toggleBold().run()}
            >
                B
            </button>
            <button
                data-ph-unmask=""
                type="button"
                aria-label="Italic"
                aria-pressed={marks.italic}
                className={cn(mark, "italic")}
                onClick={() => editor.chain().focus().toggleItalic().run()}
            >
                I
            </button>
            <Popover
                open={linkOpen}
                onOpenChange={(open) => {
                    setLinkOpen(open);
                    if (open) {
                        setHref(
                            (editor.getAttributes("link").href as
                                string | undefined) ?? "",
                        );
                        setLinkError(null);
                    }
                }}
            >
                <PopoverTrigger asChild>
                    <button
                        data-ph-unmask=""
                        type="button"
                        aria-pressed={marks.link}
                        className={mark}
                    >
                        Link
                    </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-72 space-y-2 p-3">
                    <Input
                        aria-label="Web address"
                        placeholder="https://"
                        value={href}
                        onChange={(e) => {
                            setHref(e.target.value);
                            setLinkError(null);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                setLink();
                            }
                        }}
                    />
                    {linkError ? (
                        <p className="text-xs text-destructive">{linkError}</p>
                    ) : null}
                    <div className="flex justify-end gap-2">
                        <Button type="button" size="sm" onClick={setLink}>
                            {href.trim() ? "Set link" : "Remove link"}
                        </Button>
                    </div>
                </PopoverContent>
            </Popover>
            <span className="flex-1" />
            {details.length > 0 ? (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button type="button" variant="outline" size="xs">
                            <Plus aria-hidden className="size-3.5" />
                            Detail
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        align="end"
                        className="max-h-72 overflow-y-auto"
                    >
                        {details.map((d) => (
                            <DropdownMenuItem
                                key={d.key}
                                onSelect={() =>
                                    editor
                                        .chain()
                                        .focus()
                                        .insertContent({
                                            type: "detail",
                                            attrs: { key: d.key },
                                        })
                                        .run()
                                }
                            >
                                {d.label}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            ) : null}
        </div>
    );
}

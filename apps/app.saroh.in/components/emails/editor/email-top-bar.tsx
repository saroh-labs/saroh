"use client";

import { Button } from "@saroh/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "@saroh/ui/dropdown-menu";
import { IconButton } from "@saroh/ui/icon-button";
import { IntentLink } from "@saroh/ui/intent-link";
import { Segmented } from "@saroh/ui/segmented";
import { ChevronDown, ChevronLeft, Redo2, Undo2 } from "lucide-react";

import type { PreviewWidth } from "./email-canvas";
import type { EmailEditorState } from "./use-email-editor";

/** "Publish · 2": what the next send changes. */
export function publishLabel(n: number): string {
    return n > 0 ? `Publish · ${n}` : "Publish";
}

/**
 * The editor's top bar (U12, EDA): ← Emails, the email's name with its
 * message switcher when it has several, Undo and Redo, Desk or Phone,
 * Send test and Publish · N. A phone's keeps ←, the name, Undo and Publish;
 * Test is in its bottom bar.
 */
export function EmailTopBar({
    editor,
    width,
    setWidth,
    phone,
    onTest,
}: {
    editor: EmailEditorState;
    /** Send test: opens the choice of who it goes to. */
    onTest: () => void;
    width: PreviewWidth;
    setWidth: (w: PreviewWidth) => void;
    phone: boolean;
}) {
    const { view, message, counts, busy } = editor;
    const total = counts.doc + counts.look;
    const several = view.messages.length > 1;
    return (
        <header
            data-email-editor-bar=""
            className="flex h-[60px] shrink-0 items-center gap-1 overflow-hidden whitespace-nowrap border-b bg-background pl-2 pr-3"
        >
            <IntentLink
                href="/emails"
                aria-label="Back to Emails"
                className="flex size-11 shrink-0 items-center justify-center rounded-[9px] transition-colors duration-fast hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
                <ChevronLeft aria-hidden className="size-[18px]" />
            </IntentLink>
            <div className="grid min-w-0 shrink">
                <b className="truncate text-sm font-semibold leading-tight">
                    {view.label}
                </b>
                {several ? (
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            aria-label={`Message: ${message.label}. Choose another`}
                            className="flex min-w-0 items-center gap-1 rounded text-left text-xs leading-snug text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:min-h-8"
                        >
                            <span className="truncate">{message.label}</span>
                            <ChevronDown
                                aria-hidden
                                className="size-3 shrink-0"
                            />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                            <DropdownMenuRadioGroup
                                value={message.key}
                                onValueChange={editor.switchMessage}
                            >
                                {view.messages.map((m) => (
                                    <DropdownMenuRadioItem
                                        key={m.key}
                                        value={m.key}
                                    >
                                        {m.label}
                                    </DropdownMenuRadioItem>
                                ))}
                            </DropdownMenuRadioGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>
                ) : (
                    <span className="truncate text-xs leading-snug text-muted-foreground">
                        {message.label}
                    </span>
                )}
            </div>
            <IconButton
                label="Undo"
                icon={<Undo2 className="size-[18px]" />}
                disabled={!editor.canUndo}
                onClick={editor.undo}
                className="ml-2 size-11 shrink-0"
            />
            {phone ? null : (
                <IconButton
                    label="Redo"
                    icon={<Redo2 className="size-[18px]" />}
                    disabled={!editor.canRedo}
                    onClick={editor.redo}
                    className="size-11 shrink-0"
                />
            )}
            <span className="flex-1" />
            {phone ? null : (
                <>
                    <Segmented
                        label="Preview width"
                        value={width}
                        onValueChange={setWidth}
                        options={[
                            { value: "desk", label: "Desk" },
                            { value: "phone", label: "Phone" },
                        ]}
                    />
                    <span className="flex-1" />
                    <span
                        aria-live="polite"
                        className="mr-2 text-xs text-muted-foreground"
                    >
                        {editor.saving ? "Saving…" : null}
                    </span>
                    {message.editable && view.canChange ? (
                        <Button
                            type="button"
                            variant="outline"
                            className="shrink-0"
                            busy={busy === "test"}
                            busyLabel="Sending…"
                            disabled={busy !== null || editor.conflict}
                            onClick={onTest}
                        >
                            Send test
                        </Button>
                    ) : null}
                </>
            )}
            {view.canChange ? (
                <Button
                    data-ph-unmask=""
                    type="button"
                    className="ml-2 shrink-0"
                    busy={busy === "publish"}
                    busyLabel="Publishing…"
                    disabled={total === 0 || busy !== null || editor.conflict}
                    aria-label={
                        total > 0
                            ? `Publish ${total === 1 ? "1 change" : `${total} changes`}`
                            : "Publish: nothing changed"
                    }
                    onClick={() => void editor.publish()}
                >
                    {publishLabel(total)}
                </Button>
            ) : null}
        </header>
    );
}

"use client";

import type { EmailDocument } from "@saroh/email-blocks";
import { Button } from "@saroh/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@saroh/ui/dropdown-menu";
import { cn } from "@saroh/ui/lib/utils";
import { GripVertical, Lock, Plus } from "lucide-react";
import { useState } from "react";

import type { AddableType } from "@/lib/email-editor/doc-ops";
import {
    ADDABLE,
    ADDABLE_WORDS,
    blockName,
    isLocked,
} from "@/lib/email-editor/doc-ops";

import type { Subject } from "./use-email-editor";

const ROW =
    "flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 text-left text-sm transition-colors duration-fast hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-secondary aria-pressed:font-semibold coarse:min-h-12";

/** The Add block menu's items (EME3). */
function AddBlockItems({ onAdd }: { onAdd: (type: AddableType) => void }) {
    return (
        <>
            {ADDABLE.map((type) => (
                <DropdownMenuItem
                    key={type}
                    onSelect={() => onAdd(type)}
                    className="flex-col items-start gap-0.5 py-2"
                >
                    <span className="font-semibold">
                        {ADDABLE_WORDS[type].label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                        {ADDABLE_WORDS[type].hint}
                    </span>
                </DropdownMenuItem>
            ))}
        </>
    );
}

/** The phone's Add sheet: the same choices as buttons. */
export function AddBlockList({
    onAdd,
}: {
    onAdd: (type: AddableType) => void;
}) {
    return (
        <ul className="space-y-1 p-3">
            {ADDABLE.map((type) => (
                <li key={type}>
                    <button
                        type="button"
                        onClick={() => onAdd(type)}
                        className="flex min-h-12 w-full flex-col items-start justify-center rounded-md px-3 py-2 text-left transition-colors duration-fast hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <span className="text-sm font-semibold">
                            {ADDABLE_WORDS[type].label}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            {ADDABLE_WORDS[type].hint}
                        </span>
                    </button>
                </li>
            ))}
        </ul>
    );
}

/**
 * The left of the editor (U12, EDA): Look and Header (every email), this
 * email's blocks in order, Footer (every email), then Add block. A locked
 * block shows a lock: it can be moved and styled, never removed. Drag a row
 * to move it; a block's panel has Move up and Move down for touch and keys.
 */
export function EmailRail({
    doc,
    fill,
    selected,
    onSelect,
    onMove,
    onAdd,
    phone = false,
}: {
    /** Null: the words can't change yet, so no blocks are listed. */
    doc: EmailDocument | null;
    /** A detail's sample, for a block's name ("Text · Hi Meera…"). */
    fill: (key: string) => string;
    selected: Subject | null;
    onSelect: (subject: Subject) => void;
    onMove: (from: number, to: number) => void;
    /** Absent: the reader can only look, so there is no Add block. */
    onAdd?: (type: AddableType) => void;
    /** In a phone's sheet: grips drawn, Add is the bar's. */
    phone?: boolean;
}) {
    const [dragging, setDragging] = useState<number | null>(null);
    const fixed = (kind: "look" | "header" | "footer", label: string) => (
        <li>
            <button
                type="button"
                aria-pressed={selected?.kind === kind}
                onClick={() => onSelect({ kind })}
                className={ROW}
            >
                <span className="flex-1">{label}</span>
                <span
                    data-ph-unmask=""
                    className="text-xs font-normal text-muted-foreground"
                >
                    every email
                </span>
            </button>
        </li>
    );
    return (
        <nav aria-label="Blocks" className="flex h-full min-h-0 flex-col">
            <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
                {fixed("look", "Look")}
                {fixed("header", "Header")}
                {doc?.blocks.map((block, i) => {
                    const locked = isLocked(block);
                    const name = blockName(block, fill);
                    return (
                        <li
                            key={block.id}
                            draggable={!phone}
                            onDragStart={(e) => {
                                setDragging(i);
                                e.dataTransfer.effectAllowed = "move";
                            }}
                            onDragOver={(e) => {
                                if (dragging !== null) e.preventDefault();
                            }}
                            onDrop={(e) => {
                                e.preventDefault();
                                if (dragging !== null) onMove(dragging, i);
                                setDragging(null);
                            }}
                            onDragEnd={() => setDragging(null)}
                            className={cn(dragging === i && "opacity-50")}
                        >
                            <button
                                type="button"
                                aria-pressed={
                                    selected?.kind === "block" &&
                                    selected.id === block.id
                                }
                                aria-label={
                                    locked ? `${name}, locked` : undefined
                                }
                                onClick={() =>
                                    onSelect({ kind: "block", id: block.id })
                                }
                                className={ROW}
                            >
                                {phone ? (
                                    <GripVertical
                                        aria-hidden
                                        className="size-4 shrink-0 text-muted-foreground"
                                    />
                                ) : null}
                                <span className="min-w-0 flex-1 truncate">
                                    {name}
                                </span>
                                {locked ? (
                                    <Lock
                                        aria-hidden
                                        className="size-3.5 shrink-0 text-muted-foreground"
                                    />
                                ) : null}
                            </button>
                        </li>
                    );
                })}
                {fixed("footer", "Footer")}
                {doc && onAdd && !phone ? (
                    <li className="pt-2">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="w-full border-dashed"
                                >
                                    <Plus aria-hidden className="size-4" />
                                    Add block
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="start"
                                side="right"
                                className="w-72"
                            >
                                <AddBlockItems onAdd={onAdd} />
                                <p
                                    data-ph-unmask=""
                                    className="px-2 pb-1.5 pt-1 text-xs text-muted-foreground"
                                >
                                    The invoice&rsquo;s details and its pay
                                    button come with this email.
                                </p>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </li>
                ) : null}
            </ul>
            {doc?.blocks.some(isLocked) ? (
                <p
                    data-ph-unmask=""
                    className="border-t p-4 text-xs leading-5 text-muted-foreground"
                >
                    Blocks with a lock carry the invoice&rsquo;s real details.
                    You can move and style them, not remove them.
                </p>
            ) : null}
        </nav>
    );
}

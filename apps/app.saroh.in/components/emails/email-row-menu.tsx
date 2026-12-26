"use client";

import { ConfirmDialog } from "@saroh/ui/confirm-dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@saroh/ui/dropdown-menu";
import { IconButton } from "@saroh/ui/icon-button";
import { IntentLink } from "@saroh/ui/intent-link";
import { MoreHorizontal, Palette, Pencil, RotateCcw, Send } from "lucide-react";
import { useState } from "react";

import type { EmailRow } from "@/lib/emails/queries";
import { useEmailActions } from "@/lib/emails/use-emails";

import { SendTestDialog } from "./send-test-dialog";

const ITEM = "cursor-pointer active:bg-secondary-hover";

/** Where an email's editor is (built by the editor unit). */
export const editorHref = (key: string) =>
    `/emails/edit/${encodeURIComponent(key)}`;

/** "Go back to Saroh's wording", asked once: the email's edits are lost. */
export function ResetConfirm({
    label,
    open,
    onOpenChange,
    onConfirm,
}: {
    label: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => Promise<boolean>;
}) {
    return (
        <ConfirmDialog
            open={open}
            onOpenChange={onOpenChange}
            title={`Go back to Saroh's wording for ${label}?`}
            description="Your changes to its words go, and the next emails use Saroh's wording. The look stays."
            confirmLabel="Go back to Saroh's wording"
            busyLabel="Putting it back…"
            keepLabel="Keep my wording"
            onConfirm={async () => ({ ok: await onConfirm() })}
        />
    );
}

/**
 * A desk row's ⋯ (EMV-E): open it in the editor, send a test, and,
 * only when its words were edited, go back to Saroh's wording. Someone who
 * can't change emails gets the editor link alone.
 */
export function EmailRowMenu({
    row,
    canChange,
}: {
    row: EmailRow;
    canChange: boolean;
}) {
    const actions = useEmailActions();
    const [confirming, setConfirming] = useState(false);
    const [testing, setTesting] = useState(false);
    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <IconButton
                        label={`More for ${row.label}`}
                        icon={<MoreHorizontal />}
                        tooltip={false}
                    />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                    <DropdownMenuItem asChild className={ITEM}>
                        {row.editable ? (
                            <IntentLink href={editorHref(row.key)}>
                                <Pencil aria-hidden />
                                Open in the editor
                            </IntentLink>
                        ) : (
                            <IntentLink href="/emails/look">
                                <Palette aria-hidden />
                                Change the look
                            </IntentLink>
                        )}
                    </DropdownMenuItem>
                    {canChange && row.editable ? (
                        <DropdownMenuItem
                            className={ITEM}
                            onSelect={() => setTesting(true)}
                        >
                            <Send aria-hidden />
                            Send a test…
                        </DropdownMenuItem>
                    ) : null}
                    {canChange && row.wording === "edited" ? (
                        <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                className={ITEM}
                                onSelect={() => setConfirming(true)}
                            >
                                <RotateCcw aria-hidden />
                                Go back to Saroh&apos;s wording
                            </DropdownMenuItem>
                        </>
                    ) : null}
                </DropdownMenuContent>
            </DropdownMenu>
            <ResetConfirm
                label={row.label}
                open={confirming}
                onOpenChange={setConfirming}
                onConfirm={() => actions.reset(row.key)}
            />
            {canChange && row.editable ? (
                <SendTestDialog
                    open={testing}
                    onOpenChange={setTesting}
                    onSend={(to) => actions.sendTest(row.key, undefined, to)}
                />
            ) : null}
        </>
    );
}

"use client";

import { Button } from "@saroh/ui/button";
import { ChipGroup } from "@saroh/ui/choice-group";
import { cn } from "@saroh/ui/lib/utils";
import { Textarea } from "@saroh/ui/textarea";
import { showError } from "@saroh/ui/toast";
import { Send, Zap } from "lucide-react";
import type { KeyboardEvent } from "react";
import { useId, useState } from "react";

import { runAction } from "@/lib/api/run-action";
import type { QuickReply } from "@/lib/messages-settings/queries";
import type { Conversation } from "@/lib/messages/inbox";
import { slashMatches } from "@/lib/messages/inbox";
import { addInboxNote, sendInboxText } from "@/lib/messages/inbox-actions";
import { useQuickReplies } from "@/lib/messages/use-messages-settings";
import { useOrgId } from "@/lib/query/org";

import { TemplateSheet } from "./template-sheet";

type Mode = "reply" | "note";

/** WhatsApp's own limit for a text message. */
const TEXT_MAX = 4096;
const NOTE_MAX = 2000;

/**
 * The reply box (WA2, WA8): a reply on WhatsApp while the 24 hours are
 * open, or a note only the team sees; "/" lists the business's quick
 * replies, ↑↓ to pick, Enter to use. Outside the window a reply is an
 * approved template, picked in the template sheet.
 */
export function Composer({
    conversation,
    windowOpen,
    templates = true,
    firstName,
    onSent,
}: {
    conversation: Conversation;
    windowOpen: boolean;
    /** WhatsApp only: a website chat has none. */
    templates?: boolean;
    firstName: string;
    onSent: () => Promise<void>;
}) {
    const orgId = useOrgId();
    const id = useId();
    const [mode, setMode] = useState<Mode>("reply");
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState(false);
    const [picking, setPicking] = useState(false);
    const [at, setAt] = useState(0);
    const replies = useQuickReplies().data?.replies ?? [];
    const matches = mode === "reply" ? slashMatches(draft, replies) : null;
    const menu = matches && matches.length > 0 ? matches : null;
    const text = draft.trim();
    const max = mode === "note" ? NOTE_MAX : TEXT_MAX;
    const shut = mode === "reply" && !windowOpen;
    const off = busy || !text || text.length > max || shut;

    async function send() {
        if (off) return;
        const res = await runAction(
            () =>
                mode === "note"
                    ? addInboxNote(conversation.id, text, orgId)
                    : sendInboxText(conversation.id, text, orgId),
            { setBusy },
        );
        if (!res) return;
        if (!res.ok) return showError(res.error);
        setDraft("");
        await onSent();
    }

    function pick(r: QuickReply) {
        setDraft(r.body);
        setAt(0);
    }

    function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
        if (!menu) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setAt((i) => (i + step + menu.length) % menu.length);
        } else if (e.key === "Enter") {
            e.preventDefault();
            pick(menu[Math.min(at, menu.length - 1)]);
        } else if (e.key === "Escape") {
            setDraft("");
        }
    }

    return (
        <div className="flex flex-col gap-2">
            <ChipGroup<Mode>
                label="Write"
                value={mode}
                onChange={setMode}
                choices={[
                    { value: "reply", label: "Reply" },
                    { value: "note", label: "Note" },
                ]}
            />
            {shut ? null : (
                <div className="relative">
                    {menu ? (
                        <ul
                            id={`${id}-qr`}
                            role="listbox"
                            aria-label="Quick replies"
                            className="absolute bottom-full z-10 mb-1 w-full overflow-hidden rounded-lg border border-border bg-popover p-1 shadow-md"
                        >
                            <li
                                aria-hidden
                                className="flex items-center gap-1.5 px-2 py-1 text-[11.5px] text-muted-foreground"
                            >
                                <Zap className="size-3.5" /> Quick replies
                                <span data-ph-unmask="" className="ml-auto">
                                    ↑↓ to pick · Enter to use
                                </span>
                            </li>
                            {menu.map((r, i) => (
                                <li
                                    key={r.id}
                                    id={`${id}-qr-${i}`}
                                    role="option"
                                    aria-selected={i === at}
                                    onMouseDown={(e) => {
                                        e.preventDefault();
                                        pick(r);
                                    }}
                                    className={cn(
                                        "flex cursor-pointer flex-col rounded-md px-2 py-1.5 text-sm",
                                        i === at ? "bg-muted" : null,
                                    )}
                                >
                                    <span className="font-medium">
                                        /{r.shortcut}
                                    </span>
                                    <span className="truncate text-[12.5px] text-muted-foreground">
                                        {r.body}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    <Textarea
                        data-ph-mask=""
                        aria-label={
                            mode === "note"
                                ? "Note for your team"
                                : `Reply to ${firstName}`
                        }
                        aria-controls={menu ? `${id}-qr` : undefined}
                        aria-activedescendant={
                            menu ? `${id}-qr-${at}` : undefined
                        }
                        placeholder={
                            mode === "note"
                                ? "A note only your team sees"
                                : "Write a reply. Type / for quick replies"
                        }
                        rows={3}
                        value={draft}
                        maxLength={max}
                        onChange={(e) => {
                            setDraft(e.target.value);
                            setAt(0);
                        }}
                        onKeyDown={onKeyDown}
                    />
                </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
                {templates ? (
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setPicking(true)}
                    >
                        {shut ? "Pick a template" : "Send a template"}
                    </Button>
                ) : null}
                <span className="flex-1" />
                {shut ? null : (
                    <Button
                        size="sm"
                        disabled={off}
                        onClick={() => void send()}
                    >
                        <Send aria-hidden className="size-4" />
                        {mode === "note" ? "Add note" : "Send"}
                    </Button>
                )}
            </div>
            <TemplateSheet
                open={picking}
                conversation={conversation}
                firstName={firstName}
                onClose={() => setPicking(false)}
                onSent={onSent}
            />
        </div>
    );
}

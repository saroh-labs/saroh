"use client";

import { Button } from "@saroh/ui/button";
import { ConfirmDialog } from "@saroh/ui/confirm-dialog";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { Field } from "@saroh/ui/field";
import { FormSheet } from "@saroh/ui/form-sheet";
import { Input } from "@saroh/ui/input";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Textarea } from "@saroh/ui/textarea";
import { showError, showSuccess } from "@saroh/ui/toast";
import { Plus } from "lucide-react";
import { useState } from "react";

import { PageLoading } from "@/components/shared/page/page-loading";
import { runAction } from "@/lib/api/run-action";
import type { QuickReply } from "@/lib/messages-settings/queries";
import {
    removeQuickReply,
    saveQuickReply,
} from "@/lib/messages/settings-actions";
import {
    useMessagesSettingsSaved,
    useQuickReplies,
} from "@/lib/messages/use-messages-settings";
import { useOrgId } from "@/lib/query/org";

import { SettingsHead } from "./settings-head";

/** The API's rule: letters, digits, - or _, up to 30, not starting with a dash. */
const SHORTCUT = /^[a-z0-9][a-z0-9_-]{0,29}$/;
const BODY_MAX = 4096;

const tidyShortcut = (v: string) => v.trim().replace(/^\/+/, "").toLowerCase();

/** The sheet's subject: a new reply, or one being edited. */
type Editing = { reply: QuickReply | null } | null;

/**
 * Messages › Quick replies (DEC-306, WA8): answers the team sends often,
 * each with a shortcut typed after "/" in a chat. Listed here; added and
 * edited in the side sheet.
 */
export function QuickRepliesScreen() {
    const list = useQuickReplies();
    const [editing, setEditing] = useState<Editing>(null);
    const [deleting, setDeleting] = useState<QuickReply | null>(null);
    const orgId = useOrgId();
    const saved = useMessagesSettingsSaved();
    const canChange = list.data?.canChange ?? false;

    const add = canChange ? (
        <Button type="button" onClick={() => setEditing({ reply: null })}>
            <Plus aria-hidden className="size-4" />
            New quick reply
        </Button>
    ) : undefined;

    let body;
    if (list.data) {
        body =
            list.data.replies.length === 0 ? (
                <EmptyState
                    data-ph-unmask=""
                    title="No quick replies yet"
                    description="Save an answer your team sends often, then type / and its shortcut in any chat."
                />
            ) : (
                <ul className="divide-y divide-border rounded-lg border border-border bg-card">
                    {list.data.replies.map((r) => (
                        <li
                            key={r.id}
                            className="flex min-w-0 flex-wrap items-start gap-3 p-4"
                        >
                            <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 font-mono text-[13px]">
                                /{r.shortcut}
                            </span>
                            <p className="min-w-0 flex-1 whitespace-pre-line break-words text-sm">
                                {r.body}
                            </p>
                            {canChange ? (
                                <div className="flex shrink-0 gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        aria-label={`Edit /${r.shortcut}`}
                                        onClick={() => setEditing({ reply: r })}
                                    >
                                        Edit
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        aria-label={`Delete /${r.shortcut}`}
                                        onClick={() => setDeleting(r)}
                                    >
                                        Delete
                                    </Button>
                                </div>
                            ) : null}
                        </li>
                    ))}
                </ul>
            );
    } else if (list.isError) {
        body = (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your quick replies")}
                onRetry={() => void list.refetch()}
                retrying={list.isFetching}
            />
        );
    } else {
        body = (
            <PageLoading
                shape="form"
                width="full"
                bare
                rows={3}
                label="Loading your quick replies"
            />
        );
    }

    return (
        <div className="flex max-w-3xl flex-col gap-4">
            <SettingsHead
                title="Quick replies"
                description="Answers your team sends often, one / away in any chat."
                action={add}
            />
            {body}
            {editing ? (
                <QuickReplySheet
                    key={editing.reply?.id ?? "new"}
                    reply={editing.reply}
                    onClose={() => setEditing(null)}
                />
            ) : null}
            <ConfirmDialog
                open={deleting !== null}
                onOpenChange={(open) => {
                    if (!open) setDeleting(null);
                }}
                title={`Delete /${deleting?.shortcut ?? ""}?`}
                description="Your team can't use it in chats any more. Messages already sent stay as they are."
                confirmLabel="Delete quick reply"
                keepLabel="Keep quick reply"
                onConfirm={async () => {
                    if (!deleting) return;
                    const res = await runAction(() =>
                        removeQuickReply(deleting.id, orgId),
                    );
                    if (!res) return false;
                    if (!res.ok) return { ok: false, error: res.error };
                    showSuccess("Quick reply deleted.");
                    await saved();
                    return true;
                }}
            />
        </div>
    );
}

function QuickReplySheet({
    reply,
    onClose,
}: {
    reply: QuickReply | null;
    onClose: () => void;
}) {
    const orgId = useOrgId();
    const saved = useMessagesSettingsSaved();
    const [shortcut, setShortcut] = useState(reply?.shortcut ?? "");
    const [body, setBody] = useState(reply?.body ?? "");
    const [touched, setTouched] = useState(false);
    const [taken, setTaken] = useState<string | null>(null);
    const [pending, setPending] = useState(false);
    const tidy = tidyShortcut(shortcut);
    const shortcutWrong = !SHORTCUT.test(tidy)
        ? "1 to 30 letters, digits, - or _, like /trial."
        : null;
    const bodyWrong = body.trim() ? null : "Write the reply.";

    return (
        <FormSheet
            open
            title={reply ? "Edit quick reply" : "New quick reply"}
            description="Type / and the shortcut in a chat to send it."
            saveLabel={reply ? "Save" : "Add quick reply"}
            pending={pending}
            onClose={onClose}
            onSubmit={async (e) => {
                e.preventDefault();
                setTouched(true);
                if (shortcutWrong || bodyWrong) return;
                setPending(true);
                const res = await runAction(() =>
                    saveQuickReply(
                        {
                            id: reply?.id ?? null,
                            shortcut: tidy,
                            body: body.trim(),
                        },
                        orgId,
                    ),
                );
                setPending(false);
                if (!res) return;
                if (!res.ok) {
                    if (/taken/i.test(res.error)) setTaken(res.error);
                    else showError(res.error, "Nothing has changed.");
                    return;
                }
                showSuccess(
                    reply ? "Quick reply saved." : "Quick reply added.",
                );
                await saved();
                onClose();
            }}
        >
            <Field
                label="Shortcut"
                hint="Typed after / in a chat."
                error={
                    taken ??
                    (touched ? (shortcutWrong ?? undefined) : undefined)
                }
            >
                {(control) => (
                    <div className="flex items-center gap-1">
                        <span
                            aria-hidden
                            className="font-mono text-muted-foreground"
                        >
                            /
                        </span>
                        <Input
                            {...control}
                            value={shortcut}
                            maxLength={31}
                            autoComplete="off"
                            spellCheck={false}
                            placeholder="trial"
                            className="font-mono"
                            onChange={(e) => {
                                setTaken(null);
                                setShortcut(e.target.value);
                            }}
                        />
                    </div>
                )}
            </Field>
            <Field
                label="Reply"
                holdsData
                hint="On WhatsApp it can go only while the chat's 24 hours are open."
                error={touched ? (bodyWrong ?? undefined) : undefined}
            >
                {(control) => (
                    <Textarea
                        {...control}
                        rows={5}
                        maxLength={BODY_MAX}
                        value={body}
                        placeholder="Your first class is free. Pick a time on our booking page."
                        onChange={(e) => setBody(e.target.value)}
                    />
                )}
            </Field>
        </FormSheet>
    );
}

"use client";

import { Button } from "@saroh/ui/button";
import { RadioCards } from "@saroh/ui/choice-group";
import { FailedState } from "@saroh/ui/data-state";
import { Field } from "@saroh/ui/field";
import { FormSheet } from "@saroh/ui/form-sheet";
import { Input } from "@saroh/ui/input";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Skeleton } from "@saroh/ui/skeleton";
import { showError, showSuccess } from "@saroh/ui/toast";
import type { FormEvent } from "react";
import { useState } from "react";

import { runAction } from "@/lib/api/run-action";
import { candidateWhy, chatName } from "@/lib/messages/conversation-link";
import { linkConversation } from "@/lib/messages/link-actions";
import {
    useConversationLinked,
    useLinkSuggestions,
} from "@/lib/messages/use-conversation-link";
import { useOrgId } from "@/lib/query/org";

const NEW = "__new__";

/**
 * "Who is this?" (WA17, DEC-306): link a chat Saroh couldn't place to a
 * customer, or add them as a new one. Saroh never links on its own from a
 * name: an exact number is listed first, look-alike names after it, and
 * the person chooses. Route-free: the inbox mounts it beside a chat.
 */
export function WhoIsThisSheet({
    conversationId,
    open,
    onClose,
    onLinked,
}: {
    conversationId: string;
    open: boolean;
    onClose: () => void;
    onLinked?: (contactId: string) => void;
}) {
    const read = useLinkSuggestions(conversationId, open);
    const orgId = useOrgId();
    const linked = useConversationLinked();
    const [chosen, setChosen] = useState<string | null>(null);
    const [name, setName] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const data = read.data;
    const who = data ? chatName(data.conversation) : "this";

    async function save(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!chosen) return setError("Choose who this is.");
        if (chosen === NEW && !name.trim())
            return setError("Give them a name.");
        const body =
            chosen === NEW
                ? { newCustomer: { name: name.trim() } }
                : { contactId: chosen };
        const res = await runAction(
            () => linkConversation(conversationId, body, orgId),
            { setBusy: setSaving },
        );
        if (!res) return;
        if (!res.ok) return showError(res.error);
        await linked();
        showSuccess("Linked. Their messages are together now.");
        if (res.data.contactId) onLinked?.(res.data.contactId);
        onClose();
    }

    return (
        <FormSheet
            open={open}
            title={`Who is ${who}?`}
            description="Link the chat to a customer so their bookings and messages are together."
            pending={saving}
            dirty={chosen !== null}
            saveLabel="Link"
            onClose={onClose}
            onSubmit={save}
        >
            {data ? (
                <Field label="This is" group error={error ?? undefined}>
                    <RadioCards<string>
                        label="This is"
                        value={chosen}
                        onChange={(v) => {
                            setChosen(v);
                            setError(null);
                        }}
                        options={[
                            ...data.candidates.map((c) => ({
                                value: c.contactId,
                                label:
                                    c.name ??
                                    c.email ??
                                    c.phone ??
                                    "A customer",
                                note: candidateWhy(c),
                            })),
                            {
                                value: NEW,
                                label: "Someone new",
                                note: "Add them as a new customer.",
                            },
                        ]}
                    />
                </Field>
            ) : read.isError ? (
                <FailedState
                    data-ph-unmask=""
                    size="inline"
                    title={couldntLoad("who this may be")}
                    onRetry={() => void read.refetch()}
                    retrying={read.isFetching}
                />
            ) : (
                <div
                    className="flex flex-col gap-2"
                    aria-label="Loading who this may be"
                >
                    <Skeleton className="h-14" />
                    <Skeleton className="h-14" />
                </div>
            )}
            {chosen === NEW ? (
                <Field label="Their name" htmlFor="who-name">
                    <Input
                        id="who-name"
                        data-ph-mask=""
                        autoComplete="off"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                </Field>
            ) : null}
            <p
                data-ph-unmask=""
                className="text-[12.5px] text-muted-foreground"
            >
                Saroh never links on its own from a name. A phone number that
                matches exactly is linked for you, and you can undo it.
            </p>
        </FormSheet>
    );
}

/** The button that opens it: for a chat banner, or anywhere a chat shows. */
export function WhoIsThisButton({
    conversationId,
    onLinked,
}: {
    conversationId: string;
    onLinked?: (contactId: string) => void;
}) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
                Who is this?
            </Button>
            <WhoIsThisSheet
                conversationId={conversationId}
                open={open}
                onClose={() => setOpen(false)}
                onLinked={onLinked}
            />
        </>
    );
}

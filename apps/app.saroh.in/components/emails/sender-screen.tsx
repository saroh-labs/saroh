"use client";

import { Button } from "@saroh/ui/button";
import { FailedState } from "@saroh/ui/data-state";
import { Field } from "@saroh/ui/field";
import { Input } from "@saroh/ui/input";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { showError, showSuccess } from "@saroh/ui/toast";
import { lostChanges, useLeaveGuard } from "@saroh/ui/use-leave-guard";
import { useState } from "react";
import { z } from "zod";

import { PageLoading } from "@/components/shared/page/page-loading";
import { runAction } from "@/lib/api/run-action";
import { CUSTOMER_EMAILS_READ_ONLY } from "@/lib/communications/customer-emails";
import { saveEmailSender } from "@/lib/emails/actions";
import type { EmailSender } from "@/lib/emails/queries";
import {
    useEmailList,
    useEmailSender,
    useEmailsSaved,
} from "@/lib/emails/use-emails";
import { useOrgId } from "@/lib/query/org";

import { EmailServiceCard } from "./email-service-card";

const replyToSchema = z.union([z.literal(""), z.string().trim().email()]);

/** What a field shows: empty while it follows the default. */
const typedOf = (s: EmailSender) => ({
    fromName: s.fromNameIsDefault ? "" : (s.fromName ?? ""),
    replyTo: s.replyToIsDefault ? "" : (s.replyTo ?? ""),
});

/**
 * Emails › From and replies (ADR-012): the name customers see the emails
 * come from, and where their replies go. Left empty, each follows its
 * default (the business's name, the business's email), and says so.
 */
export function SenderScreen() {
    const sender = useEmailSender();
    const list = useEmailList();
    if (sender.data) {
        return (
            <SenderForm
                key={JSON.stringify(sender.data)}
                sender={sender.data}
                canChange={list.data?.canChange ?? false}
            />
        );
    }
    if (sender.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("who your emails are from")}
                onRetry={() => void sender.refetch()}
                retrying={sender.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="form"
            width="full"
            bare
            rows={2}
            label="Loading who your emails are from"
        />
    );
}

function SenderForm({
    sender,
    canChange,
}: {
    sender: EmailSender;
    canChange: boolean;
}) {
    const orgId = useOrgId();
    const saved = useEmailsSaved();
    const loaded = typedOf(sender);
    const [typed, setTyped] = useState(loaded);
    const [wrong, setWrong] = useState(false);
    const [saving, setSaving] = useState(false);
    const dirty =
        typed.fromName.trim() !== loaded.fromName ||
        typed.replyTo.trim() !== loaded.replyTo;
    const guard = useLeaveGuard({
        dirty,
        lost: lostChanges("who your emails are from"),
    });

    const save = async () => {
        const reply = replyToSchema.safeParse(typed.replyTo);
        if (!reply.success) {
            setWrong(true);
            return;
        }
        setSaving(true);
        const res = await runAction(() =>
            saveEmailSender(
                { fromName: typed.fromName.trim(), replyTo: reply.data },
                orgId,
            ),
        );
        setSaving(false);
        if (!res) return;
        if (!res.ok) {
            showError(res.error, "Nothing has changed.");
            return;
        }
        guard.release();
        showSuccess("Saved. Your next emails use it.");
        await saved();
    };

    return (
        <div className="flex max-w-xl flex-col gap-4">
            <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    void save();
                }}
            >
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    Who your customers see the emails are from, and where their
                    replies go.
                </p>
                {!canChange ? (
                    <p className="text-sm text-muted-foreground">
                        {CUSTOMER_EMAILS_READ_ONLY}
                    </p>
                ) : null}
                <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
                    <Field
                        label="From name"
                        holdsData
                        hint={
                            sender.fromNameIsDefault && sender.fromName
                                ? `Default: ${sender.fromName}. Leave empty to keep it.`
                                : "Leave empty to use your business's name."
                        }
                    >
                        {(control) => (
                            <Input
                                {...control}
                                value={typed.fromName}
                                maxLength={80}
                                disabled={!canChange || saving}
                                placeholder={
                                    sender.fromNameIsDefault
                                        ? (sender.fromName ?? "")
                                        : ""
                                }
                                onChange={(e) =>
                                    setTyped((t) => ({
                                        ...t,
                                        fromName: e.target.value,
                                    }))
                                }
                            />
                        )}
                    </Field>
                    <Field
                        label="Replies go to"
                        holdsData
                        error={
                            wrong
                                ? "An email address, like hello@example.com."
                                : undefined
                        }
                        hint={
                            sender.replyToIsDefault && sender.replyTo
                                ? `Default: ${sender.replyTo}. Leave empty to keep it.`
                                : "Leave empty to use your business's email."
                        }
                    >
                        {(control) => (
                            <Input
                                {...control}
                                type="email"
                                value={typed.replyTo}
                                maxLength={254}
                                disabled={!canChange || saving}
                                placeholder={
                                    sender.replyToIsDefault
                                        ? (sender.replyTo ?? "")
                                        : ""
                                }
                                onChange={(e) => {
                                    setWrong(false);
                                    setTyped((t) => ({
                                        ...t,
                                        replyTo: e.target.value,
                                    }));
                                }}
                            />
                        )}
                    </Field>
                </div>
                {canChange ? (
                    <div className="flex gap-2">
                        <Button
                            type="submit"
                            disabled={!dirty || saving}
                            aria-busy={saving || undefined}
                        >
                            {saving ? "Saving…" : "Save"}
                        </Button>
                        {dirty ? (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={saving}
                                onClick={() => setTyped(loaded)}
                            >
                                Discard
                            </Button>
                        ) : null}
                    </div>
                ) : null}
                {guard.dialog}
            </form>
            <EmailServiceCard fromAddress={sender.fromAddress ?? null} />
        </div>
    );
}

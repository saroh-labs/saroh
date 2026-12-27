"use client";

import { formatNumber } from "@/lib/format/money";
import { Button } from "@saroh/ui/button";
import { cn } from "@saroh/ui/lib/utils";
import { Textarea } from "@saroh/ui/textarea";
import { showError } from "@saroh/ui/toast";
import { useEffect, useId, useRef, useState } from "react";

import { ReadOnlyNote } from "@/components/shared/states/read-only-note";
import {
    markThreadReadAction,
    replyAction,
} from "@/lib/customer-workspace/actions";
import type { CustomerThread } from "@/lib/customer-workspace/thread";
import {
    emptyThreadText,
    REPLY_MAX,
    replyNote,
} from "@/lib/customer-workspace/thread";

import { UNREACHED } from "@/lib/api/unreached";
import { useCustomerSave } from "@/lib/customers/use-customers";
import { Field } from "@saroh/ui/field";
import { ConsentPanel } from "./consent-panel";
import { MessagesTimeline } from "./messages-timeline";

/**
 * Messages on Customer Detail (round-2 A13, WA14): everything said with the
 * customer on every channel — WhatsApp, their account on the business's
 * site, emails — each marked with where it went, filterable by channel
 * (`MessagesTimeline`); beside it how they hear from you (`ConsentPanel`).
 * The reply box answers the site thread, for whoever may (`message:write`);
 * replying on WhatsApp is the inbox's.
 *
 * Opening the tab marks the customer's messages read, so its count clears.
 * A reply shows in their account on the site, and is emailed to them a
 * minute later where the business's own email sends it (DEC-174 U14); the
 * line under the box says which, naming the address.
 */
export function MessagesTab({
    contactId,
    thread,
    firstName,
    timeZone,
    now,
    canSeeConsents = false,
    whatsAppOn = false,
    onAddPhone,
}: {
    contactId: string;
    thread: CustomerThread;
    firstName: string;
    timeZone: string;
    now: Date;
    /** `consent:read`: "How <name> hears from you" beside the messages. */
    canSeeConsents?: boolean;
    /** The Messages module is on. */
    whatsAppOn?: boolean;
    /** Edit details, for a customer with no phone (`contact:write`). */
    onAddPhone?: () => void;
}) {
    const { orgId, saved } = useCustomerSave();
    const id = useId();
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState(false);
    const marked = useRef(false);
    const text = draft.trim();
    const over = text.length > REPLY_MAX;
    const off = busy || !text || over;

    // Opening it: their messages are read. Once per visit to the tab.
    useEffect(() => {
        if (marked.current || thread.unread === 0) return;
        marked.current = true;
        void markThreadReadAction(contactId, orgId).then((res) => {
            if (res.ok) void saved();
        });
    }, [contactId, thread.unread, orgId, saved]);

    async function reply() {
        if (off) return;
        setBusy(true);
        const res = await replyAction(contactId, text, orgId).catch(() => ({
            ok: false as const,
            error: UNREACHED,
        }));
        if (!res.ok) {
            setBusy(false);
            return showError(res.error);
        }
        setDraft("");
        // The timeline reads again; the button stays busy until it shows.
        await saved();
        setBusy(false);
    }

    return (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section>
                <p className="mb-2.5 text-[12.5px] text-muted-foreground">
                    Everything said with and sent to {firstName}, each with
                    where it went. The team&apos;s notes are never shown to
                    them.
                </p>
                <MessagesTimeline
                    contactId={contactId}
                    firstName={firstName}
                    timeZone={timeZone}
                    now={now}
                    empty={emptyThreadText(
                        thread.signsIn,
                        firstName,
                        thread.channels,
                    )}
                />
                {thread.canReply ? (
                    <div className="mt-3.5 rounded-xl border border-border bg-card px-3.5 py-3">
                        <Field
                            holdsData
                            label={`Reply to ${firstName}`}
                            labelHidden
                            className="space-y-0"
                        >
                            <Textarea
                                id={`${id}-reply`}
                                rows={2}
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                onKeyDown={(e) => {
                                    if (
                                        e.key === "Enter" &&
                                        (e.metaKey || e.ctrlKey)
                                    ) {
                                        e.preventDefault();
                                        void reply();
                                    }
                                }}
                                aria-describedby={`${id}-note`}
                                placeholder={`Reply to ${firstName}…`}
                                className="w-full resize-y"
                            />
                        </Field>
                        <div className="mt-2 flex items-center gap-2">
                            <span
                                id={`${id}-note`}
                                data-ph-mask={thread.emailedTo ? "" : undefined}
                                className={cn(
                                    "flex-1 text-pretty text-[11.5px]",
                                    over
                                        ? "text-destructive-subtle-foreground"
                                        : "text-muted-foreground",
                                )}
                            >
                                {over
                                    ? `Over ${formatNumber(REPLY_MAX)} characters`
                                    : replyNote(
                                          thread.signsIn,
                                          firstName,
                                          thread.emailedTo,
                                      )}
                            </span>
                            <Button
                                size="sm"
                                disabled={off}
                                onClick={() => void reply()}
                                busy={busy}
                                busyLabel="Sending…"
                            >
                                Send reply
                            </Button>
                        </div>
                    </div>
                ) : thread.channels ? null : (
                    <ReadOnlyNote className="mt-3.5">
                        Your role can read messages but not answer them.
                    </ReadOnlyNote>
                )}
            </section>
            {canSeeConsents ? (
                <ConsentPanel
                    contactId={contactId}
                    firstName={firstName}
                    timeZone={timeZone}
                    now={now}
                    onAddPhone={onAddPhone}
                    whatsAppOn={whatsAppOn}
                />
            ) : null}
        </div>
    );
}

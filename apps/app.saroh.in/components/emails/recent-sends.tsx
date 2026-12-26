"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { FailedState, LoadingState } from "@saroh/ui/data-state";
import { EmptyState } from "@saroh/ui/empty-state";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { useId, useState } from "react";

import { ViewerDate } from "@/components/shared/dates/viewer-date";
import type { EmailSend } from "@/lib/emails/queries";
import {
    isStuck,
    noSendsNote,
    sendWords,
    STUCK_REASON,
} from "@/lib/emails/send-words";
import { useEmailSends } from "@/lib/emails/use-emails";

/**
 * One email's Recent sends (Emails › one email): when, to whom, which
 * message, and what became of it, newest first, the last 90 days, a page
 * at a time behind Show more. An email switched off, or a business with no
 * email service, writes nothing here, so the note above says why.
 */
export function RecentSends({
    emailKey,
    switchedOff,
    connected,
}: {
    emailKey: string;
    switchedOff: boolean;
    connected: boolean;
}) {
    const id = useId();
    // Each "Show more" adds the page after the last one shown.
    const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
    const note = noSendsNote(switchedOff, connected);
    return (
        <section aria-labelledby={id} className="flex flex-col gap-2">
            <h3 id={id} data-ph-unmask="" className="text-[15px] font-semibold">
                Recent sends
            </h3>
            {note ? (
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    {note}
                </p>
            ) : null}
            {/* The card only once there are sends: an empty read is one line, no box (product states). */}
            <div className="divide-y divide-border overflow-hidden rounded-xl has-[li]:border has-[li]:border-border has-[li]:bg-card">
                {cursors.map((cursor, i) => (
                    <SendsPage
                        key={cursor ?? "first"}
                        emailKey={emailKey}
                        cursor={cursor}
                        first={i === 0}
                        last={i === cursors.length - 1}
                        onMore={(next) => setCursors((c) => [...c, next])}
                    />
                ))}
            </div>
        </section>
    );
}

function SendsPage({
    emailKey,
    cursor,
    first,
    last,
    onMore,
}: {
    emailKey: string;
    cursor: string | undefined;
    first: boolean;
    last: boolean;
    onMore: (next: string) => void;
}) {
    const page = useEmailSends(emailKey, cursor);
    if (page.isError && !page.data) {
        return (
            <FailedState
                data-ph-unmask=""
                size="inline"
                title={couldntLoad(first ? "the sends" : "more sends")}
                onRetry={() => void page.refetch()}
                retrying={page.isFetching}
            />
        );
    }
    if (!page.data) {
        return (
            <LoadingState
                className="p-4"
                rows={first ? 3 : 1}
                label="Loading sends"
            />
        );
    }
    const { sends, next } = page.data;
    if (first && sends.length === 0) {
        return (
            <EmptyState
                size="inline"
                title="No sends in the last 90 days"
                description="Each time this email goes to a customer, it shows here."
            />
        );
    }
    return (
        <>
            <ul className="divide-y divide-border">
                {sends.map((s) => (
                    <SendItem key={s.id} send={s} />
                ))}
            </ul>
            {last && next ? (
                <div className="px-4 py-2">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onMore(next)}
                    >
                        Show more
                    </Button>
                </div>
            ) : null}
        </>
    );
}

/** One send: who, when and which, then its state and why. */
export function SendItem({ send }: { send: EmailSend }) {
    const words = sendWords(send.status, send.at);
    const reason = isStuck(send.status, send.at) ? STUCK_REASON : send.reason;
    return (
        <li className="flex flex-col gap-1 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                    data-ph-mask=""
                    className="min-w-0 truncate text-sm font-medium"
                >
                    {send.to}
                </span>
                <Badge variant={words.variant}>{words.label}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
                {send.message ? `${send.message} · ` : null}
                <ViewerDate iso={send.at} variant="recent" />
            </p>
            {reason ? (
                <p data-ph-unmask="" className="text-xs text-muted-foreground">
                    {reason}
                </p>
            ) : null}
        </li>
    );
}

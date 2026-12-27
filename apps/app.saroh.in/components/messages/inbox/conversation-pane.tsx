"use client";

import { Button } from "@saroh/ui/button";
import { FailedState } from "@saroh/ui/data-state";
import { IconButton } from "@saroh/ui/icon-button";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { cn } from "@saroh/ui/lib/utils";
import { Notice } from "@saroh/ui/notice";
import { OptionSelect } from "@saroh/ui/option-select";
import { Skeleton } from "@saroh/ui/skeleton";
import { showError } from "@saroh/ui/toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { WhoIsThisButton } from "@/components/messages/who-is-this";
import { useBusinessZone } from "@/components/shared/dates/business-zone";
import { runAction } from "@/lib/api/run-action";
import { formatDate, formatTime } from "@/lib/format/datetime";
import type { Conversation, InboxMessage, Person } from "@/lib/messages/inbox";
import {
    CHAT_POLL_MS,
    messageWords,
    sendState,
    windowLeft,
} from "@/lib/messages/inbox";
import {
    markInboxRead,
    updateInboxConversation,
} from "@/lib/messages/inbox-actions";
import { conversationRead, inboxKeys } from "@/lib/messages/queries";
import { useOrgId } from "@/lib/query/org";

import { Composer } from "./composer";

const NOBODY = "__nobody__";

/** After a write in the inbox: the list and the open chat read again. */
export function useInboxChanged(): () => Promise<void> {
    const qc = useQueryClient();
    const orgId = useOrgId();
    return useCallback(
        () => qc.invalidateQueries({ queryKey: inboxKeys(orgId) }),
        [qc, orgId],
    );
}

/**
 * One WhatsApp or website chat conversation (WA2, WA13): who it is (and "Who is this?" for a
 * number Saroh couldn't place, WA17), who has it and Done, the messages
 * with notes set apart, the reply window, and the composer. Opening it
 * marks it read, here and at WhatsApp.
 */
export function ConversationPane({
    id,
    team,
    unread,
    onBack,
}: {
    id: string;
    team: Person[];
    unread: boolean;
    onBack: () => void;
}) {
    const orgId = useOrgId();
    const read = useQuery({
        ...conversationRead.options(orgId, { id }),
        refetchInterval: CHAT_POLL_MS,
    });
    const changed = useInboxChanged();
    const marked = useRef(false);

    useEffect(() => {
        if (!unread || marked.current) return;
        marked.current = true;
        void markInboxRead(id, orgId).then((res) => {
            if (res.ok) void changed();
        });
    }, [id, unread, orgId, changed]);

    if (read.isError && !read.data) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("this conversation")}
                onRetry={() => void read.refetch()}
                retrying={read.isFetching}
            />
        );
    }
    if (!read.data) {
        return (
            <div className="flex flex-col gap-3" aria-busy="true">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-40 w-full" />
            </div>
        );
    }
    return <Chat c={read.data} team={team} onBack={onBack} changed={changed} />;
}

function Chat({
    c,
    team,
    onBack,
    changed,
}: {
    c: Conversation;
    team: Person[];
    onBack: () => void;
    changed: () => Promise<void>;
}) {
    const orgId = useOrgId();
    const zone = useBusinessZone();
    const [busy, setBusy] = useState(false);
    const now = new Date();
    const webchat = c.channel === "WEBCHAT";
    // A no is honoured inside the 24 hours too (the API refuses any send).
    const stopped = c.consent === "REVOKED";
    const left = windowLeft(c.windowClosesAt, now);
    const firstName = c.name.split(/\s+/)[0] ?? c.name;

    async function update(input: {
        assigneeUserId?: string | null;
        status?: "OPEN" | "DONE";
    }) {
        const res = await runAction(
            () => updateInboxConversation(c.id, input, orgId),
            { setBusy },
        );
        if (!res) return;
        if (!res.ok) return showError(res.error);
        await changed();
    }

    // Someone who left the team still shows as who has it.
    const people =
        c.assignee && !team.some((p) => p.userId === c.assignee?.userId)
            ? [...team, c.assignee]
            : team;

    return (
        <div className="flex min-w-0 flex-col rounded-lg border border-border bg-card">
            <header className="flex min-w-0 flex-wrap items-center gap-2 border-b border-border px-4 py-3">
                <IconButton
                    label="Back to conversations"
                    icon={<ArrowLeft />}
                    className="min-[1100px]:hidden"
                    onClick={onBack}
                />
                <div className="min-w-0 flex-1">
                    <h2
                        data-ph-mask=""
                        className="truncate text-base font-semibold"
                    >
                        {c.name}
                    </h2>
                    <p
                        data-ph-mask=""
                        className="text-[12.5px] text-muted-foreground"
                    >
                        {[
                            webchat ? "Website chat" : "WhatsApp",
                            c.phone,
                            c.email,
                        ]
                            .filter(Boolean)
                            .join(" · ")}
                    </p>
                </div>
                {/* WA17 (U8): a number Saroh couldn't place is linked by the team. */}
                {!c.contactId && c.canWrite ? (
                    <WhoIsThisButton
                        conversationId={c.id}
                        onLinked={() => void changed()}
                    />
                ) : null}
                {c.canWrite ? (
                    <>
                        <OptionSelect<string>
                            aria-label="Assigned to"
                            size="sm"
                            disabled={busy}
                            value={c.assignee?.userId ?? NOBODY}
                            onValueChange={(v) =>
                                void update({
                                    assigneeUserId: v === NOBODY ? null : v,
                                })
                            }
                            options={[
                                { value: NOBODY, label: "Not assigned" },
                                ...people.map((p) => ({
                                    value: p.userId,
                                    label: p.name,
                                })),
                            ]}
                        />
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                                void update({
                                    status:
                                        c.status === "DONE" ? "OPEN" : "DONE",
                                })
                            }
                        >
                            {c.status === "DONE" ? "Reopen" : "Mark done"}
                        </Button>
                    </>
                ) : null}
            </header>
            <Messages c={c} zone={zone} firstName={firstName} />
            <div className="flex flex-col gap-3 border-t border-border px-4 py-3">
                {webchat ? null : stopped ? (
                    <Notice tone="neutral">
                        <span data-ph-unmask="">
                            <b className="font-semibold">{firstName}</b> asked
                            for no WhatsApp messages from you, so nothing can go
                            to them here. Notes for your team still work. If
                            they change their mind, turn WhatsApp back on in
                            their customer page.
                        </span>
                    </Notice>
                ) : left ? (
                    <p
                        data-ph-unmask=""
                        className="text-[12.5px] text-muted-foreground"
                    >
                        Window open · reply freely for{" "}
                        <b className="font-semibold text-foreground">{left}</b>.
                        After that, start again with an approved template.
                    </p>
                ) : (
                    <Notice tone="neutral">
                        <span data-ph-unmask="">
                            Window closed.{" "}
                            <b className="font-semibold">{firstName}</b>{" "}
                            hasn&apos;t written in 24 hours, so WhatsApp only
                            lets you start again with an approved template. When
                            they reply, you can write freely.
                            {c.consent !== "GRANTED"
                                ? " They haven't said yes to WhatsApp messages from you, so a template can't go until they write."
                                : ""}
                        </span>
                    </Notice>
                )}
                {c.canWrite ? (
                    <Composer
                        conversation={c}
                        windowOpen={webchat || (left !== null && !stopped)}
                        templates={!webchat && !stopped}
                        firstName={firstName}
                        onSent={changed}
                    />
                ) : (
                    <p
                        data-ph-unmask=""
                        className="text-[12.5px] text-muted-foreground"
                    >
                        You can read these messages. Replying is for those your
                        business lets answer.
                    </p>
                )}
            </div>
        </div>
    );
}

function Messages({
    c,
    zone,
    firstName,
}: {
    c: Conversation;
    zone: string;
    firstName: string;
}) {
    const end = useRef<HTMLLIElement>(null);
    const last = c.messages.at(-1)?.id;
    useEffect(() => {
        end.current?.scrollIntoView({ block: "nearest" });
    }, [last]);

    const days = c.messages.map((m) => formatDate(m.at, zone));
    return (
        <ol
            aria-label={`Messages with ${firstName}`}
            className="m-0 flex max-h-[60vh] min-h-48 list-none flex-col gap-2.5 overflow-y-auto p-4"
        >
            {c.earlier ? (
                <li
                    data-ph-unmask=""
                    className="text-center text-[12px] text-muted-foreground"
                >
                    Older messages aren&apos;t shown.
                </li>
            ) : null}
            {c.messages.map((m, i) => (
                <MessageItem
                    key={m.id}
                    m={m}
                    day={i === 0 || days[i - 1] !== days[i] ? days[i] : null}
                    zone={zone}
                    firstName={firstName}
                />
            ))}
            <li ref={end} aria-hidden />
        </ol>
    );
}

function MessageItem({
    m,
    day,
    zone,
    firstName,
}: {
    m: InboxMessage;
    day: string | null;
    zone: string;
    firstName: string;
}) {
    const theirs = m.direction === "IN";
    const note = m.direction === "NOTE";
    const who = theirs
        ? firstName
        : m.mine
          ? "You"
          : (m.by ??
            (m.source === "INBOX" ? "The team" : "Sent automatically"));
    return (
        <>
            {day ? (
                <li className="self-center rounded-full bg-muted px-2.5 py-0.5 text-[11.5px] text-muted-foreground">
                    {day}
                </li>
            ) : null}
            <li
                className={cn(
                    "flex flex-col",
                    theirs ? "items-start" : "items-end",
                )}
            >
                <div
                    data-ph-mask=""
                    className={cn(
                        "max-w-[80%] whitespace-pre-line break-words rounded-xl px-3.5 py-2.5 text-[13.5px] leading-[1.5] text-foreground",
                        theirs &&
                            "rounded-bl-[4px] border border-border bg-card",
                        note &&
                            "rounded-br-[4px] border border-dashed border-border bg-background",
                        !theirs && !note && "rounded-br-[4px] bg-muted",
                    )}
                >
                    {note ? (
                        <span className="mb-1 block text-[11.5px] font-medium text-muted-foreground">
                            Note · only your team sees this
                        </span>
                    ) : null}
                    {m.kind === "TEMPLATE" ? (
                        <span className="mb-1 block text-[11.5px] font-medium text-muted-foreground">
                            Template
                            {m.template
                                ? ` · ${m.template.replace(/_/g, " ")}`
                                : ""}
                        </span>
                    ) : null}
                    {m.media?.mimeType?.startsWith("image/") ? (
                        // eslint-disable-next-line @next/next/no-img-element -- a private file streamed through the app, never optimised or cached
                        <img
                            src={`/api/messages/media/${encodeURIComponent(m.id)}`}
                            alt={m.body ?? `Photo from ${firstName}`}
                            className="mb-1 max-h-64 rounded-md"
                        />
                    ) : m.media ? (
                        <a
                            className="underline"
                            href={`/api/messages/media/${encodeURIComponent(m.id)}`}
                        >
                            {m.media.filename ??
                                `Open the ${messageWords({ body: null, kind: m.kind }).toLowerCase()}`}
                        </a>
                    ) : null}
                    {m.media && !m.body ? null : messageWords(m)}
                </div>
                <div className="mt-1 text-[11.5px] text-muted-foreground">
                    {who} · {formatTime(m.at, zone)}
                    {m.direction === "OUT"
                        ? ` · ${sendState(m.status, m.errorCode)}`
                        : ""}
                </div>
            </li>
        </>
    );
}

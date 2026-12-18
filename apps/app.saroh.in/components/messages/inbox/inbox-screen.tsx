"use client";

import { ChipGroup } from "@saroh/ui/choice-group";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { cn } from "@saroh/ui/lib/utils";
import { OptionSelect } from "@saroh/ui/option-select";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";

import { PageLoading } from "@/components/shared/page/page-loading";
import { formatRelative } from "@/lib/format/datetime";
import type { InboxPage, InboxRow } from "@/lib/messages/inbox";
import { LIST_POLL_MS, previewWords, rowKey } from "@/lib/messages/inbox";
import type { InboxAsk } from "@/lib/messages/queries";
import { inboxListRead } from "@/lib/messages/queries";
import { useMessagesChannels } from "@/lib/messages/use-channels";
import { useOrgId } from "@/lib/query/org";

import { ConversationPane } from "./conversation-pane";
import { GettingStarted } from "./getting-started";
import { SiteThreadPane } from "./site-thread-pane";

type View = "open" | "mine" | "unassigned" | "done";
type Channel = "any" | "WHATSAPP" | "WEBCHAT" | "SITE";

const KIND_LABEL: Record<InboxRow["kind"], string> = {
    WHATSAPP: "WhatsApp",
    WEBCHAT: "Website chat",
    SITE: "Your website",
};

const ASK: Record<View, Pick<InboxAsk, "view" | "status">> = {
    open: {},
    mine: { view: "mine" },
    unassigned: { view: "unassigned" },
    done: { status: "DONE" },
};

/**
 * Messages › Inbox (WA2, DEC-306): every WhatsApp conversation and every
 * customer's site-account thread in one list, newest first, beside the
 * open chat at the desk; on a phone the list, then the chat on its own.
 * Read every 10 seconds while the tab is in front; the open chat every 5.
 * The open chat is in the address (`?chat=`), so a link or Back keeps it.
 */
export function InboxScreen() {
    const [view, setView] = useState<View>("open");
    const [channel, setChannel] = useState<Channel>("any");
    const webchat = !!useMessagesChannels().data?.webchat;
    const ask: InboxAsk = {
        ...ASK[view],
        ...(channel === "any" ? {} : { channel }),
    };
    const list = useQuery({
        ...inboxListRead.options(useOrgId(), ask),
        refetchInterval: LIST_POLL_MS,
    });
    const params = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const open = params.get("chat");
    const choose = useCallback(
        (key: string | null) => {
            const next = new URLSearchParams(params.toString());
            if (key) next.set("chat", key);
            else next.delete("chat");
            const q = next.toString();
            router.replace(q ? `${pathname}?${q}` : pathname, {
                scroll: false,
            });
        },
        [params, router, pathname],
    );

    if (list.isError && !list.data) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your messages")}
                onRetry={() => void list.refetch()}
                retrying={list.isFetching}
            />
        );
    }
    if (!list.data) {
        return (
            <PageLoading
                shape="rows"
                width="full"
                bare
                rows={6}
                label="Loading your messages"
            />
        );
    }
    const page = list.data;
    const firstVisit =
        view === "open" && channel === "any" && page.rows.length === 0;
    // No number yet: the way from connecting to a first message.
    if (firstVisit && !page.connected)
        return <GettingStarted connected={false} />;
    const row = page.rows.find((r) => rowKey(r) === open) ?? null;
    // Only a chat that opens hides the list on a phone; a stale ?chat= keeps it.
    const opened =
        (row?.kind === "SITE" && !!row.contactId) ||
        (!!open && /^(WHATSAPP|WEBCHAT):/.test(open));

    return (
        <div className="grid min-w-0 gap-4 min-[1100px]:grid-cols-[320px_minmax(0,1fr)]">
            <section
                aria-label="Conversations"
                className={cn(
                    "flex min-w-0 flex-col gap-3",
                    opened ? "max-[1099px]:hidden" : null,
                )}
            >
                <ChipGroup<View>
                    label="Show"
                    value={view}
                    onChange={setView}
                    choices={[
                        { value: "open", label: "All open" },
                        { value: "mine", label: "Mine" },
                        { value: "unassigned", label: "Not assigned" },
                        { value: "done", label: "Done" },
                    ]}
                />
                <OptionSelect<Channel>
                    aria-label="Channel"
                    size="sm"
                    value={channel}
                    onValueChange={setChannel}
                    options={[
                        { value: "any", label: "Every channel" },
                        { value: "WHATSAPP", label: "WhatsApp" },
                        ...(webchat
                            ? [
                                  {
                                      value: "WEBCHAT" as const,
                                      label: "Website chat",
                                  },
                              ]
                            : []),
                        { value: "SITE", label: "Your website" },
                    ]}
                />
                {page.rows.length === 0 ? (
                    <EmptyState
                        data-ph-unmask=""
                        size="panel"
                        title={
                            view === "done"
                                ? "Nothing marked done"
                                : "Nothing here"
                        }
                        description="Conversations that match show here."
                    />
                ) : (
                    <RowList page={page} open={open} onOpen={choose} />
                )}
            </section>
            <section
                aria-label="Conversation"
                className={cn(
                    "min-w-0",
                    opened || firstVisit ? null : "max-[1099px]:hidden",
                )}
            >
                {row?.kind === "SITE" && row.contactId ? (
                    <SiteThreadPane
                        key={row.id}
                        row={row}
                        contactId={row.contactId}
                        onBack={() => choose(null)}
                    />
                ) : opened && open ? (
                    <ConversationPane
                        key={open}
                        id={open.slice(open.indexOf(":") + 1)}
                        team={page.team}
                        unread={row?.unread ?? false}
                        onBack={() => choose(null)}
                    />
                ) : firstVisit ? (
                    // Connected, nothing open yet: the next steps, not a blank pane.
                    <GettingStarted connected />
                ) : (
                    <EmptyState
                        data-ph-unmask=""
                        size="panel"
                        title="Pick a conversation"
                        description="Its messages show here, with the reply box."
                    />
                )}
            </section>
        </div>
    );
}

function RowList({
    page,
    open,
    onOpen,
}: {
    page: InboxPage;
    open: string | null;
    onOpen: (key: string) => void;
}) {
    return (
        <ul className="m-0 flex list-none flex-col divide-y divide-border rounded-lg border border-border bg-card p-0">
            {page.rows.map((r) => (
                <li key={rowKey(r)}>
                    <Row row={r} on={rowKey(r) === open} onOpen={onOpen} />
                </li>
            ))}
        </ul>
    );
}

function Row({
    row,
    on,
    onOpen,
}: {
    row: InboxRow;
    on: boolean;
    onOpen: (key: string) => void;
}) {
    return (
        <button
            type="button"
            aria-current={on ? "true" : undefined}
            onClick={() => onOpen(rowKey(row))}
            className={cn(
                "flex w-full min-w-0 items-start gap-3 px-3.5 py-3 text-left transition-colors duration-fast ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:min-h-11",
                on ? "bg-muted" : null,
            )}
        >
            <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground"
            >
                {row.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex min-w-0 items-baseline gap-2">
                    <span
                        data-ph-mask=""
                        className={cn(
                            "min-w-0 flex-1 truncate text-sm",
                            row.unread ? "font-semibold" : "font-medium",
                        )}
                    >
                        {row.name}
                    </span>
                    <span className="shrink-0 text-[11.5px] text-muted-foreground">
                        {formatRelative(new Date(row.lastMessageAt))}
                    </span>
                </span>
                <span
                    data-ph-mask=""
                    className="truncate text-[13px] text-muted-foreground"
                >
                    {previewWords(row.preview)}
                </span>
                <span className="text-[11.5px] text-muted-foreground">
                    {KIND_LABEL[row.kind]}
                    {row.assignee ? ` · ${row.assignee.name}` : ""}
                    {row.kind === "WHATSAPP" && !row.windowClosesAt
                        ? " · Window closed"
                        : ""}
                </span>
            </span>
            {row.unread ? (
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-foreground">
                    <span data-ph-unmask="" className="sr-only">
                        Unread
                    </span>
                </span>
            ) : null}
        </button>
    );
}

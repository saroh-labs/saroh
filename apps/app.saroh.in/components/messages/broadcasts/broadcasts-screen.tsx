"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { ChipGroup } from "@saroh/ui/choice-group";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { absentText } from "@saroh/ui/lib/absent";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { cn } from "@saroh/ui/lib/utils";
import { ListTable, ListTableHead, listTable } from "@saroh/ui/list-table";
import { Plus } from "lucide-react";
import { useState } from "react";

import { ConnectWhatsAppFirst } from "@/components/messages/templates/templates-screen";
import { PageLoading } from "@/components/shared/page/page-loading";
import type {
    BroadcastRow,
    BroadcastsView,
} from "@/lib/messages-broadcasts/queries";
import { useBroadcasts } from "@/lib/messages-broadcasts/use-broadcasts";
import { shortDate, statusWords } from "@/lib/messages-broadcasts/words";

type Filter = "sent" | "scheduled" | "drafts";

const inFilter = (b: BroadcastRow, f: Filter) =>
    f === "drafts"
        ? b.status === "DRAFT"
        : f === "scheduled"
          ? b.status === "SCHEDULED"
          : b.status === "SENDING" ||
            b.status === "DONE" ||
            b.status === "CANCELLED";

const COLUMNS =
    "min-[900px]:grid min-[900px]:grid-cols-[minmax(0,1.6fr)_repeat(6,minmax(0,0.6fr))] min-[900px]:gap-3";

/**
 * Messages › Broadcasts (WA4, U6): every broadcast with what happened to
 * it (sent, delivered, read, replied), drafts and scheduled ones apart.
 */
export function BroadcastsScreen() {
    const list = useBroadcasts();
    if (list.data) return <BroadcastsList view={list.data} />;
    if (list.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your broadcasts")}
                onRetry={() => void list.refetch()}
                retrying={list.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="rows"
            width="full"
            bare
            rows={5}
            label="Loading your broadcasts"
        />
    );
}

function BroadcastsList({ view }: { view: BroadcastsView }) {
    const [filter, setFilter] = useState<Filter>("sent");
    if (!view.channel)
        return (
            <ConnectWhatsAppFirst description="Broadcasts go from your WhatsApp number. Connect it, get a template approved, then send it to the customers who said yes." />
        );
    const count = (f: Filter) =>
        view.broadcasts.filter((b) => inFilter(b, f)).length;
    const shown = view.broadcasts.filter((b) => inFilter(b, filter));

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <p
                data-ph-unmask=""
                className="max-w-prose text-sm text-muted-foreground"
            >
                Offers and news to people who said yes. Replies come into
                Messages, and a STOP stops offers only.
            </p>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
                <ChipGroup<Filter>
                    label="Show"
                    value={filter}
                    onChange={setFilter}
                    choices={[
                        { value: "sent", label: `Sent ${count("sent")}` },
                        {
                            value: "scheduled",
                            label: `Scheduled ${count("scheduled")}`,
                        },
                        { value: "drafts", label: `Drafts ${count("drafts")}` },
                    ]}
                />
                <span className="flex-1" />
                {view.canChange ? (
                    <Button asChild>
                        <IntentLink href="/messages/broadcasts/new">
                            <Plus aria-hidden />
                            New broadcast
                        </IntentLink>
                    </Button>
                ) : null}
            </div>

            {view.broadcasts.length === 0 ? (
                <EmptyState
                    data-ph-unmask=""
                    size="inline"
                    title="No broadcasts yet"
                    description="A broadcast sends one approved message to the customers who said yes to WhatsApp."
                />
            ) : shown.length === 0 ? (
                <EmptyState
                    data-ph-unmask=""
                    size="inline"
                    title={
                        filter === "drafts"
                            ? "No drafts"
                            : filter === "scheduled"
                              ? "Nothing scheduled"
                              : "Nothing sent yet"
                    }
                />
            ) : (
                <ListTable>
                    <ListTableHead
                        className={cn("hidden", COLUMNS, "min-[900px]:grid")}
                    >
                        <span data-ph-unmask="">Broadcast</span>
                        <span data-ph-unmask="">Sent</span>
                        <span data-ph-unmask="" className="text-right">
                            Sent to
                        </span>
                        <span data-ph-unmask="" className="text-right">
                            Delivered
                        </span>
                        <span data-ph-unmask="" className="text-right">
                            Read
                        </span>
                        <span data-ph-unmask="" className="text-right">
                            Replied
                        </span>
                        <span data-ph-unmask="" className="text-right">
                            Failed
                        </span>
                    </ListTableHead>
                    <ul>
                        {shown.map((b) => (
                            <li key={b.id} className={listTable.rule}>
                                <IntentLink
                                    href={`/messages/broadcasts/${b.id}`}
                                    className={cn(
                                        listTable.rowInner,
                                        "block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    )}
                                >
                                    <BroadcastLine b={b} />
                                </IntentLink>
                            </li>
                        ))}
                    </ul>
                </ListTable>
            )}
        </div>
    );
}

function BroadcastLine({ b }: { b: BroadcastRow }) {
    const status = statusWords(b.status);
    const when = b.scheduledAt ?? b.createdAt;
    const figures = [
        b.stats.sent,
        b.stats.delivered,
        b.stats.read,
        b.stats.replied,
        b.stats.failed,
    ];
    return (
        <div className={cn("flex flex-col gap-1", COLUMNS, "items-center")}>
            <div className="min-w-0">
                <p className="flex items-center gap-2 truncate text-sm font-semibold">
                    <span className="truncate">{b.name}</span>
                    {b.status !== "DONE" ? (
                        <Badge variant={status.tone} size="sm" dot>
                            {status.label}
                        </Badge>
                    ) : null}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                    {b.audience.label}
                    <span className="min-[900px]:hidden">
                        {" · "}
                        {shortDate(when)} · {b.stats.sent} sent · {b.stats.read}{" "}
                        read · {b.stats.replied} replied
                    </span>
                </p>
            </div>
            <span className="hidden text-sm tabular-nums text-muted-foreground min-[900px]:block">
                {b.status === "DRAFT" ? absentText() : shortDate(when)}
            </span>
            {figures.map((n, i) => (
                <span
                    key={i}
                    className="hidden text-right text-sm tabular-nums min-[900px]:block"
                >
                    {b.status === "DRAFT" || b.status === "SCHEDULED"
                        ? absentText()
                        : n}
                </span>
            ))}
        </div>
    );
}

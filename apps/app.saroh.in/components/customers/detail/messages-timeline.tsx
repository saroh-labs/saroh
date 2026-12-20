"use client";

import { Button } from "@saroh/ui/button";
import { ChipGroup } from "@saroh/ui/choice-group";
import { FailedState } from "@saroh/ui/data-state";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { cn } from "@saroh/ui/lib/utils";
import { Skeleton } from "@saroh/ui/skeleton";
import { useState } from "react";

import type {
    TimelineChannel,
    TimelineItem,
} from "@/lib/customer-workspace/timeline";
import {
    CHANNEL_NAMES,
    channelChips,
    itemFrom,
    statusWords,
} from "@/lib/customer-workspace/timeline";
import { useCustomerMessages } from "@/lib/customers/use-customers";
import { formatDate, formatTime } from "@/lib/format/datetime";

import { Empty } from "./parts";

interface Props {
    contactId: string;
    firstName: string;
    timeZone: string;
    now: Date;
    /** What the tab says when nobody has written yet. */
    empty: string;
}

/**
 * A customer's messages on every channel (WA14), oldest at the top like a
 * chat, with "Show older" loading the page before. Each message says where
 * it was ("via WhatsApp"); the chips show one channel, and appear only when
 * there is more than one.
 */
export function MessagesTimeline(props: Props) {
    const [channel, setChannel] = useState<TimelineChannel | undefined>();
    // The chips come from the newest page of everything, read anyway.
    const all = useCustomerMessages({ customerId: props.contactId });
    const chips = channelChips(all.data?.items ?? []);

    return (
        <div>
            {chips.length > 1 ? (
                <ChipGroup<TimelineChannel | "ALL">
                    label="Show messages from"
                    className="mb-3"
                    value={channel ?? "ALL"}
                    onChange={(v) => setChannel(v === "ALL" ? undefined : v)}
                    choices={[
                        { value: "ALL", label: "All" },
                        ...chips.map((c) => ({
                            value: c,
                            label: CHANNEL_NAMES[c],
                        })),
                    ]}
                />
            ) : null}
            <Pages key={channel ?? "all"} {...props} channel={channel} />
        </div>
    );
}

function Pages({ channel, ...props }: Props & { channel?: TimelineChannel }) {
    // `undefined` first: the newest page; each later one is the one before.
    const [befores, setBefores] = useState<(string | undefined)[]>([undefined]);
    return (
        <ol
            aria-label={`Messages with ${props.firstName}`}
            className="m-0 flex list-none flex-col-reverse gap-2.5 p-0"
        >
            {befores.map((before, i) => (
                <Page
                    key={before ?? "newest"}
                    {...props}
                    channel={channel}
                    before={before}
                    last={i === befores.length - 1}
                    onOlder={(next) => setBefores((b) => [...b, next])}
                />
            ))}
        </ol>
    );
}

function Page({
    contactId,
    firstName,
    timeZone,
    now,
    empty,
    channel,
    before,
    last,
    onOlder,
}: Props & {
    channel?: TimelineChannel;
    before?: string;
    last: boolean;
    onOlder: (next: string) => void;
}) {
    const read = useCustomerMessages({
        customerId: contactId,
        ...(before ? { before } : {}),
        ...(channel ? { channel } : {}),
    });
    const page = read.data;
    const next = page?.next;

    if (!page) {
        return (
            <li className="list-none">
                {read.isError ? (
                    <FailedState
                        size="inline"
                        title={couldntLoad("their messages")}
                        onRetry={() => void read.refetch()}
                        retrying={read.isFetching}
                    />
                ) : (
                    <div
                        className="flex flex-col gap-2"
                        aria-label="Loading their messages"
                    >
                        <Skeleton className="h-12 w-3/4" />
                        <Skeleton className="ml-auto h-12 w-2/3" />
                    </div>
                )}
            </li>
        );
    }
    if (!before && page.items.length === 0) {
        return (
            <li className="list-none">
                <Empty data-ph-mask="">{empty}</Empty>
            </li>
        );
    }
    return (
        <>
            {page.items.map((m) => (
                <Message
                    key={`${m.source}:${m.id}`}
                    m={m}
                    firstName={firstName}
                    timeZone={timeZone}
                    now={now}
                />
            ))}
            {last && next ? (
                <li className="flex list-none justify-center">
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onOlder(next)}
                    >
                        Show older
                    </Button>
                </li>
            ) : null}
        </>
    );
}

function Message({
    m,
    firstName,
    timeZone,
    now,
}: {
    m: TimelineItem;
    firstName: string;
    timeZone: string;
    now: Date;
}) {
    const theirs = m.direction === "IN";
    const note = m.direction === "NOTE";
    const status = statusWords(m, now);
    const text = m.body ?? m.subject ?? m.template ?? "";
    return (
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
                    theirs
                        ? "rounded-bl-[4px] border border-border bg-card"
                        : note
                          ? "rounded-br-[4px] border border-dashed border-border bg-card"
                          : "rounded-br-[4px] bg-muted",
                )}
            >
                <span className="mb-0.5 block text-[11px] font-medium text-muted-foreground">
                    via {CHANNEL_NAMES[m.channel]}
                    {m.template && m.channel !== "EMAIL"
                        ? ` · ${m.template}`
                        : ""}
                </span>
                {m.channel === "EMAIL" ? (
                    <b className="font-medium">{m.subject ?? "An email"}</b>
                ) : (
                    text
                )}
            </div>
            <div className="mt-1 text-[11.5px] text-muted-foreground">
                {itemFrom(m, firstName)} ·{" "}
                <span className="whitespace-nowrap">
                    {formatDate(m.at, timeZone, { now })},{" "}
                    {formatTime(m.at, timeZone)}
                </span>
                {status ? ` · ${status}` : ""}
            </div>
        </li>
    );
}

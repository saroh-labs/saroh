"use client";

import { Button } from "@saroh/ui/button";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { IconButton } from "@saroh/ui/icon-button";
import { IntentLink } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Skeleton } from "@saroh/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { MessagesTab } from "@/components/customers/detail/messages-tab";
import { useBusinessZone } from "@/components/shared/dates/business-zone";
import type { InboxRow } from "@/lib/messages/inbox";
import { CHAT_POLL_MS } from "@/lib/messages/inbox";
import { siteThreadRead } from "@/lib/messages/queries";
import { useOrgId } from "@/lib/query/org";

/**
 * A customer's thread from their account on the business's site, in the
 * inbox (WA2): the same thread and reply box Customer Detail shows (A13),
 * read through its route, never a copy.
 */
export function SiteThreadPane({
    row,
    contactId,
    onBack,
}: {
    row: InboxRow;
    contactId: string;
    onBack: () => void;
}) {
    const zone = useBusinessZone();
    const read = useQuery({
        ...siteThreadRead.options(useOrgId(), { contactId: contactId }),
        refetchInterval: CHAT_POLL_MS,
    });
    const firstName = row.name.split(/\s+/)[0] ?? row.name;

    return (
        <div className="flex min-w-0 flex-col rounded-lg border border-border bg-card">
            <header className="flex min-w-0 items-center gap-2 border-b border-border px-4 py-3">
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
                        {row.name}
                    </h2>
                    <p
                        data-ph-unmask=""
                        className="text-[12.5px] text-muted-foreground"
                    >
                        Your website · their account
                    </p>
                </div>
                <Button asChild size="sm" variant="outline">
                    <IntentLink
                        href={`/contacts/${encodeURIComponent(contactId)}`}
                    >
                        Open customer
                    </IntentLink>
                </Button>
            </header>
            <div className="p-4">
                {read.isError && !read.data ? (
                    <FailedState
                        size="panel"
                        title={couldntLoad("these messages")}
                        onRetry={() => void read.refetch()}
                        retrying={read.isFetching}
                    />
                ) : read.data === undefined ? (
                    <Skeleton className="h-40 w-full" />
                ) : read.data === null ? (
                    <EmptyState
                        data-ph-unmask=""
                        size="panel"
                        title="These messages aren't available"
                        description="Customer accounts on your website are switched off, or you can't read them."
                    />
                ) : (
                    <MessagesTab
                        contactId={contactId}
                        thread={read.data}
                        firstName={firstName}
                        timeZone={zone}
                        now={new Date()}
                    />
                )}
            </div>
        </div>
    );
}

"use client";

import { FailedState, LoadingState } from "@saroh/ui/data-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";

import { ViewerDate } from "@/components/shared/dates/viewer-date";
import { stoppedLine } from "@/lib/emails/preview";
import type { EmailStops } from "@/lib/emails/queries";
import { useEmailStops } from "@/lib/emails/use-emails";

/** Why there is no switch back on for the merchant (DEC-305). */
export const ONLY_THEY_UNDO =
    "Only the customer can start these again, from the link in their email.";

/**
 * One email's "Stopped" (DEC-305): how many, then who and when, newest
 * first, read-only. Someone without customers' details sees the count.
 */
export function StoppedBy({
    emailKey,
    count,
}: {
    emailKey: string;
    count: number;
}) {
    const stops = useEmailStops(emailKey, count > 0);
    return (
        <div className="flex flex-col gap-2">
            <span>{stoppedLine(count)}</span>
            {count === 0 ? null : stops.isError && !stops.data ? (
                <FailedState
                    data-ph-unmask=""
                    size="inline"
                    title={couldntLoad("who stopped these")}
                    onRetry={() => void stops.refetch()}
                    retrying={stops.isFetching}
                />
            ) : !stops.data ? (
                <LoadingState rows={1} label="Loading who stopped these" />
            ) : (
                <StopsList stops={stops.data} />
            )}
        </div>
    );
}

export function StopsList({ stops }: { stops: EmailStops }) {
    if (stops.stops === null || stops.stops.length === 0) return null;
    return (
        <>
            <ul className="flex flex-col gap-1">
                {stops.stops.map((s, i) => (
                    <li
                        key={`${s.address}:${i}`}
                        className="flex flex-wrap items-baseline justify-between gap-x-3"
                    >
                        <span data-ph-mask="" className="min-w-0 truncate">
                            {s.name && s.contactId ? (
                                <IntentLink
                                    href={`/contacts/${encodeURIComponent(s.contactId)}`}
                                    className="font-medium hover:underline"
                                >
                                    {s.name}
                                </IntentLink>
                            ) : (
                                s.address
                            )}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            <ViewerDate iso={s.at} variant="recent" />
                        </span>
                    </li>
                ))}
            </ul>
            {stops.more > 0 ? (
                <p className="text-xs text-muted-foreground">
                    and {stops.more} more
                </p>
            ) : null}
            <p data-ph-unmask="" className="text-xs text-muted-foreground">
                {ONLY_THEY_UNDO}
            </p>
        </>
    );
}

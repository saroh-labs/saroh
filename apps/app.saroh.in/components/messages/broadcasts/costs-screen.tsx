"use client";

import { Card } from "@saroh/ui/card";
import { FailedState } from "@saroh/ui/data-state";
import { absentText } from "@saroh/ui/lib/absent";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Notice } from "@saroh/ui/notice";

import { PageLoading } from "@/components/shared/page/page-loading";
import { formatNumber } from "@/lib/format/money";
import type { CostsView } from "@/lib/messages-broadcasts/queries";
import { useCosts } from "@/lib/messages-broadcasts/use-broadcasts";
import { categoryCostWords, money } from "@/lib/messages-broadcasts/words";

/** Where the figures come from (WA7), the same for every business. */
const SOURCES: [string, string][] = [
    [
        "Currency is your WhatsApp account's,",
        "chosen when it was set up at Meta (it can't change).",
    ],
    [
        "Estimates use Meta's published rates",
        "for the kind of message (offer, update, sign-in) and each person's country, from the day Meta's new rates start.",
    ],
    [
        "Actuals come from Meta,",
        "as Meta reports them, never recalculated. Where Meta doesn't report a cost, this page says so instead of guessing.",
    ],
    [
        "Saroh adds nothing",
        "to Meta's charges today. Saroh's own line stays on every estimate so a future change is visible.",
    ],
    ["Where costs show:", "before every broadcast, and month to date here."],
];

/**
 * Messages › Costs (WA7, U6): what Meta charged this month, as Meta's
 * billing report has it, in the WhatsApp account's currency; and where
 * every figure comes from.
 */
export function CostsScreen() {
    const costs = useCosts();
    if (costs.data) return <Costs view={costs.data} />;
    if (costs.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your costs")}
                onRetry={() => void costs.refetch()}
                retrying={costs.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="rows"
            width="full"
            bare
            rows={4}
            label="Loading your costs"
        />
    );
}

function Costs({ view }: { view: CostsView }) {
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <p
                data-ph-unmask=""
                className="max-w-prose text-sm text-muted-foreground"
            >
                What Meta charges, before and after you send.
            </p>
            <Card className="flex flex-col gap-3 rounded-[11px] p-4">
                <div>
                    <p data-ph-unmask="" className="label">
                        After sending · actual, from Meta
                    </p>
                    <p className="text-sm text-muted-foreground">
                        This month, as Meta reports it
                        {view.currency ? ` · in ${view.currency}` : ""}
                    </p>
                </div>
                {view.available ? (
                    <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm tabular-nums">
                        {view.lines.map((l) => (
                            <div key={l.category} className="contents">
                                <dt className="text-muted-foreground">
                                    {categoryCostWords(l.category)} ·{" "}
                                    {formatNumber(l.volume)}
                                </dt>
                                <dd className="text-right">
                                    {money(l.cost, view.currency) ??
                                        absentText()}
                                </dd>
                            </div>
                        ))}
                        <dt data-ph-unmask="" className="font-semibold">
                            Total so far
                        </dt>
                        <dd className="text-right font-semibold">
                            {money(view.total, view.currency) ?? absentText()}
                        </dd>
                    </dl>
                ) : (
                    <Notice tone="info">
                        Meta hasn&apos;t reported a cost for your WhatsApp
                        account yet, so there is nothing to show. Saroh
                        doesn&apos;t guess.
                    </Notice>
                )}
                <p data-ph-unmask="" className="text-xs text-muted-foreground">
                    From Meta&apos;s billing report for your WhatsApp account,
                    updated through the day. Meta charges only delivered
                    messages, so the actual is usually a little under the
                    estimate.
                </p>
            </Card>
            <Card className="flex flex-col gap-2 rounded-[11px] p-4">
                <p data-ph-unmask="" className="label">
                    Where the numbers come from
                </p>
                <ol className="flex flex-col gap-2 text-sm">
                    {SOURCES.map(([lead, rest], i) => (
                        <li key={i} className="flex gap-2">
                            <span
                                aria-hidden
                                className="grid size-5 shrink-0 place-items-center rounded-full bg-muted text-xs tabular-nums"
                            >
                                {i + 1}
                            </span>
                            <span>
                                <span className="font-semibold">{lead}</span>{" "}
                                <span className="text-muted-foreground">
                                    {rest}
                                </span>
                            </span>
                        </li>
                    ))}
                </ol>
            </Card>
        </div>
    );
}

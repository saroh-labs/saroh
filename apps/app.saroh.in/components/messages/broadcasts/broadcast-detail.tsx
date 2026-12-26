"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { ConfirmDialog } from "@saroh/ui/confirm-dialog";
import { FailedState } from "@saroh/ui/data-state";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Notice } from "@saroh/ui/notice";
import { StatCard } from "@saroh/ui/stat-card";
import { showError, showSuccess } from "@saroh/ui/toast";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { PageLoading } from "@/components/shared/page/page-loading";
import { runAction } from "@/lib/api/run-action";
import { formatNumber } from "@/lib/format/money";
import type { BroadcastDetail as Detail } from "@/lib/messages-broadcasts/queries";
import {
    useBroadcast,
    useBroadcastsChanged,
} from "@/lib/messages-broadcasts/use-broadcasts";
import {
    dateTime,
    money,
    shortDate,
    skipWords,
    statusWords,
} from "@/lib/messages-broadcasts/words";
import {
    cancelBroadcast,
    deleteBroadcast,
} from "@/lib/messages/broadcast-actions";
import { useOrgId } from "@/lib/query/org";

import { BroadcastEditor } from "./broadcast-editor";

/**
 * One broadcast (WA4): a draft opens in the editor; a scheduled, sending
 * or sent one shows what happened — sent, delivered, read, replied — and
 * who was left out and why.
 */
export function BroadcastDetail({ id }: { id: string }) {
    const b = useBroadcast(id);
    if (b.data) {
        return b.data.status === "DRAFT" ? (
            <BroadcastEditor draft={b.data} />
        ) : (
            <Results b={b.data} />
        );
    }
    if (b.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("this broadcast")}
                onRetry={() => void b.refetch()}
                retrying={b.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="rows"
            width="full"
            bare
            rows={4}
            label="Loading the broadcast"
        />
    );
}

function Results({ b }: { b: Detail }) {
    const orgId = useOrgId();
    const router = useRouter();
    const changed = useBroadcastsChanged();
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const status = statusWords(b.status);
    const s = b.stats;
    const live = b.status === "SCHEDULED" || b.status === "SENDING";

    /** Waited for by the confirm, which shows a refusal itself. */
    async function stop() {
        const res = await cancelBroadcast(b.id, orgId);
        if (!res.ok) return res;
        await changed();
        showSuccess("Stopped. Nothing more goes out.");
        return res;
    }

    async function remove() {
        const res = await runAction(() => deleteBroadcast(b.id, orgId), {
            setBusy,
        });
        if (!res) return;
        if (!res.ok) return showError(res.error);
        await changed();
        router.push("/messages/broadcasts");
    }

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold">{b.name}</h2>
                <Badge variant={status.tone} size="sm" dot>
                    {status.label}
                </Badge>
                <span className="text-sm text-muted-foreground">
                    {b.audience.label} ·{" "}
                    {b.status === "SCHEDULED" && b.scheduledAt
                        ? `goes ${dateTime(b.scheduledAt)}`
                        : shortDate(b.scheduledAt ?? b.createdAt)}
                </span>
                <span className="flex-1" />
                {live ? (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setConfirm(true)}
                    >
                        Stop sending
                    </Button>
                ) : null}
                {b.status === "CANCELLED" ? (
                    <Button
                        type="button"
                        variant="outline"
                        busy={busy}
                        busyLabel="Deleting…"
                        onClick={() => void remove()}
                    >
                        Delete
                    </Button>
                ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
                <StatCard
                    label="Sent"
                    value={s.sent}
                    hint={
                        s.queued > 0
                            ? `${s.queued} still to go`
                            : "to people who said yes"
                    }
                />
                <StatCard
                    label="Delivered"
                    value={s.delivered}
                    hint={
                        s.failed > 0
                            ? `${s.failed} phones off or blocked`
                            : undefined
                    }
                />
                <StatCard label="Read" value={s.read} hint="of delivered" />
                <StatCard
                    label="Replied"
                    value={s.replied}
                    hint="in Messages"
                />
            </div>

            {b.skips.length > 0 ? (
                <ul className="flex flex-col gap-1 text-sm" data-ph-mask="">
                    {b.skips.map((k) => (
                        <li key={k.reason} className="flex gap-2">
                            <span className="w-10 text-right font-semibold tabular-nums">
                                {k.count}
                            </span>
                            <span className="text-muted-foreground">
                                {skipWords(k.reason)}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : null}

            {b.estimate?.total ? (
                <Notice tone="neutral">
                    Meta&apos;s charge was estimated at about{" "}
                    {money(b.estimate.total, b.estimate.currency)}. Saroh adds
                    nothing. The actual is on Costs, as Meta reports it.
                </Notice>
            ) : null}

            <p data-ph-unmask="" className="text-sm text-muted-foreground">
                {s.stopped > 0
                    ? `${formatNumber(s.stopped)} ${s.stopped === 1 ? "person" : "people"} said STOP after this one. `
                    : null}
                People who said STOP won&apos;t get offers again. They still get
                booking and payment updates.
            </p>

            <ConfirmDialog
                open={confirm}
                onOpenChange={setConfirm}
                title="Stop this broadcast?"
                description="Messages that have already gone stay sent. Nobody else gets it. This cannot be undone."
                confirmLabel="Stop sending"
                busyLabel="Stopping…"
                keepLabel="Keep sending"
                tone="neutral"
                onConfirm={stop}
            />
        </div>
    );
}

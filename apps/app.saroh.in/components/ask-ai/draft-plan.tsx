"use client";

import type {
    AskAiDraftCard,
    AskAiDraftKind,
    AskAiDraftResult,
} from "@saroh/api-contract";
import type { PlanItem } from "@saroh/ui/ai-cards";
import {
    draftSummary,
    draftWords,
    isConfirmed,
    offersUndo,
    PlanCard,
    receiptTitle,
} from "@saroh/ui/ai-cards";
import { Button } from "@saroh/ui/button";
import {
    BadgeCheck,
    BellRing,
    CalendarDays,
    CalendarOff,
    Clock,
    Globe,
    Image as ImageIcon,
    Package,
    PenLine,
    ShoppingBag,
    Sparkles,
    Type,
    User,
    UserPlus,
} from "lucide-react";
import type * as React from "react";
import { useState } from "react";

import { reportFailure } from "@/components/billing/plan-refusal";
import { runAction } from "@/lib/api/run-action";
import { confirmDraft, undoDraft } from "@/lib/ask-ai/panel-actions";
import { useOrgIdOrNull } from "@/lib/query/org";

import { DraftCard, rememberDraft, settledDraft } from "./draft-card";

/**
 * Several changes from one message (DEC-308, AI-Plan board): a row each,
 * seen before anything saves, one Confirm for every row that is ready, and
 * Remove for one that should not go. A row that needs the person (a field
 * to fill, a fact to check, a refusal) opens its own card inside the row.
 * Each Confirm is the draft's own, so Saroh checks the person's role on
 * every one; a row that fails doesn't stop the others.
 */

const ICON: Record<AskAiDraftKind, React.ReactNode> = {
    booking: <CalendarDays />,
    customer: <User />,
    order: <ShoppingBag />,
    product: <Package />,
    service: <Sparkles />,
    hours: <Clock />,
    blog_post: <PenLine />,
    section: <Type />,
    image: <ImageIcon />,
    reminder: <BellRing />,
    invitation: <UserPlus />,
    membership: <BadgeCheck />,
    time_off: <CalendarOff />,
    website: <Globe />,
};

interface Row {
    card: AskAiDraftCard;
    result: AskAiDraftResult | null;
    running: boolean;
    /** Taken off the plan: never confirmed. */
    removed: boolean;
}

const ready = (r: Row) =>
    r.card.status === "drafted" &&
    !r.result &&
    r.card.missing.length === 0 &&
    !r.card.checks?.length &&
    // A blog post and a section or photo have their own way on.
    r.card.kind !== "blog_post" &&
    r.card.kind !== "section" &&
    r.card.kind !== "image";

function statusOf(r: Row): PlanItem["status"] {
    if (r.running || r.card.status === "saving") return "running";
    const outcome = r.result?.outcome;
    if (isConfirmed(r.card, r.result)) return "done";
    if (outcome === "refused" || r.card.status === "refused") return "failed";
    if (outcome === "failed" || r.card.status === "failed") return "failed";
    if (r.card.status === "expired") return "failed";
    return ready(r) ? "ready" : "needs";
}

export function DraftPlan({
    cards,
    phone = false,
    now = () => new Date(),
}: {
    cards: readonly AskAiDraftCard[];
    phone?: boolean;
    now?: () => Date;
}) {
    const orgId = useOrgIdOrNull() ?? undefined;
    const [rows, setRows] = useState<Row[]>(() =>
        cards.map((first) => {
            const kept = settledDraft(first.draftId);
            return {
                card: kept?.card ?? first,
                result: kept?.result ?? null,
                running: false,
                removed: false,
            };
        }),
    );
    const [busy, setBusy] = useState(false);
    const patch = (id: string, change: Partial<Row>) =>
        setRows((all) =>
            all.map((r) => (r.card.draftId === id ? { ...r, ...change } : r)),
        );
    const settle = (id: string, result: AskAiDraftResult) => {
        rememberDraft(result);
        patch(id, { card: result.card, result, running: false });
    };

    const confirmReady = async () => {
        setBusy(true);
        try {
            // One at a time, in order: each row ticks over on its own.
            for (const row of rows.filter((r) => !r.removed && ready(r))) {
                const id = row.card.draftId;
                patch(id, { running: true });
                const res = await runAction(() =>
                    confirmDraft(id, undefined, undefined, orgId),
                );
                if (res?.ok) settle(id, res.data);
                else {
                    if (res) reportFailure(res);
                    patch(id, { running: false });
                }
            }
        } finally {
            setBusy(false);
        }
    };

    const undo = async (id: string) => {
        const res = await runAction(() => undoDraft(id), { setBusy });
        if (!res) return;
        if (!res.ok) {
            reportFailure(res);
            return;
        }
        settle(id, res.data);
    };

    const shown = rows.filter((r) => !r.removed);
    if (!shown.length) {
        return (
            <p
                data-ph-unmask=""
                className="m-0 text-[13.5px] text-muted-foreground"
            >
                Nothing was saved.
            </p>
        );
    }
    const items: PlanItem[] = shown
        .filter((r) => r.result?.outcome !== "undone")
        .map((r) => {
            const words = draftWords(r.card);
            const status = statusOf(r);
            const canUndo =
                status === "done" && offersUndo(r.card, r.result, now());
            return {
                id: r.card.draftId,
                icon: ICON[r.card.kind],
                title:
                    status === "done"
                        ? receiptTitle(r.card, words.done)
                        : `${words.tag} · ${r.card.targetName}`,
                detail:
                    status === "running"
                        ? "Saving…"
                        : r.card.kind === "blog_post" ||
                            (status === "done" && r.card.outcome)
                          ? null
                          : draftSummary(r.card),
                status,
                children:
                    status === "needs" || status === "failed" ? (
                        <DraftCard
                            card={r.card}
                            phone={phone}
                            onSettled={(result) =>
                                settle(r.card.draftId, result)
                            }
                        />
                    ) : canUndo ? (
                        <div>
                            <Button
                                type="button"
                                variant="link"
                                size="inline"
                                className="text-[13px] text-foreground underline decoration-border-strong underline-offset-[3px]"
                                onClick={() => undo(r.card.draftId)}
                                disabled={busy}
                            >
                                Undo
                            </Button>{" "}
                            <span
                                data-ph-unmask=""
                                className="text-[13px] text-muted-foreground"
                            >
                                until the end of today
                            </span>
                        </div>
                    ) : r.result?.outcome === "refused" ? (
                        <p
                            role="alert"
                            className="m-0 text-[13px] text-warning-subtle-foreground"
                        >
                            {r.result.words}
                        </p>
                    ) : null,
            };
        });
    const undone = shown.length - items.length;
    const back = undone ? (
        <p role="status" className="m-0 text-[13px] text-muted-foreground">
            {undone === 1
                ? "1 change put back as it was."
                : `${undone} changes put back as they were.`}
        </p>
    ) : null;
    if (!items.length) return back;
    return (
        <>
            <PlanCard
                title={`${shown.length} things to do`}
                items={items}
                busy={busy}
                onConfirm={confirmReady}
                onRemove={(id) => patch(id, { removed: true })}
            />
            {back}
        </>
    );
}

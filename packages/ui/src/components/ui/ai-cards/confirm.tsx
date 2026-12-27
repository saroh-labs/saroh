"use client";

import { Undo2 } from "lucide-react";
import * as React from "react";

import { cn } from "../../../lib/utils";
import { Button, buttonVariants } from "../button";
import { CopyButton } from "../copy-button";
import { Input } from "../input";
import {
    AiActions,
    AiCard,
    AiCardTitle,
    AiDiff,
    AiFacts,
    AiFootnote,
    AiMuted,
    AiPill,
    AiStatusLine,
    AiTick,
    linkClass,
    PlainLink,
} from "./frame";
import type { AiDraftData, AiLink, AiTone } from "./types";
import {
    draftWords,
    isConfirmed,
    offersUndo,
    recordHref,
    valueText,
} from "./words";

/**
 * Every write is a confirm card (DEC-308): what will change, old → new,
 * and nothing saved until Confirm. After Confirm the card turns into its
 * receipt, with Undo where the action has one. The AI only fills a card;
 * Saroh checks the person's role again on Confirm.
 */

export const NOTHING_SAVED = "Nothing is saved until you confirm.";

const refusedClass =
    "m-0 rounded-lg bg-warning-subtle px-3 py-2 text-[13px] text-warning-subtle-foreground";

/** The frame of a change to confirm (catalogue 7, 9). */
export function ConfirmCard({
    title,
    state,
    tone = "draft",
    label,
    children,
    note,
    notice,
    actions,
    footnote = NOTHING_SAVED,
}: {
    title: string;
    /** The state in words ("Not saved yet"). */
    state: string;
    tone?: AiTone;
    /** The card's name for a screen reader; the title and state by default. */
    label?: string;
    children?: React.ReactNode;
    /** What else happens on Confirm ("Rahul gets a WhatsApp with the new time."). */
    note?: string | null;
    /** A refusal or a prompt, inside the card, above the actions. */
    notice?: React.ReactNode;
    actions?: React.ReactNode;
    footnote?: string | null;
}) {
    return (
        <AiCard
            label={label ?? `${title}, ${state.toLowerCase()}`}
            role="group"
        >
            <AiCardTitle aside={<AiPill tone={tone}>{state}</AiPill>}>
                {title}
            </AiCardTitle>
            {children}
            {note ? <AiMuted>{note}</AiMuted> : null}
            {notice}
            {actions ? <AiActions>{actions}</AiActions> : null}
            {footnote ? <AiFootnote>{footnote}</AiFootnote> : null}
        </AiCard>
    );
}

/** What a confirmed change did (catalogue 8): a tick, the words, then Undo or Open. */
export function ReceiptCard({
    title,
    details,
    facts,
    icon,
    notice,
    actions,
    footnote,
}: {
    title: string;
    details?: string | null;
    facts?: readonly {
        label: string;
        value: React.ReactNode;
        mono?: boolean;
    }[];
    /** In place of the tick (a post opened in the editor). */
    icon?: React.ReactNode;
    /** Why an Undo was refused, above the actions. */
    notice?: React.ReactNode;
    actions?: React.ReactNode;
    footnote?: string | null;
}) {
    return (
        <AiCard label={title}>
            <div className="flex items-start gap-2.5" role="status">
                {icon ?? <AiTick className="mt-0.5" />}
                <div className="min-w-0">
                    <p className="m-0 text-sm font-medium leading-normal [overflow-wrap:anywhere]">
                        {title}
                    </p>
                    {details ? (
                        <AiMuted className="mt-px [overflow-wrap:anywhere]">
                            {details}
                        </AiMuted>
                    ) : null}
                </div>
            </div>
            {facts?.length ? <AiFacts rows={facts} /> : null}
            {notice}
            {actions ? <AiActions>{actions}</AiActions> : null}
            {footnote ? <AiFootnote>{footnote}</AiFootnote> : null}
        </AiCard>
    );
}

/** A draft's fields as the card shows them: an edit's old value struck through. */
export function draftFacts(card: AiDraftData, skip?: ReadonlySet<string>) {
    return card.fields
        .filter((f) => !skip?.has(f.field))
        .map((f) => {
            const old = card.action === "edit" ? valueText(f.old, f.field) : "";
            const value = valueText(f.new, f.field);
            return {
                label: f.label,
                value: <AiDiff old={old || undefined} value={value} />,
            };
        });
}

/**
 * A confirmed draft's receipt line: what its write said it did ("Sent 0
 * reminders by email. 2 were reminded lately…"), never fixed words for
 * what may not have happened; a draft from before outcomes were kept
 * falls back to the action's word.
 */
export function receiptTitle(card: AiDraftData, done: string): string {
    return card.outcome?.words ?? `${done} · ${card.targetName}`;
}

/** The values a write gave back, as receipt rows: a link to copy, a status. */
export function outcomeFacts(card: AiDraftData) {
    return (card.outcome?.values ?? []).map((v) => ({
        label: v.label,
        value:
            v.kind === "link" && v.value.startsWith("https://") ? (
                <span className="flex flex-col items-start gap-1.5">
                    <span className="select-all font-mono text-xs [overflow-wrap:anywhere]">
                        {v.value}
                    </span>
                    <CopyButton value={v.value} />
                </span>
            ) : (
                v.value
            ),
    }));
}

/** Saving: the write is running (this Confirm's, or another's). */
export function DraftSaving() {
    return <AiStatusLine steps={[{ words: "Saving…", done: false }]} />;
}

/** Why a confirmed draft's write failed, and whether it can go again. */
export function DraftFailedNotice({ card }: { card: AiDraftData }) {
    return (
        <p
            role="alert"
            className="m-0 rounded-lg bg-destructive-subtle px-3 py-2 text-[13px] text-destructive-subtle-foreground"
        >
            {card.outcome?.words ?? "This didn't save."}
        </p>
    );
}

/** A draft's new values in one line, for a receipt or a plan row. */
export function draftSummary(card: AiDraftData): string {
    return card.fields
        .map((f) => valueText(f.new, f.field))
        .filter(Boolean)
        .join(" · ");
}

/**
 * A draft drawn whole from its data (the MCP Apps cards, and any host with
 * no pickers of its own): fields, the missing ones typed in, Confirm and
 * Cancel; then the receipt with Undo; or the refusal. The host runs the
 * calls; this only draws and reports.
 */
export function DraftConfirmCard({
    card,
    busy = false,
    result,
    onConfirm,
    onCancel,
    onUndo,
    link: Link = PlainLink,
    href = recordHref,
    now = () => new Date(),
}: {
    card: AiDraftData;
    busy?: boolean;
    /** What Confirm or Undo answered. */
    result?: { outcome: string; words: string; canUndo: boolean } | null;
    /** The typed values for the card's missing fields. */
    onConfirm: (fields: Record<string, string>) => void;
    onCancel?: () => void;
    onUndo?: () => void;
    link?: AiLink;
    /** Where a record opens; the app's routes by default. */
    href?: (kind: AiDraftData["kind"], id: string) => string;
    now?: () => Date;
}) {
    const [typed, setTyped] = React.useState<Record<string, string>>({});
    const [cancelled, setCancelled] = React.useState(false);
    const words = draftWords(card);
    if (cancelled) return <AiMuted>{words.cancelled}</AiMuted>;
    if (result?.outcome === "undone" || card.status === "undone") {
        return (
            <p
                role="status"
                className="m-0 flex items-center gap-2 text-[13.5px]"
            >
                <Undo2 className="size-3.5 text-muted-foreground" aria-hidden />
                {result?.words ?? "Put back as it was."}
            </p>
        );
    }
    if (isConfirmed(card, result)) {
        const canUndo = offersUndo(card, result, now());
        return (
            <ReceiptCard
                title={receiptTitle(card, words.done)}
                details={card.outcome ? null : draftSummary(card)}
                facts={outcomeFacts(card)}
                notice={
                    result?.outcome === "refused" ? (
                        <p role="alert" className={refusedClass}>
                            {result.words}
                        </p>
                    ) : null
                }
                actions={
                    <>
                        {canUndo && onUndo ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={onUndo}
                                disabled={busy}
                                aria-busy={busy}
                            >
                                <Undo2 aria-hidden />
                                Undo
                            </Button>
                        ) : null}
                        {card.targetId ? (
                            <Link
                                href={href(card.kind, card.targetId)}
                                className={linkClass}
                            >
                                {words.open}
                            </Link>
                        ) : null}
                    </>
                }
                footnote={canUndo ? "Undo works until the end of today." : null}
            />
        );
    }
    const saving = busy || card.status === "saving";
    const failed = card.status === "failed";
    const retry = failed && !!card.outcome?.canRetry;
    const open = card.status === "drafted" || retry;
    const refused = card.status === "refused" ? card.refusal : null;
    const missing = new Set(card.missing.map((m) => m.field));
    const ready = card.missing.every((m) => (typed[m.field] ?? "").trim());
    // An AI app's team invite is sent from Saroh itself (owner, 22 Dec):
    // a link to Team's invite sheet, never a Confirm.
    const finishIn = open && !saving ? (card.finishIn ?? null) : null;
    if (finishIn) {
        return (
            <ConfirmCard
                title={`${words.tag} · ${card.targetName}`}
                state={draftState(card, words.state, saving)}
                note={card.note}
                footnote="Nothing is sent until you press Send invite in Saroh."
                actions={
                    <Link
                        href={finishIn}
                        className={buttonVariants({ size: "sm" })}
                    >
                        Open in Saroh
                    </Link>
                }
            >
                <AiFacts rows={draftFacts(card, missing)} />
            </ConfirmCard>
        );
    }
    return (
        <ConfirmCard
            title={`${words.tag} · ${card.targetName}`}
            state={draftState(card, words.state, saving)}
            tone={refused || failed ? "error" : "draft"}
            note={card.status === "drafted" && !saving ? card.note : null}
            footnote={
                card.status === "drafted" && !saving ? NOTHING_SAVED : null
            }
            notice={
                saving ? (
                    <DraftSaving />
                ) : failed ? (
                    <DraftFailedNotice card={card} />
                ) : refused ? (
                    <p role="alert" className={refusedClass}>
                        {refused.words}
                    </p>
                ) : null
            }
            actions={
                open || refused || saving ? (
                    <>
                        {open || saving ? (
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => onConfirm(typed)}
                                disabled={
                                    saving || !ready || !!card.checks?.length
                                }
                                aria-busy={saving}
                            >
                                {retry ? "Try again" : words.confirm}
                            </Button>
                        ) : null}
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={saving}
                            onClick={() => {
                                setCancelled(true);
                                onCancel?.();
                            }}
                        >
                            Cancel
                        </Button>
                    </>
                ) : null
            }
        >
            <AiFacts rows={draftFacts(card, missing)} />
            {open && card.missing.length ? (
                <div className="flex flex-col gap-2">
                    <AiMuted>
                        {card.missing.length === 1
                            ? "One thing missing."
                            : `${card.missing.length} things missing.`}
                    </AiMuted>
                    {card.missing.map((m) => (
                        <label
                            key={m.field}
                            className="flex flex-col gap-1 text-[13px]"
                        >
                            <span className="font-medium">{m.label}</span>
                            <Input
                                className="coarse:h-11"
                                value={typed[m.field] ?? ""}
                                onChange={(e) =>
                                    setTyped((t) => ({
                                        ...t,
                                        [m.field]: e.target.value,
                                    }))
                                }
                            />
                        </label>
                    ))}
                </div>
            ) : null}
        </ConfirmCard>
    );
}

/** A draft card's state in words, said beside its title. */
export function draftState(
    card: AiDraftData,
    waiting: string,
    saving = false,
): string {
    if (saving || card.status === "saving") return "Saving";
    switch (card.status) {
        case "expired":
            return "No longer open";
        case "failed":
            return "Didn't save";
        default:
            return waiting;
    }
}

/** One row of a plan (AI-Plan board). */
export interface PlanItem {
    id: string;
    icon?: React.ReactNode;
    title: string;
    detail?: string | null;
    /** ready: can go with the plan's Confirm; needs: waits for the person. */
    status: "ready" | "needs" | "waiting" | "running" | "done" | "failed";
    /** Shown under the row: what it needs, a refusal's words, Undo. */
    children?: React.ReactNode;
}

const ROW_PILL: Record<PlanItem["status"], { tone: AiTone; words: string }> = {
    ready: { tone: "info", words: "Ready" },
    needs: { tone: "warning", words: "Needs you" },
    waiting: { tone: "draft", words: "Waiting" },
    running: { tone: "neutral", words: "Running" },
    done: { tone: "success", words: "Done" },
    failed: { tone: "error", words: "Failed" },
};

/**
 * Several actions from one message (AI-Plan board): a row each, seen
 * before anything saves; one Confirm for every ready row; Remove on a row
 * that should not go; each row ticks over on its own as it runs, and done
 * rows stay done.
 */
export function PlanCard({
    title,
    items,
    onConfirm,
    onRemove,
    busy = false,
}: {
    title: string;
    items: readonly PlanItem[];
    /** Confirm every ready row, in order. */
    onConfirm: () => void;
    /** Takes a row off the plan before it runs. */
    onRemove?: (id: string) => void;
    busy?: boolean;
}) {
    const n = (s: PlanItem["status"]) =>
        items.filter((i) => i.status === s).length;
    const ready = n("ready");
    const needs = n("needs");
    const done = n("done");
    const failed = n("failed");
    const running = busy || n("running") > 0;
    const settled = done + failed;
    const ended = !running && ready === 0 && needs === 0 && settled > 0;
    const heading = running
        ? `Doing ${items.length} things`
        : ended
          ? `${done} of ${items.length} done`
          : title;
    const sum = [
        ready ? `${ready} ready` : "",
        needs ? `${needs} need${needs === 1 ? "s" : ""} you` : "",
        done && !ended ? `${done} done` : "",
    ]
        .filter(Boolean)
        .join(" · ");
    return (
        <AiCard
            label={`Plan, ${items.length} actions`}
            busy={running}
            className="gap-0"
        >
            <div className="flex flex-col gap-1 pb-3">
                <AiCardTitle>{heading}</AiCardTitle>
                {running ? (
                    <div
                        role="progressbar"
                        aria-valuenow={settled}
                        aria-valuemin={0}
                        aria-valuemax={items.length}
                        aria-label={`${settled} of ${items.length} done`}
                        className="mt-1 h-1 overflow-hidden rounded-full bg-muted"
                    >
                        <div
                            className="h-full rounded-full bg-foreground transition-[width] motion-reduce:transition-none"
                            style={{
                                width: `${(settled / Math.max(1, items.length)) * 100}%`,
                            }}
                        />
                    </div>
                ) : (
                    <AiMuted>
                        {ended
                            ? failed
                                ? `${failed} need${failed === 1 ? "s" : ""} you before it can go.`
                                : "All done."
                            : NOTHING_SAVED}
                    </AiMuted>
                )}
            </div>
            <ol className="m-0 list-none p-0">
                {items.map((item, i) => {
                    const pill = ROW_PILL[item.status];
                    return (
                        <li
                            key={item.id}
                            className="flex gap-3 border-t border-muted py-3.5"
                        >
                            <span
                                aria-hidden
                                className="w-3.5 shrink-0 pt-[7px] font-display text-[13px] font-semibold text-muted-foreground"
                            >
                                {i + 1}
                            </span>
                            {item.icon ? (
                                <span
                                    aria-hidden
                                    className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-muted [&_svg]:size-4"
                                >
                                    {item.icon}
                                </span>
                            ) : null}
                            <div className="flex min-w-0 flex-1 flex-col gap-2">
                                <div className="flex items-start justify-between gap-2.5">
                                    <div className="min-w-0">
                                        <p className="m-0 text-sm font-medium leading-[1.4] [overflow-wrap:anywhere]">
                                            {item.title}
                                        </p>
                                        {item.detail ? (
                                            <AiMuted className="[overflow-wrap:anywhere]">
                                                {item.detail}
                                            </AiMuted>
                                        ) : null}
                                    </div>
                                    <AiPill tone={pill.tone}>
                                        {pill.words}
                                    </AiPill>
                                </div>
                                {item.children}
                                {onRemove &&
                                !running &&
                                (item.status === "ready" ||
                                    item.status === "needs") ? (
                                    <div>
                                        <Button
                                            type="button"
                                            variant="link"
                                            size="inline"
                                            className={cn(
                                                linkClass,
                                                "text-[13px]",
                                            )}
                                            onClick={() => onRemove(item.id)}
                                            aria-label={`Remove ${item.title} from the plan`}
                                        >
                                            Remove
                                        </Button>
                                    </div>
                                ) : null}
                            </div>
                        </li>
                    );
                })}
            </ol>
            {ended ? null : (
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-muted pt-3.5">
                    <AiMuted>{sum || " "}</AiMuted>
                    <Button
                        type="button"
                        onClick={onConfirm}
                        disabled={running || ready === 0}
                        aria-busy={running}
                    >
                        {needs === 0 && ready === items.length - settled
                            ? `Confirm all ${ready}`
                            : `Confirm ${ready} ready`}
                    </Button>
                </div>
            )}
        </AiCard>
    );
}

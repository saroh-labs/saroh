import { Check } from "lucide-react";
import * as React from "react";

import { cn } from "../../../lib/utils";
import { Badge } from "../badge";
import { Skeleton } from "../skeleton";
import type { AiLink, AiTone } from "./types";

/**
 * Style A's card language (AI catalogue, 18 Dec; DEC-308): a card is a
 * 14px-round surface with a hairline edge, 18px in, 12px between its
 * parts; a display-face title, small muted words, labelled facts in an
 * 88px column, a green tick for what's done. The same frame in Ask AI and
 * inside Claude or ChatGPT.
 */

export function AiCard({
    label,
    busy,
    className,
    children,
    ...rest
}: {
    /** The card's name for a screen reader. */
    label: string;
    /** Still filling in (streaming). */
    busy?: boolean;
    className?: string;
    children: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, "children">) {
    return (
        <section
            aria-label={label}
            aria-busy={busy ? true : undefined}
            className={cn(
                "flex min-w-0 flex-col gap-3 rounded-[14px] border border-border bg-card p-[18px] text-card-foreground max-sm:p-4",
                className,
            )}
            {...rest}
        >
            {children}
        </section>
    );
}

/** A card's title, with something quiet at its right (a period, a pill). */
export function AiCardTitle({
    children,
    aside,
    as: Tag = "h3",
}: {
    children: React.ReactNode;
    aside?: React.ReactNode;
    as?: "h2" | "h3" | "h4";
}) {
    return (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
            <Tag className="m-0 min-w-0 font-display text-base font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">
                {children}
            </Tag>
            {aside}
        </div>
    );
}

/** Small muted words under a title or beside a fact. */
export function AiMuted({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <p
            className={cn(
                "m-0 text-[13px] leading-[1.45] text-muted-foreground",
                className,
            )}
        >
            {children}
        </p>
    );
}

/** A state in words, its tone only backing them (brand file §7). */
export function AiPill({
    tone,
    children,
}: {
    tone: AiTone;
    children: React.ReactNode;
}) {
    return (
        <Badge variant={tone} size="sm" className="shrink-0">
            {children}
        </Badge>
    );
}

/** Labelled facts: an 88px label column, values wrapping beside it. */
export function AiFacts({
    rows,
}: {
    rows: readonly {
        label: string;
        value: React.ReactNode;
        mono?: boolean;
    }[];
}) {
    if (!rows.length) return null;
    return (
        <dl className="m-0 grid grid-cols-[88px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[13px] leading-[1.45]">
            {rows.map((r, i) => (
                <React.Fragment key={`${r.label}-${i}`}>
                    <dt className="text-muted-foreground">{r.label}</dt>
                    <dd
                        className={cn(
                            "m-0 min-w-0 [overflow-wrap:anywhere]",
                            r.mono && "font-mono text-xs font-medium",
                        )}
                    >
                        {r.value}
                    </dd>
                </React.Fragment>
            ))}
        </dl>
    );
}

/** A value an edit changes: the old one struck through, the new one under it. */
export function AiDiff({
    old,
    value,
}: {
    old?: string;
    value: React.ReactNode;
}) {
    if (!old) return <>{value}</>;
    return (
        <>
            <span className="text-muted-foreground line-through">{old}</span>
            <strong className="block font-semibold">{value}</strong>
        </>
    );
}

/** The green tick a done step or a receipt starts with. */
export function AiTick({ className }: { className?: string }) {
    return (
        <span
            aria-hidden
            className={cn(
                "inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success-subtle-foreground",
                className,
            )}
        >
            <Check className="size-3" strokeWidth={2.5} />
        </span>
    );
}

/** A row of a card's actions: buttons first, a link after. */
export function AiActions({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div className={cn("flex flex-wrap items-center gap-2", className)}>
            {children}
        </div>
    );
}

/** The quiet line under a card's actions ("Nothing is saved until you confirm."). */
export function AiFootnote({ children }: { children: React.ReactNode }) {
    return (
        <p className="m-0 text-xs leading-[1.4] text-muted-foreground">
            {children}
        </p>
    );
}

/** A plain link, for a card drawn outside the app. */
export const PlainLink: AiLink = ({ href, className, children }) => (
    <a href={href} className={className}>
        {children}
    </a>
);

/** An underlined text link in a card ("Open in Saroh"). */
export const linkClass =
    "rounded-sm text-[13px] font-medium text-foreground underline decoration-border-strong underline-offset-[3px] outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring coarse:inline-flex coarse:min-h-11 coarse:items-center";

/**
 * A card before its data lands (catalogue 1, skeleton): the frame sized to
 * the card that will replace it, its title already said, so nothing jumps.
 */
export function AiCardSkeleton({
    title,
    aside,
    shape = "rows",
}: {
    title: string;
    aside?: React.ReactNode;
    /** What is coming: a figure with bars, or rows. */
    shape?: "stat" | "rows";
}) {
    return (
        <AiCard label={`${title}, loading`} busy>
            <AiCardTitle aside={aside}>{title}</AiCardTitle>
            {shape === "stat" ? (
                <>
                    <Skeleton className="h-9 w-24" />
                    <Skeleton className="h-3 w-36" />
                    <AiBarsSkeleton />
                </>
            ) : (
                <>
                    <Skeleton className="h-3 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="h-3 w-2/3" />
                </>
            )}
            <Skeleton className="h-3 w-28" />
        </AiCard>
    );
}

const SKELETON_BARS = [30, 50, 40, 70, 55, 80, 45];

export function AiBarsSkeleton() {
    return (
        <div aria-hidden className="flex h-[72px] items-end gap-2.5">
            {SKELETON_BARS.map((h, i) => (
                <Skeleton
                    key={i}
                    className="flex-1"
                    style={{ height: `${h}%` }}
                />
            ))}
        </div>
    );
}

/**
 * A card that couldn't be drawn or done (catalogue 10): what happened in
 * words, that nothing was saved when nothing was, and the ways on.
 */
export function AiCardFailed({
    title,
    pill = "Not done",
    children,
    actions,
}: {
    title: string;
    pill?: string;
    children?: React.ReactNode;
    actions?: React.ReactNode;
}) {
    return (
        <AiCard label={title} role="alert">
            <div>
                <AiPill tone="error">{pill}</AiPill>
            </div>
            <AiCardTitle>{title}</AiCardTitle>
            {children ? <AiMuted>{children}</AiMuted> : null}
            {actions ? <AiActions>{actions}</AiActions> : null}
        </AiCard>
    );
}

/**
 * What the person's role doesn't show or can't change: said calmly, never
 * as an error, with who can (DEC-220: answers cover only what they may see).
 */
export function AiCardNoAccess({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <AiCard label={title}>
            <AiCardTitle
                aside={<AiPill tone="neutral">Not yours to see</AiPill>}
            >
                {title}
            </AiCardTitle>
            <AiMuted>{children}</AiMuted>
        </AiCard>
    );
}

/**
 * What the AI is doing (catalogue 5): done steps ticked, the running one
 * with a spinner. Done steps fold into one line once the card lands.
 */
export function AiStatusLine({
    steps,
}: {
    steps: readonly { words: string; done: boolean }[];
}) {
    if (!steps.length) return null;
    return (
        <div role="status" className="flex flex-col gap-2 px-0.5 py-1">
            {steps.map((s, i) => (
                <div key={i} className="flex items-center gap-2.5">
                    {s.done ? (
                        <AiTick />
                    ) : (
                        <span
                            aria-hidden
                            className="size-5 shrink-0 animate-spin rounded-full border-2 border-muted border-t-highlight motion-reduce:animate-none"
                        />
                    )}
                    <span
                        className={cn(
                            "text-[13px] leading-[1.45]",
                            s.done
                                ? "text-muted-foreground"
                                : "text-sm text-foreground",
                        )}
                    >
                        {s.words}
                    </span>
                </div>
            ))}
        </div>
    );
}

/**
 * Follow-ups (catalogue 6): two to four. Each fills the box (DEC-224:
 * nothing is asked until the person sends it).
 */
export function AiFollowUps({
    items,
    onPick,
    label = "Next steps",
}: {
    items: readonly { label: string; text: string }[];
    onPick: (text: string) => void;
    label?: string;
}) {
    if (!items.length) return null;
    return (
        <div role="group" aria-label={label} className="flex flex-wrap gap-2">
            {items.map((n) => (
                <button
                    key={n.label}
                    type="button"
                    onClick={() => onPick(n.text)}
                    className="min-h-9 rounded-full border border-border bg-card px-3.5 text-[13px] font-medium text-foreground outline-none transition-colors hover:border-border-strong hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:bg-accent-active disabled:opacity-50 coarse:min-h-11"
                >
                    {n.label}
                </button>
            ))}
        </div>
    );
}

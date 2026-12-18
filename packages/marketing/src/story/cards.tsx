import { Check, Mail } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "../cn";

/*
 * The small drawings the story sections show (boards "Live demo home" and
 * its trade pages, owner 12 Dec 2026): a paper sheet, a list row with its
 * status, a chat bubble, the tick of a finished payment. They draw what the
 * page gives them; every name and amount is the page's, from its world.
 */

export type PillTone = "ok" | "warn" | "bad" | "plain" | "info";

const PILL: Record<PillTone, string> = {
    ok: "bg-mk-pill-ok-bg text-mk-pill-ok",
    warn: "bg-mk-pill-warn-bg text-mk-pill-warn",
    bad: "bg-mk-pill-bad-bg text-mk-bad",
    plain: "bg-muted text-neutral-600",
    info: "bg-mk-pill-info-bg text-mk-pill-info",
};

/** A status, in words: "Paid", "Not yet". Never colour alone. */
export function Pill({
    tone = "plain",
    children,
}: {
    tone?: PillTone;
    children: ReactNode;
}) {
    return (
        <span
            className={cn(
                "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[12px] font-medium leading-none",
                PILL[tone],
            )}
        >
            {children}
        </span>
    );
}

/** A white sheet on the section's tinted panel. */
export function Sheet({
    className,
    children,
}: {
    className?: string;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                "rounded-[16px] bg-card p-5 text-foreground shadow-[0_12px_32px_rgba(28,28,26,0.14)]",
                className,
            )}
        >
            {children}
        </div>
    );
}

export interface ListRow {
    title: string;
    line?: string;
    amount?: string;
    pill?: { tone: PillTone; label: string };
    /** Just arrived: drawn on a Saffron tint. */
    fresh?: boolean;
}

/** Rows of a list: who, what, how much, and where it stands. */
export function Rows({ rows }: { rows: readonly ListRow[] }) {
    return (
        <ul className="m-0 grid list-none p-0">
            {rows.map((r) => (
                <li
                    key={r.title}
                    className={cn(
                        "flex items-center gap-2.5 border-t border-mk-line-row px-2 py-2.5 first:border-t-0",
                        r.fresh &&
                            "rounded-[10px] border-t-0 bg-brand-50 animate-in fade-in slide-in-from-top-2 motion-reduce:animate-none",
                    )}
                >
                    <span className="grid min-w-0 flex-1">
                        <span className="text-[13px] font-semibold leading-snug">
                            {r.title}
                        </span>
                        {r.line ? (
                            <span className="text-[11.5px] leading-snug text-muted-foreground">
                                {r.line}
                            </span>
                        ) : null}
                    </span>
                    {r.amount ? (
                        <span className="text-[13px] font-semibold tabular-nums">
                            {r.amount}
                        </span>
                    ) : null}
                    {r.pill ? (
                        <Pill tone={r.pill.tone}>{r.pill.label}</Pill>
                    ) : null}
                </li>
            ))}
        </ul>
    );
}

/** Messages on the owner's phone, as they arrive. */
export function Bubbles({
    messages,
}: {
    messages: readonly { who: string; text: string }[];
}) {
    return (
        <ul className="m-0 grid list-none justify-items-start gap-2 p-0">
            {messages.map((m) => (
                <li
                    key={m.who + m.text}
                    className="grid max-w-[92%] gap-px rounded-[16px_16px_16px_4px] border border-border bg-card px-3 py-2"
                >
                    <span className="text-[12px] font-semibold text-muted-foreground">
                        {m.who}
                    </span>
                    <span className="text-[14.5px] leading-snug text-foreground">
                        {m.text}
                    </span>
                </li>
            ))}
        </ul>
    );
}

/** A finished payment: the tick, the amount, one line, and the invoice once sent. */
export function PaidTick({
    title,
    line,
    invoice,
}: {
    title: string;
    line: string;
    /** "Invoice in your email", once it has gone. */
    invoice?: string;
}) {
    return (
        <div className="flex h-full flex-col items-center justify-center gap-2.5 text-center">
            <span className="flex size-[52px] items-center justify-center rounded-full bg-mk-good-bg">
                <Check aria-hidden className="size-6 text-mk-good" />
            </span>
            <span className="font-display text-[22px] font-semibold tracking-[-0.02em]">
                {title}
            </span>
            <span className="max-w-[18em] text-[12.5px] leading-snug text-mk-copy">
                {line}
            </span>
            {invoice ? (
                <span className="mt-1.5 inline-flex items-center gap-2 rounded-[10px] border border-border px-2.5 py-2 text-[11.5px] animate-in fade-in motion-reduce:animate-none">
                    <Mail aria-hidden className="size-4 text-mk-copy" />
                    {invoice}
                </span>
            ) : null}
        </div>
    );
}

/** What the feature rows' five pictures draw; every word is the example business's. */
export interface FeatureVis {
    site: string;
    biz: string;
    tag: string;
    items: readonly { t: string; p: string }[];
    review: string;
    day: string;
    slots: readonly { t: string; state: "taken" | "picked" | "free" }[];
    /** A shop's second picture: what is left of each product, in place of the day. */
    stock?: readonly { t: string; n: string; tone: PillTone }[];
    total: string;
    pays: readonly { a: string; m: string; st: string; tone: PillTone }[];
    mailSub: string;
    mailBody: string;
    mailBtn: string;
    /** The offer code under the email; a page that has none leaves it out. */
    code?: string;
    team: readonly { n: string; r: string }[];
    ask: string;
    answer: string;
}

const SMALL =
    "mk-st-pop rounded-[12px] bg-card text-foreground shadow-[0_8px_24px_rgba(28,28,26,0.12)]";
const SLOT = {
    taken: "bg-mk-line-faint text-neutral-400",
    picked: "bg-foreground font-semibold text-background",
    free: "border border-border",
} as const;

/**
 * The feature rows' pictures, in the rows' order (board "features as rows"):
 * the business's site, a day's free times, today's money, a reminder email,
 * and the team with an Ask AI answer.
 */
export function featurePictures(
    vis: FeatureVis,
    words: {
        taken: string;
        today: string;
        email: string;
        emailAt: string;
        code: string;
        off: string;
        team: string;
        askAi: string;
        stock: string;
        stockNote: string;
    },
): ReactNode[] {
    return [
        <div key="site" className={cn(SMALL, "overflow-hidden")}>
            <div className="border-b border-neutral-100 bg-neutral-50 px-2.5 py-[7px] font-mono text-[12px] text-neutral-600">
                {vis.site}
            </div>
            <div className="flex flex-col gap-0.5 bg-mk-site px-3.5 py-4 text-background">
                <span className="font-serif text-[20px] leading-[1.15]">
                    {vis.biz}
                </span>
                <span className="text-[12px] text-mk-site-muted">
                    {vis.tag}
                </span>
            </div>
            <div className="flex flex-col gap-1.5 px-3 py-2.5">
                {vis.items.map((o) => (
                    <div
                        key={o.t}
                        className="flex justify-between gap-2 rounded-[8px] border border-neutral-100 px-[9px] py-[7px] text-[12.5px]"
                    >
                        <span className="font-semibold">{o.t}</span>
                        <span>{o.p}</span>
                    </div>
                ))}
                <div className="flex items-center gap-1.5 pt-0.5 text-[12px] text-neutral-600">
                    <span aria-hidden className="tracking-[1px] text-brand-700">
                        ★★★★★
                    </span>
                    <span>{vis.review}</span>
                </div>
            </div>
        </div>,
        vis.stock ? (
            <div key="stock" className={cn(SMALL, "flex flex-col gap-1 p-3.5")}>
                <div className="pb-1 text-[13px] font-semibold">
                    {words.stock}
                </div>
                {vis.stock.map((p) => (
                    <div
                        key={p.t}
                        className="mk-st-clean flex items-center gap-2 border-t border-mk-line-faint py-2 text-[12.5px]"
                    >
                        <span className="min-w-0 flex-1">{p.t}</span>
                        <Pill tone={p.tone}>{p.n}</Pill>
                    </div>
                ))}
                <div className="pt-1 text-[12px] text-neutral-500">
                    {words.stockNote}
                </div>
            </div>
        ) : (
            <div key="day" className={cn(SMALL, "flex flex-col gap-2.5 p-3.5")}>
                <div className="text-[13px] font-semibold">{vis.day}</div>
                <div className="grid grid-cols-3 gap-1.5">
                    {vis.slots.map((s, i) => (
                        <span
                            key={i}
                            className={cn(
                                "rounded-[8px] py-2 text-center text-[12.5px]",
                                SLOT[s.state],
                            )}
                        >
                            {s.t}
                        </span>
                    ))}
                </div>
                <div className="text-[12px] text-neutral-500">
                    {words.taken}
                </div>
            </div>
        ),
        <div key="money" className={cn(SMALL, "flex flex-col gap-1 p-3.5")}>
            <div className="text-[12px] text-neutral-500">{words.today}</div>
            <div className="font-display text-[26px] font-semibold tracking-[-0.03em]">
                {vis.total}
            </div>
            {vis.pays.map((p) => (
                <div
                    key={p.a}
                    className="mk-st-clean flex items-center gap-2 border-t border-mk-line-faint py-2 text-[12.5px]"
                >
                    <span className="min-w-0 flex-1">{p.a}</span>
                    <span className="font-semibold">{p.m}</span>
                    <Pill tone={p.tone}>{p.st}</Pill>
                </div>
            ))}
        </div>,
        <div key="mail" className={cn(SMALL, "flex flex-col gap-2 p-3.5")}>
            <div className="flex justify-between gap-2 text-[12px] text-neutral-500">
                <span>{words.email}</span>
                <span className="font-mono">{words.emailAt}</span>
            </div>
            <div className="text-[13.5px] font-semibold">{vis.mailSub}</div>
            <div className="text-[12.5px] leading-[1.5] text-neutral-700">
                {vis.mailBody}
            </div>
            <div className="flex h-8 items-center self-start rounded-[8px] bg-mk-site px-3 text-[12px] font-semibold text-white">
                {vis.mailBtn}
            </div>
            {vis.code ? (
                <div className="flex items-center justify-between gap-2 border-t border-mk-line-faint pt-2 text-[12px]">
                    <span className="text-neutral-600">
                        {words.code}{" "}
                        <span className="font-mono font-medium text-foreground">
                            {vis.code}
                        </span>
                    </span>
                    <Pill tone="ok">{words.off}</Pill>
                </div>
            ) : null}
        </div>,
        <div key="team" className={cn(SMALL, "flex flex-col gap-1 p-3.5")}>
            <div className="pb-1 text-[13px] font-semibold">{words.team}</div>
            {vis.team.map((m) => (
                <div
                    key={m.n}
                    className="mk-st-clean flex items-center gap-2 border-t border-mk-line-faint py-[7px] text-[12.5px]"
                >
                    <span
                        aria-hidden
                        className="flex size-[22px] items-center justify-center rounded-full bg-neutral-200 text-[9px] font-semibold"
                    >
                        {m.n
                            .split(" ")
                            .map((w) => w.charAt(0))
                            .join("")}
                    </span>
                    <span className="min-w-0 flex-1">{m.n}</span>
                    <span className="text-neutral-500">{m.r}</span>
                </div>
            ))}
            <div className="mt-2 flex flex-col gap-0.5 rounded-[10px] bg-neutral-50 p-2.5">
                <span className="text-[12px] text-neutral-500">
                    {words.askAi}
                </span>
                <span className="text-[12.5px]">{vis.ask}</span>
                <span className="text-[12.5px] font-semibold">
                    {vis.answer}
                </span>
            </div>
        </div>,
    ];
}

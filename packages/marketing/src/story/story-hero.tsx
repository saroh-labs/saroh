"use client";

import { SarohSymbol } from "@saroh/ui/wordmark";
import { Check, Mail, Pause, Play } from "lucide-react";
import type { ReactNode } from "react";
import { useRef, useState } from "react";

import { cn } from "../cn";
import { useAutoplay } from "../kit/autoplay";
import { ring } from "../ring";
import type { PillTone } from "./cards";
import { Pill } from "./cards";

/** A list row on the owner's screen: who, what, how much, where it stands. */
export interface HeroRow {
    a: string;
    b: string;
    m?: string;
    st: string;
    tone: PillTone;
}

/** One example business's run of the demo; every word and amount is its own. */
export interface HeroTrade {
    key: string;
    /** The picker's word for it: "Gyms". */
    label: string;
    /** The h1's word: "gym". */
    word: string;
    site: string;
    biz: string;
    owner: string;
    pick: string;
    opts: readonly { t: string; s: string; p: string }[];
    item: string;
    price: string;
    lines: readonly string[];
    pay: string;
    done: string;
    bill: string;
    dashTitle: string;
    subA: string;
    subB: string;
    nr: HeroRow;
    rows: readonly HeroRow[];
    toast: string;
    needs: readonly HeroRow[];
    /** The five steps, one plain sentence each. */
    caps: readonly string[];
}

export interface HeroWords {
    eyebrow: string;
    /** The h1 around the trade's word: "Run your " … " from one link." */
    before: string;
    after: string;
    lede: string;
    note: ReactNode;
    legend: string;
    customer: string;
    you: string;
    /** "Paid into {biz}'s own account" */
    paidInto: string;
    /** "Bill {bill} in your email" */
    billIn: string;
    morning: string;
    needs: string;
    play: string;
    pause: string;
    step: string;
    of: string;
}

/** How long one step of the demo shows. */
export const HERO_STEP_MS = 2800;
const STEPS = 5;

const initials = (name: string) =>
    name
        .split(" ")
        .map((w) => w.charAt(0))
        .slice(0, 2)
        .join("")
        .toUpperCase();

function Row({ row, fresh = false }: { row: HeroRow; fresh?: boolean }) {
    return (
        <div
            className={cn(
                "flex items-center gap-2.5 px-2 py-2.5",
                fresh
                    ? "mk-st-row rounded-[10px]"
                    : "border-t border-mk-line-faint",
            )}
        >
            <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-[13px] font-semibold leading-[1.35]">
                    {row.a}
                </span>
                <span className="text-[11.5px] leading-[1.35] text-muted-foreground">
                    {row.b}
                </span>
            </div>
            {row.m ? (
                <span className="text-[13px] font-semibold">{row.m}</span>
            ) : null}
            <Pill tone={row.tone}>{row.st}</Pill>
        </div>
    );
}

/**
 * The story pages' hero (board "Live demo home", owner 12 and 13 Dec 2026):
 * the headline with the trade's word in Saffron, and the demo beside it, a
 * customer's phone next to the owner's screen, stepping through one sale.
 * It plays by itself while in view, moves on to the next trade after each
 * run until the visitor picks one, pauses on the button, and a step's bar
 * jumps to it. Under reduced motion it stays on the first step until moved.
 * The server draws the first trade's first step.
 */
export function StoryHero({
    trades,
    words: W,
    actions,
    onPick,
}: {
    trades: readonly HeroTrade[];
    words: HeroWords;
    /** The start button and the link to the story, from the site. */
    actions: ReactNode;
    /** The visitor picked a business: the rest of the page follows it. */
    onPick?: (index: number) => void;
}) {
    const [at, setAt] = useState(0);
    const [step, setStep] = useState(0);
    const [paused, setPaused] = useState(false);
    const [picked, setPicked] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    useAutoplay(
        () => {
            const next = (step + 1) % STEPS;
            setStep(next);
            if (next === 0 && !picked) setAt((i) => (i + 1) % trades.length);
        },
        HERO_STEP_MS,
        { stopped: paused, watch: box },
    );
    const t = trades[at];
    const list = step < 4;
    const sold = step >= 2;

    return (
        <div className="mx-auto flex max-w-[1184px] flex-wrap items-center gap-14 px-[clamp(20px,5vw,48px)] pb-24 pt-16 max-[759px]:gap-10 max-[759px]:pb-14 max-[759px]:pt-10">
            <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-[22px]">
                <p className="mk-st-in m-0 text-[13px] font-semibold text-brand-700">
                    {W.eyebrow}
                </p>
                <h1 className="mk-st-in mk-st-d1 m-0 font-display text-[clamp(44px,5.6vw,72px)] font-bold leading-[1.02] tracking-[-0.045em] text-foreground [text-wrap:balance]">
                    {W.before}
                    <span
                        key={t.key}
                        className={cn(
                            "text-brand-700",
                            trades.length > 1 && "mk-st-word",
                        )}
                    >
                        {t.word}
                    </span>
                    {W.after}
                </h1>
                <p className="mk-st-in mk-st-d2 m-0 max-w-[46ch] text-[18px] leading-[1.6] text-mk-copy [text-wrap:pretty]">
                    {W.lede}
                </p>
                <div className="mk-st-in mk-st-d3 flex flex-wrap gap-3">
                    {actions}
                </div>
                <p className="mk-st-in mk-st-d4 m-0 text-[14px] text-muted-foreground">
                    {W.note}
                </p>
            </div>

            <div
                ref={box}
                id="demo"
                className="mk-st-in mk-st-d2 flex min-w-0 flex-[1.3_1_560px] scroll-mt-24 flex-col gap-3.5 max-[759px]:flex-[1_1_100%]"
            >
                <div
                    role="group"
                    aria-label={W.legend}
                    className={cn(
                        "flex flex-wrap gap-1.5",
                        trades.length < 2 && "hidden",
                    )}
                >
                    {trades.map((x, i) => (
                        <button
                            key={x.key}
                            type="button"
                            aria-pressed={i === at}
                            onClick={() => {
                                setAt(i);
                                setStep(0);
                                setPicked(true);
                                onPick?.(i);
                            }}
                            className={cn(
                                "h-[38px] rounded-full border px-4 text-[14px] font-semibold transition-colors",
                                i === at
                                    ? "border-foreground bg-foreground text-background"
                                    : "border-border bg-transparent text-foreground hover:bg-mk-hover",
                                ring(),
                            )}
                        >
                            {x.label}
                        </button>
                    ))}
                </div>

                <div className="flex flex-col gap-4 rounded-[24px] bg-foreground p-[18px] shadow-[0_30px_80px_rgba(28,28,26,0.22)]">
                    <div className="flex flex-wrap items-stretch gap-3.5">
                        <div className="flex h-[392px] min-w-[210px] max-w-[300px] flex-[1_1_236px] flex-col gap-2.5 overflow-hidden rounded-[22px] bg-card p-3 text-foreground max-[559px]:h-[296px] max-[559px]:max-w-none">
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                <span className="font-mono">{t.site}</span>
                                <span>{W.customer}</span>
                            </div>
                            <div className="font-display text-[17px] font-semibold leading-[1.2] tracking-[-0.02em]">
                                {t.biz}
                            </div>
                            {step === 0 ? (
                                <div
                                    key={`${t.key}-0`}
                                    className="mk-st-scene flex flex-col gap-2"
                                >
                                    <div className="text-[12px] text-muted-foreground">
                                        {t.pick}
                                    </div>
                                    {t.opts.map((o, i) => (
                                        <div
                                            key={o.t}
                                            className={cn(
                                                "flex items-center justify-between gap-2.5 rounded-[12px] px-3 py-2.5",
                                                i === 0
                                                    ? "border-[1.5px] border-foreground bg-background"
                                                    : "border border-border",
                                            )}
                                        >
                                            <div className="flex min-w-0 flex-col">
                                                <span className="text-[13px] font-semibold leading-[1.3]">
                                                    {o.t}
                                                </span>
                                                <span className="text-[11px] leading-[1.35] text-muted-foreground">
                                                    {o.s}
                                                </span>
                                            </div>
                                            <span className="whitespace-nowrap text-[13px] font-semibold">
                                                {o.p}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : null}
                            {step === 1 ? (
                                <div
                                    key={`${t.key}-1`}
                                    className="mk-st-scene flex flex-1 flex-col gap-2.5"
                                >
                                    <div className="flex flex-col gap-1.5 rounded-[12px] border border-border p-3">
                                        <div className="flex justify-between gap-2 text-[13px] font-semibold">
                                            <span>{t.item}</span>
                                            <span>{t.price}</span>
                                        </div>
                                        {t.lines.map((l) => (
                                            <div
                                                key={l}
                                                className="text-[11.5px] leading-[1.4] text-mk-copy"
                                            >
                                                {l}
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-auto text-center text-[11px] text-muted-foreground">
                                        {W.paidInto.replace("{biz}", t.biz)}
                                    </div>
                                    <div className="flex h-[42px] items-center justify-center rounded-[10px] bg-foreground text-[13px] font-semibold text-background motion-safe:animate-[mk-press_0.6s_ease-out_0.9s_both]">
                                        {t.pay}
                                    </div>
                                </div>
                            ) : null}
                            {step >= 2 ? (
                                <div
                                    key={`${t.key}-done`}
                                    className="mk-st-scene flex flex-1 flex-col items-center justify-center gap-2.5 text-center"
                                >
                                    <div className="flex size-[52px] items-center justify-center rounded-full bg-mk-pill-ok-bg">
                                        <Check
                                            aria-hidden
                                            strokeWidth={2.2}
                                            className="size-[26px] text-mk-ok"
                                        />
                                    </div>
                                    <div className="font-display text-[22px] font-semibold tracking-[-0.02em]">
                                        {t.price}
                                    </div>
                                    <div className="max-w-[18em] text-[12.5px] leading-[1.45] text-mk-copy">
                                        {t.done}
                                    </div>
                                    {step === 3 ? (
                                        <div className="mk-st-pop mt-1.5 flex items-center gap-2 rounded-[10px] border border-border px-2.5 py-2 text-left text-[11.5px]">
                                            <Mail
                                                aria-hidden
                                                className="size-4 text-mk-copy"
                                            />
                                            <span>
                                                {W.billIn.split("{bill}")[0]}
                                                <span className="font-mono">
                                                    {t.bill}
                                                </span>
                                                {W.billIn.split("{bill}")[1]}
                                            </span>
                                        </div>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>

                        <div className="relative flex h-[392px] min-w-0 flex-[1_1_300px] flex-col overflow-hidden rounded-[16px] bg-card text-foreground max-[559px]:h-auto max-[559px]:min-h-[392px]">
                            <div className="flex items-center gap-2.5 border-b border-neutral-100 px-4 py-3">
                                <SarohSymbol size={20} />
                                <span className="text-[13px] font-semibold">
                                    {t.biz}
                                </span>
                                <span className="ml-auto flex items-center gap-2 text-[12px] text-muted-foreground">
                                    {W.you}
                                    <span
                                        aria-hidden
                                        className="flex size-[26px] items-center justify-center rounded-full bg-foreground text-[10px] font-semibold text-background"
                                    >
                                        {initials(t.owner)}
                                    </span>
                                </span>
                            </div>
                            {list ? (
                                <>
                                    <div className="flex flex-col gap-0.5 px-4 pt-3.5">
                                        <div className="font-display text-[19px] font-semibold tracking-[-0.02em]">
                                            {t.dashTitle}
                                        </div>
                                        <div className="text-[12.5px] text-muted-foreground">
                                            {sold ? t.subB : t.subA}
                                        </div>
                                    </div>
                                    <div className="flex flex-col px-2 py-2.5">
                                        {sold ? (
                                            <Row
                                                key={`${t.key}-new`}
                                                row={t.nr}
                                                fresh
                                            />
                                        ) : null}
                                        {t.rows.map((r) => (
                                            <Row key={r.a} row={r} />
                                        ))}
                                    </div>
                                    {step === 3 ? (
                                        <div className="mk-st-pop absolute inset-x-0 bottom-4 flex justify-center">
                                            <span className="flex items-center gap-2 rounded-[10px] bg-foreground px-3.5 py-2.5 text-[12.5px] font-medium text-background shadow-[0_8px_24px_rgba(28,28,26,0.25)]">
                                                <Check
                                                    aria-hidden
                                                    className="size-3.5"
                                                />
                                                {t.toast}
                                            </span>
                                        </div>
                                    ) : null}
                                </>
                            ) : (
                                <div
                                    key={`${t.key}-4`}
                                    className="mk-st-scene flex flex-col gap-2.5 px-4 py-3.5"
                                >
                                    <div className="flex flex-col gap-0.5">
                                        <div className="text-[12px] text-muted-foreground">
                                            {W.morning}
                                        </div>
                                        <div className="font-display text-[19px] font-semibold tracking-[-0.02em]">
                                            {W.needs}
                                        </div>
                                    </div>
                                    {t.needs.map((n) => (
                                        <div
                                            key={n.a}
                                            className="mk-st-clean flex items-center gap-2.5 rounded-[12px] border border-neutral-100 px-3 py-[11px]"
                                        >
                                            <div className="flex min-w-0 flex-1 flex-col">
                                                <span className="text-[13px] font-semibold leading-[1.35]">
                                                    {n.a}
                                                </span>
                                                <span className="text-[11.5px] leading-[1.35] text-muted-foreground">
                                                    {n.b}
                                                </span>
                                            </div>
                                            <Pill tone={n.tone}>{n.st}</Pill>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-3.5">
                        <button
                            type="button"
                            aria-label={paused ? W.play : W.pause}
                            onClick={() => setPaused((p) => !p)}
                            className={cn(
                                "flex size-10 shrink-0 items-center justify-center rounded-full border border-mk-on-ink-line bg-transparent text-mk-on-ink transition-transform active:scale-95",
                                ring({ color: "paper" }),
                            )}
                        >
                            {paused ? (
                                <Play
                                    aria-hidden
                                    className="size-3.5 fill-current"
                                />
                            ) : (
                                <Pause
                                    aria-hidden
                                    className="size-3.5 fill-current"
                                />
                            )}
                        </button>
                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                            <div className="flex gap-1.5">
                                {t.caps.map((c, i) => (
                                    <button
                                        key={c}
                                        type="button"
                                        aria-label={`${W.step} ${i + 1}: ${c}`}
                                        aria-current={
                                            i === step ? "step" : undefined
                                        }
                                        onClick={() => setStep(i)}
                                        className={cn(
                                            "h-3.5 flex-1 bg-transparent py-[5px]",
                                            ring({ color: "paper" }),
                                        )}
                                    >
                                        <span className="block h-1 overflow-hidden rounded-full bg-mk-on-ink-line">
                                            {i <= step ? (
                                                <span
                                                    key={`${t.key}-${step}-${paused}`}
                                                    className={cn(
                                                        "block h-1 origin-left bg-mk-saffron",
                                                        i === step &&
                                                            !paused &&
                                                            "animate-[mk-fill_2.8s_linear_both] motion-reduce:animate-none",
                                                    )}
                                                />
                                            ) : null}
                                        </span>
                                    </button>
                                ))}
                            </div>
                            <div className="flex items-baseline justify-between gap-3">
                                <span
                                    key={`${t.key}-${step}`}
                                    className="mk-st-scene text-[14.5px] leading-[1.4] text-mk-on-ink"
                                >
                                    {t.caps[step]}
                                </span>
                                <span className="shrink-0 text-[12px] text-mk-on-ink-muted">
                                    {W.step} {step + 1} {W.of} {STEPS}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

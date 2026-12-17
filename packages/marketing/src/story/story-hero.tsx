"use client";

import { SarohSymbol } from "@saroh/ui/wordmark";
import type { ReactNode } from "react";
import { useRef, useState } from "react";

import { cn } from "../cn";
import { useAutoplay } from "../kit/autoplay";
import { ring } from "../ring";
import type { PillTone } from "./cards";
import { Pill } from "./cards";
import {
    BillMail,
    Chips,
    DemoControls,
    DoneScene,
    initials,
    PickRow,
    Toast,
} from "./parts";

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

const TRADE_CHIP = (on: boolean) =>
    cn(
        "h-[38px] rounded-full border px-4 text-[14px] font-semibold transition-colors",
        on
            ? "border-foreground bg-foreground text-background"
            : "border-border bg-transparent text-foreground hover:bg-mk-hover",
        ring(),
    );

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
                    <Chips
                        items={trades}
                        at={at}
                        chip={TRADE_CHIP}
                        onPick={(i) => {
                            setAt(i);
                            setStep(0);
                            setPicked(true);
                            onPick?.(i);
                        }}
                    />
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
                                        <PickRow
                                            key={o.t}
                                            on={i === 0}
                                            onLook="border-[1.5px] border-foreground bg-background"
                                            offLook="border border-border"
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
                                        </PickRow>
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
                                <DoneScene
                                    key={`${t.key}-done`}
                                    title={t.price}
                                    line={t.done}
                                    lineTone="text-mk-copy"
                                >
                                    {step === 3 ? (
                                        <BillMail
                                            text={W.billIn}
                                            bill={t.bill}
                                            iconTone="text-mk-copy"
                                        />
                                    ) : null}
                                </DoneScene>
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
                                        {initials(t.owner).toUpperCase()}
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
                                        <Toast>{t.toast}</Toast>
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

                    <DemoControls
                        paused={paused}
                        onPause={() => setPaused((p) => !p)}
                        step={step}
                        total={STEPS}
                        caps={t.caps}
                        onStep={setStep}
                        words={W}
                        runKey={t.key}
                        look="ink"
                    />
                </div>
            </div>
        </div>
    );
}

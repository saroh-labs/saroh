"use client";

import { SarohSymbol } from "@saroh/ui/wordmark";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

import { cn } from "../cn";
import { useAutoplay } from "../kit/autoplay";
import { ring } from "../ring";
import { Pill } from "./cards";
import type { HeroRow, HeroTrade, HeroWords } from "./story-hero";
import { StoryHero } from "./story-hero";

/** One example business, whole: the hero's run, its morning and its customer's story. */
export interface StoryTradeData extends HeroTrade {
    tagline: string;
    cust: string;
    first: string;
    /** The site's button word: "Join", "Book", "Order". */
    cta: string;
    date: string;
    baTitle: string;
    baText: string;
    unread: string;
    tool: string;
    msgs: readonly { who: string; t: string }[];
    clean: readonly HeroRow[];
    stats: readonly { k: string; v: string }[];
    hist: readonly { d: string; t: string }[];
}

/** Every word the sections say that is not the example business's own. `{x}` is filled from it. */
export interface StoryWords {
    hero: HeroWords;
    ba: {
        today: string;
        withSaroh: string;
        legend: string;
        showing: string;
        phone: string;
        calm: string;
        list: string;
        todayNote: string;
        withNote: string;
    };
    story: {
        title: string;
        lead: string;
        label: string;
        chapters: readonly { title: string; text: string; caption: string }[];
        received: string;
        paid: string;
        into: string;
        cut: string;
        nothing: string;
        invoice: string;
        emailed: string;
        from: string;
        to: string;
        date: string;
        total: string;
        customerOf: string;
    };
    money: {
        title: string;
        lead: string;
        pays: string;
        account: string;
        cut: string;
        nothing: string;
    };
}

const H2 =
    "m-0 font-display font-bold text-[clamp(34px,4vw,48px)] leading-[1.04] tracking-[-0.04em] [text-wrap:balance]";
const WRAP = "mx-auto max-w-[1184px] px-[clamp(20px,5vw,48px)]";
const CHIP = (on: boolean) =>
    cn(
        "h-[38px] rounded-full border px-4 text-[14px] font-semibold transition-colors duration-200",
        on
            ? "border-foreground bg-foreground text-background"
            : "border-border bg-transparent text-foreground hover:bg-neutral-100",
        ring(),
    );
const CARD =
    "mk-st-pop rounded-[16px] bg-card text-foreground shadow-[0_12px_32px_rgba(28,28,26,0.14)]";
const NOTE = "text-[13px] text-neutral-500";

const fill = (s: string, v: Record<string, string>) =>
    s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");

/** How long each side of the morning shows while it flips by itself. */
export const FLIP_MS = 5600;

/**
 * The story pages' body (boards "Live demo home" and its trade pages, owner
 * 12 and 13 Dec 2026): the hero and its demo, the same morning twice, one
 * customer's story beside a picture that stays in view, then the page's own
 * sections (`children`), and the payments band. One business at a time runs
 * through all of them: picking one in the hero or under the morning changes
 * them together. With one trade there is nothing to pick.
 */
export function StoryBody({
    trades,
    words: W,
    actions,
    children,
}: {
    trades: readonly StoryTradeData[];
    words: StoryWords;
    actions: ReactNode;
    /** The sections between the story and the payments band. */
    children?: ReactNode;
}) {
    const [at, setAt] = useState(0);
    const [side, setSide] = useState<"today" | "with">("today");
    const [flipped, setFlipped] = useState(false);
    const [ch, setCh] = useState(0);
    const root = useRef<HTMLDivElement>(null);
    const morning = useRef<HTMLDivElement>(null);
    const picture = useRef<HTMLDivElement>(null);
    useAutoplay(
        () => setSide((s) => (s === "today" ? "with" : "today")),
        FLIP_MS,
        { stopped: flipped, watch: morning },
    );

    useEffect(() => {
        const el = root.current;
        if (!el || typeof IntersectionObserver === "undefined") return;
        // The chapter beside the picture is the one that shows: the one whose
        // middle is nearest the picture's middle, not the one that just came
        // into view (owner, 14 Dec 2026).
        const marks = [...el.querySelectorAll<HTMLElement>("[data-chapter]")];
        let frame = 0;
        const sync = () => {
            frame = 0;
            const panel = picture.current?.getBoundingClientRect();
            // On a phone the chapters are chips, and this column is hidden.
            if (!panel || !marks[0]?.offsetParent) return;
            const middle = panel.top + panel.height / 2;
            let best = 0;
            let gap = Infinity;
            marks.forEach((m, i) => {
                const r = m.getBoundingClientRect();
                const d = Math.abs(r.top + r.height / 2 - middle);
                if (d < gap) {
                    gap = d;
                    best = i;
                }
            });
            setCh(best);
        };
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(sync);
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        // A section rises once, the first time it is seen.
        const seen = new IntersectionObserver(
            (entries) => {
                for (const e of entries) {
                    if (!e.isIntersecting) continue;
                    (e.target as HTMLElement).dataset.seen = "true";
                    seen.unobserve(e.target);
                }
            },
            { threshold: 0.12 },
        );
        el.querySelectorAll(".mk-st-rv").forEach((c) => seen.observe(c));
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
            cancelAnimationFrame(frame);
            seen.disconnect();
        };
    }, []);

    const t = trades[at];
    const v = {
        cust: t.cust,
        first: t.first,
        biz: t.biz,
        label: t.label,
        tool: t.tool,
    };
    const chapters = W.story.chapters;

    const pictures = [
        <div key="found" className={cn(CARD, "overflow-hidden")}>
            <div className="flex items-center gap-2 border-b border-neutral-100 bg-neutral-50 px-3.5 py-2.5">
                <span className="size-[9px] rounded-full bg-border" />
                <span className="size-[9px] rounded-full bg-border" />
                <span className="ml-2 flex-1 rounded-full border border-neutral-100 bg-card px-3 py-1 font-mono text-[12px] text-neutral-600">
                    {t.site}
                </span>
            </div>
            <div className="flex flex-col gap-1.5 bg-mk-site px-6 py-[26px] text-background">
                <div className="font-serif text-[30px] leading-[1.1]">
                    {t.biz}
                </div>
                <div className="text-[14px] text-mk-site-muted">
                    {t.tagline}
                </div>
            </div>
            <div className="flex flex-col gap-2 p-4">
                {t.opts.map((o) => (
                    <div
                        key={o.t}
                        className="flex items-center gap-3 rounded-[12px] border border-neutral-100 px-3.5 py-3"
                    >
                        <div className="flex min-w-0 flex-1 flex-col">
                            <span className="text-[15px] font-semibold">
                                {o.t}
                            </span>
                            <span className="text-[12.5px] text-neutral-500">
                                {o.s}
                            </span>
                        </div>
                        <span className="text-[15px] font-semibold">{o.p}</span>
                        <span className="rounded-[8px] bg-mk-site px-3 py-[7px] text-[13px] font-semibold text-white">
                            {t.cta}
                        </span>
                    </div>
                ))}
            </div>
        </div>,
        <div
            key="picked"
            className="mk-st-pop flex w-[min(100%,320px)] flex-col gap-3 self-center rounded-[28px] bg-card p-[18px] text-foreground shadow-[0_12px_32px_rgba(28,28,26,0.14)]"
        >
            <div className="font-mono text-[11px] text-neutral-500">
                {t.site}
            </div>
            <div className="font-display text-[20px] font-semibold tracking-[-0.02em]">
                {t.pick}
            </div>
            {t.opts.map((o, i) => (
                <div
                    key={o.t}
                    className={cn(
                        "flex items-center justify-between gap-2.5 rounded-[12px] px-3 py-2.5",
                        i === 0
                            ? "border-[1.5px] border-foreground bg-neutral-50"
                            : "border border-mk-line-soft",
                    )}
                >
                    <div className="flex min-w-0 flex-col">
                        <span className="text-[14px] font-semibold">{o.t}</span>
                        <span className="text-[12px] text-neutral-500">
                            {o.s}
                        </span>
                    </div>
                    <span className="text-[14px] font-semibold">{o.p}</span>
                </div>
            ))}
            <div className="flex flex-col gap-0.5 border-t border-dashed border-border pt-2.5">
                {t.lines.map((l) => (
                    <span key={l} className="text-[13px] text-neutral-700">
                        {l}
                    </span>
                ))}
            </div>
            <div className="flex h-[46px] items-center justify-center rounded-[12px] bg-foreground text-[14px] font-semibold text-background">
                {t.pay}
            </div>
        </div>,
        <div key="paid" className={cn(CARD, "flex flex-col gap-[18px] p-7")}>
            <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-full bg-mk-pill-ok-bg">
                    <Check
                        aria-hidden
                        strokeWidth={2.2}
                        className="size-[22px] text-mk-ok"
                    />
                </div>
                <div className="flex flex-col">
                    <span className="text-[13px] text-neutral-500">
                        {W.story.received}
                    </span>
                    <span className="font-display text-[32px] font-semibold leading-[1.1] tracking-[-0.03em]">
                        {t.price}
                    </span>
                </div>
            </div>
            <div className="flex flex-col rounded-[12px] border border-neutral-100">
                <div className="flex justify-between gap-3 px-3.5 py-3 text-[14px]">
                    <span className="text-neutral-600">
                        {fill(W.story.paid, v)}
                    </span>
                    <span className="font-semibold">{t.price}</span>
                </div>
                <div className="flex justify-between gap-3 border-t border-neutral-100 px-3.5 py-3 text-[14px]">
                    <span className="text-neutral-600">
                        {fill(W.story.into, v)}
                    </span>
                    <span className="font-semibold">{t.price}</span>
                </div>
                <div className="flex justify-between gap-3 rounded-b-[12px] border-t border-neutral-100 bg-brand-50 px-3.5 py-3 text-[14px]">
                    <span className="text-neutral-600">{W.story.cut}</span>
                    <span className="font-semibold text-brand-700">
                        {W.story.nothing}
                    </span>
                </div>
            </div>
        </div>,
        <div key="billed" className={cn(CARD, "flex flex-col gap-4 p-7")}>
            <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col">
                    <span className="text-[12px] font-semibold text-neutral-500">
                        {W.story.invoice}
                    </span>
                    <span className="font-mono text-[15px]">{t.bill}</span>
                </div>
                <Pill tone="ok">{W.story.emailed}</Pill>
            </div>
            <div className="flex flex-wrap gap-5 text-[14px]">
                {(
                    [
                        [W.story.from, t.biz, "flex-[1_1_140px]"],
                        [W.story.to, t.cust, "flex-[1_1_140px]"],
                        [W.story.date, t.date, "flex-[1_1_100px]"],
                    ] as const
                ).map(([k, val, basis]) => (
                    <div key={k} className={cn("flex flex-col", basis)}>
                        <span className="text-[12px] text-neutral-500">
                            {k}
                        </span>
                        <span className="font-semibold">{val}</span>
                    </div>
                ))}
            </div>
            <div className="flex justify-between gap-3 border-y border-neutral-100 py-3 text-[14px]">
                <span>{t.item}</span>
                <span className="font-semibold">{t.price}</span>
            </div>
            <div className="flex items-baseline justify-between gap-3">
                <span className="text-[13px] text-neutral-500">
                    {W.story.total}
                </span>
                <span className="font-display text-[26px] font-semibold tracking-[-0.02em]">
                    {t.price}
                </span>
            </div>
        </div>,
        <div key="back" className={cn(CARD, "flex flex-col gap-[18px] p-6")}>
            <div className="flex items-center gap-3">
                <span
                    aria-hidden
                    className="flex size-12 items-center justify-center rounded-full bg-neutral-200 text-[16px] font-semibold text-foreground"
                >
                    {t.cust
                        .split(" ")
                        .map((w) => w.charAt(0))
                        .slice(0, 2)
                        .join("")}
                </span>
                <div className="flex flex-col">
                    <span className="font-display text-[22px] font-semibold leading-[1.2] tracking-[-0.02em]">
                        {t.cust}
                    </span>
                    <span className="text-[13px] text-neutral-500">
                        {fill(W.story.customerOf, v)}
                    </span>
                </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
                {t.stats.map((s) => (
                    <div
                        key={s.k}
                        className="flex flex-col rounded-[12px] bg-neutral-50 p-3"
                    >
                        <span className="text-[12px] text-neutral-500">
                            {s.k}
                        </span>
                        <span className="font-display text-[20px] font-semibold tracking-[-0.02em]">
                            {s.v}
                        </span>
                    </div>
                ))}
            </div>
            <div className="flex flex-col">
                {t.hist.map((h) => (
                    <div
                        key={h.d}
                        className="flex gap-3.5 border-t border-mk-line-faint py-2.5 text-[14px]"
                    >
                        <span className="w-14 flex-none pt-0.5 font-mono text-[12.5px] text-neutral-500">
                            {h.d}
                        </span>
                        <span>{h.t}</span>
                    </div>
                ))}
            </div>
        </div>,
    ];

    return (
        <div ref={root} className="text-foreground">
            <StoryHero
                trades={trades}
                words={W.hero}
                actions={actions}
                onPick={setAt}
            />

            <section className="mk-st-rv border-y border-mk-line-soft bg-card">
                <div
                    className={cn(
                        WRAP,
                        "flex flex-wrap items-center gap-14 py-[104px] max-[759px]:py-14",
                    )}
                >
                    <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-[18px]">
                        <h2 className={H2}>{t.baTitle}</h2>
                        <p className="m-0 max-w-[42ch] text-[18px] leading-[1.6] text-mk-copy">
                            {t.baText}
                        </p>
                        <div className="flex flex-wrap items-center gap-3">
                            <div
                                role="group"
                                aria-label={W.ba.legend}
                                className="inline-flex gap-0.5 rounded-[10px] bg-muted p-[3px]"
                            >
                                {(
                                    [
                                        ["today", W.ba.today],
                                        ["with", W.ba.withSaroh],
                                    ] as const
                                ).map(([key, label]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        aria-pressed={side === key}
                                        onClick={() => {
                                            setSide(key);
                                            setFlipped(true);
                                        }}
                                        className={cn(
                                            "h-8 rounded-[8px] px-3.5 text-[13px] font-semibold transition-colors duration-200",
                                            side === key
                                                ? "bg-card text-foreground shadow-[0_1px_2px_rgba(28,28,26,0.12)]"
                                                : "bg-transparent text-neutral-600 hover:text-foreground",
                                            ring(),
                                        )}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                            {trades.length > 1 ? (
                                <span className={NOTE}>
                                    {fill(W.ba.showing, v)}
                                </span>
                            ) : null}
                        </div>
                        {trades.length > 1 ? (
                            <div className="flex flex-wrap gap-1.5">
                                {trades.map((x, i) => (
                                    <button
                                        key={x.key}
                                        type="button"
                                        aria-pressed={i === at}
                                        onClick={() => {
                                            setAt(i);
                                            setFlipped(true);
                                        }}
                                        className={CHIP(i === at)}
                                    >
                                        {x.label}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>
                    <div
                        ref={morning}
                        className="flex min-h-[420px] min-w-0 flex-[1.1_1_440px] flex-col gap-2.5 rounded-[24px] bg-background p-6"
                    >
                        {side === "today" ? (
                            <>
                                <div className="flex items-center justify-between gap-2.5 pb-1.5">
                                    <span className="text-[13px] font-semibold text-neutral-600">
                                        {W.ba.phone}
                                    </span>
                                    <Pill tone="bad">{t.unread}</Pill>
                                </div>
                                <div
                                    key={`${t.key}-msgs`}
                                    className="flex flex-col gap-2.5"
                                >
                                    {t.msgs.map((m) => (
                                        <div
                                            key={m.who}
                                            className="mk-st-msg flex max-w-[86%] flex-col gap-0.5 self-start rounded-[16px_16px_16px_4px] border border-mk-line-soft bg-card px-3.5 py-2.5"
                                        >
                                            <span className="text-[12px] font-semibold text-neutral-500">
                                                {m.who}
                                            </span>
                                            <span className="text-[15px] leading-[1.45]">
                                                {m.t}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                                <div className={cn(NOTE, "mt-auto")}>
                                    {fill(W.ba.todayNote, v)}
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="flex items-center justify-between gap-2.5 pb-1.5">
                                    <span className="text-[13px] font-semibold text-neutral-600">
                                        {W.ba.list}
                                    </span>
                                    <Pill tone="ok">{W.ba.calm}</Pill>
                                </div>
                                <div
                                    key={`${t.key}-clean`}
                                    className="flex flex-col rounded-[16px] border border-mk-line-soft bg-card px-3.5 py-1.5"
                                >
                                    {t.clean.map((c) => (
                                        <div
                                            key={c.a}
                                            className="mk-st-clean flex items-center gap-3 border-b border-mk-line-faint py-3.5"
                                        >
                                            <div className="flex min-w-0 flex-1 flex-col">
                                                <span className="text-[15px] font-semibold leading-[1.35]">
                                                    {c.a}
                                                </span>
                                                <span className="text-[13px] leading-[1.4] text-neutral-500">
                                                    {c.b}
                                                </span>
                                            </div>
                                            <Pill tone={c.tone}>{c.st}</Pill>
                                        </div>
                                    ))}
                                </div>
                                <div className={cn(NOTE, "mt-auto")}>
                                    {W.ba.withNote}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </section>

            <section
                id="story"
                className={cn(
                    WRAP,
                    "scroll-mt-24 pb-16 pt-28 max-[759px]:pt-14",
                )}
            >
                <div className="mk-st-rv flex max-w-[760px] flex-col gap-3.5 pb-8">
                    <h2 className={H2}>{W.story.title}</h2>
                    <p className="m-0 text-[18px] leading-[1.6] text-mk-copy">
                        {fill(W.story.lead, v)}
                    </p>
                </div>
                <div className="flex flex-wrap items-start gap-12">
                    <div className="min-w-0 flex-[1_1_340px] flex-col max-[880px]:hidden min-[881px]:flex">
                        {chapters.map((c, i) => (
                            <div
                                key={c.title}
                                data-chapter={i}
                                className="flex min-h-[440px] flex-col justify-center gap-3 py-6"
                            >
                                <button
                                    type="button"
                                    aria-pressed={i === ch}
                                    onClick={(e) =>
                                        e.currentTarget.parentElement?.scrollIntoView(
                                            { block: "center" },
                                        )
                                    }
                                    className={cn(
                                        "self-start bg-transparent p-0 text-left font-display text-[clamp(34px,4vw,52px)] font-bold leading-[1.02] tracking-[-0.045em] transition-colors duration-200",
                                        i === ch
                                            ? "text-foreground"
                                            : "text-neutral-400",
                                        ring(),
                                    )}
                                >
                                    {c.title}
                                </button>
                                <p
                                    className={cn(
                                        "m-0 max-w-[38ch] text-[18px] leading-[1.6]",
                                        i === ch
                                            ? "text-mk-copy"
                                            : "text-neutral-500",
                                    )}
                                >
                                    {fill(c.text, v)}
                                </p>
                            </div>
                        ))}
                    </div>
                    <div className="hidden min-w-0 flex-[1_1_100%] flex-col gap-3 max-[880px]:flex">
                        <div
                            role="group"
                            aria-label={W.story.label}
                            className="flex flex-wrap gap-1.5"
                        >
                            {chapters.map((c, i) => (
                                <button
                                    key={c.title}
                                    type="button"
                                    aria-pressed={i === ch}
                                    onClick={() => setCh(i)}
                                    className={CHIP(i === ch)}
                                >
                                    {c.title}
                                </button>
                            ))}
                        </div>
                        <p className="m-0 text-[17px] leading-[1.6] text-mk-copy">
                            {fill(chapters[ch].text, v)}
                        </p>
                    </div>
                    <div className="min-w-0 flex-[1.25_1_460px] min-[881px]:sticky min-[881px]:top-[88px]">
                        <div
                            ref={picture}
                            className="flex min-h-[520px] flex-col gap-4 rounded-[24px] bg-muted p-[clamp(16px,3vw,32px)] max-[880px]:min-h-0"
                        >
                            <div aria-hidden className="flex gap-1.5">
                                {chapters.map((c, i) => (
                                    <span
                                        key={c.title}
                                        className={cn(
                                            "h-1 flex-1 rounded-full",
                                            i <= ch
                                                ? "bg-foreground"
                                                : "bg-border",
                                        )}
                                    />
                                ))}
                            </div>
                            <div key={`${t.key}-${ch}`} className="contents">
                                {pictures[ch]}
                                <div
                                    className={cn(
                                        NOTE,
                                        ch === 1 && "text-center",
                                    )}
                                >
                                    {fill(chapters[ch].caption, v)}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {children}

            <section
                className={cn(WRAP, "mk-st-rv pb-28 pt-16 max-[759px]:pb-16")}
            >
                <div className="flex flex-col gap-12 rounded-[24px] bg-foreground p-[clamp(32px,6vw,72px)] text-background">
                    <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
                        <h2 className="m-0 flex-[1_1_420px] font-display text-[clamp(34px,4vw,52px)] font-bold leading-[1.02] tracking-[-0.045em] [text-wrap:balance]">
                            {W.money.title}
                        </h2>
                        <p className="m-0 max-w-[44ch] flex-[1_1_320px] text-[17px] leading-[1.6] text-mk-on-ink-soft">
                            {W.money.lead}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-[18px]">
                        <div className="flex flex-[0_1_220px] flex-col gap-1 rounded-[16px] border border-neutral-600 px-5 py-[18px]">
                            <span className="text-[13px] text-neutral-300">
                                {fill(W.money.pays, v)}
                            </span>
                            <span className="font-display text-[30px] font-semibold tracking-[-0.03em]">
                                {t.price}
                            </span>
                        </div>
                        <div className="relative h-0.5 min-w-[120px] flex-[1_1_140px] bg-neutral-600">
                            <span aria-hidden className="mk-st-dot" />
                        </div>
                        <div className="mk-st-live flex flex-[0_1_260px] flex-col gap-1 rounded-[16px] bg-background px-5 py-[18px] text-[hsl(var(--foreground))]">
                            <span className="text-[13px] text-neutral-600">
                                {fill(W.money.account, v)}
                            </span>
                            <span className="font-display text-[30px] font-semibold tracking-[-0.03em]">
                                {t.price}
                            </span>
                        </div>
                        <div className="flex flex-[1_1_200px] items-center gap-3 rounded-[16px] border border-dashed border-neutral-500 px-[18px] py-3.5">
                            <span className="flex [--foreground:var(--background)]">
                                <SarohSymbol size={20} />
                            </span>
                            <div className="flex flex-col">
                                <span className="text-[13px] text-neutral-300">
                                    {W.money.cut}
                                </span>
                                <span className="font-display text-[22px] font-semibold text-mk-saffron">
                                    {W.money.nothing}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}

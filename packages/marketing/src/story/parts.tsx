import { Check, Mail, Pause, Play } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { useEffect } from "react";

import { cn } from "../cn";
import { ring } from "../ring";
import type { PillTone } from "./cards";
import { Pill } from "./cards";

/*
 * The pieces the story pages share (DEC-195): the home and trade pages
 * (story-body, story-hero) and the gym page (gym-story) draw them from here.
 * Where the boards differ (the gym page keeps its first greys and sizes), the
 * difference is a prop, so each page draws what it drew before.
 */

export const H2 =
    "m-0 font-display font-bold text-[clamp(34px,4vw,48px)] leading-[1.04] tracking-[-0.04em] [text-wrap:balance]";
export const WRAP = "mx-auto max-w-[1184px] px-[clamp(20px,5vw,48px)]";
export const CARD =
    "mk-st-pop rounded-[16px] bg-card text-foreground shadow-[0_12px_32px_rgba(28,28,26,0.14)]";
export const NOTE = "text-[13px] text-neutral-500";
export const CHIP = (on: boolean) =>
    cn(
        "h-[38px] rounded-full border px-4 text-[14px] font-semibold transition-colors duration-200",
        on
            ? "border-foreground bg-foreground text-background"
            : "border-border bg-transparent text-foreground hover:bg-neutral-100",
        ring(),
    );

/** The first letters of a name's first two words: "Priya Shah" → "PS". */
export const initials = (name: string) =>
    name
        .split(" ")
        .map((w) => w.charAt(0))
        .slice(0, 2)
        .join("");

/**
 * The story's scroll: the chapter beside the picture is the one that shows,
 * the one whose middle is nearest the picture's middle, not the one that
 * just came into view (owner, 14 Dec 2026). A `.mk-st-rv` section rises
 * once, the first time it is seen; `onSeen` hears each one.
 */
export function useStoryScroll(
    root: RefObject<HTMLElement | null>,
    picture: RefObject<HTMLElement | null>,
    setCh: (i: number) => void,
    onSeen?: (el: HTMLElement) => void,
) {
    useEffect(() => {
        const el = root.current;
        if (!el || typeof IntersectionObserver === "undefined") return;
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
        const seen = new IntersectionObserver(
            (entries) => {
                for (const e of entries) {
                    if (!e.isIntersecting) continue;
                    const t = e.target as HTMLElement;
                    t.dataset.seen = "true";
                    onSeen?.(t);
                    seen.unobserve(t);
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
        // Once, on mount, as the pages' own effect ran: refs and setters hold.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
}

/** Buttons that pick one of a row: the trades, or the story's chapters on a phone. */
export function Chips({
    items,
    at,
    onPick,
    chip = CHIP,
}: {
    items: readonly { key: string; label: string }[];
    at: number;
    onPick: (i: number) => void;
    chip?: (on: boolean) => string;
}) {
    return (
        <>
            {items.map((x, i) => (
                <button
                    key={x.key}
                    type="button"
                    aria-pressed={i === at}
                    onClick={() => onPick(i)}
                    className={chip(i === at)}
                >
                    {x.label}
                </button>
            ))}
        </>
    );
}

/** One choice on the customer's phone: the first is the one picked. */
export function PickRow({
    on,
    onLook,
    offLook,
    children,
}: {
    on: boolean;
    onLook: string;
    offLook: string;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                "flex items-center justify-between gap-2.5 rounded-[12px] px-3 py-2.5",
                on ? onLook : offLook,
            )}
        >
            {children}
        </div>
    );
}

/** The business's own site in a browser: its name, its line, its choices. */
export function SiteCard({
    url,
    biz,
    tagline,
    opts,
    cta,
    headPad,
}: {
    url: string;
    biz: string;
    tagline: string;
    opts: readonly { t: string; s: string; p: string }[];
    cta: string;
    /** The coloured head's padding. */
    headPad: string;
}) {
    return (
        <div className={cn(CARD, "overflow-hidden")}>
            <div className="flex items-center gap-2 border-b border-neutral-100 bg-neutral-50 px-3.5 py-2.5">
                <span className="size-[9px] rounded-full bg-border" />
                <span className="size-[9px] rounded-full bg-border" />
                <span className="ml-2 flex-1 rounded-full border border-neutral-100 bg-card px-3 py-1 font-mono text-[12px] text-neutral-600">
                    {url}
                </span>
            </div>
            <div
                className={cn(
                    "flex flex-col gap-1.5 bg-mk-site",
                    headPad,
                    "text-background",
                )}
            >
                <div className="font-serif text-[30px] leading-[1.1]">
                    {biz}
                </div>
                <div className="text-[14px] text-mk-site-muted">{tagline}</div>
            </div>
            <div className="flex flex-col gap-2 p-4">
                {opts.map((o) => (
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
                            {cta}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

/** A customer's history, one dated line each. */
export function History({
    hist,
}: {
    hist: readonly { d: string; t: string }[];
}) {
    return (
        <div className="flex flex-col">
            {hist.map((h) => (
                <div
                    key={`${h.d} ${h.t}`}
                    className="flex gap-3.5 border-t border-mk-line-faint py-2.5 text-[14px]"
                >
                    <span className="w-14 flex-none pt-0.5 font-mono text-[12.5px] text-neutral-500">
                        {h.d}
                    </span>
                    <span>{h.t}</span>
                </div>
            ))}
        </div>
    );
}

/** The phone once paid: the tick, the headline, the line under it. */
export function DoneScene({
    title,
    line,
    lineTone,
    children,
}: {
    title: ReactNode;
    line: ReactNode;
    /** The line's colour class. */
    lineTone: string;
    children?: ReactNode;
}) {
    return (
        <div className="mk-st-scene flex flex-1 flex-col items-center justify-center gap-2.5 text-center">
            <div className="flex size-[52px] items-center justify-center rounded-full bg-mk-pill-ok-bg">
                <Check
                    aria-hidden
                    strokeWidth={2.2}
                    className="size-[26px] text-mk-ok"
                />
            </div>
            <div className="font-display text-[22px] font-semibold tracking-[-0.02em]">
                {title}
            </div>
            <div
                className={cn(
                    "max-w-[18em] text-[12.5px] leading-[1.45]",
                    lineTone,
                )}
            >
                {line}
            </div>
            {children}
        </div>
    );
}

/** "Bill {bill} in your email", the bill's number in mono. */
export function BillMail({
    text,
    bill,
    iconTone,
}: {
    text: string;
    bill: string;
    iconTone: string;
}) {
    const parts = text.split("{bill}");
    return (
        <div className="mk-st-pop mt-1.5 flex items-center gap-2 rounded-[10px] border border-border px-2.5 py-2 text-left text-[11.5px]">
            <Mail aria-hidden className={cn("size-4", iconTone)} />
            <span>
                {parts[0]}
                <span className="font-mono">{bill}</span>
                {parts[1]}
            </span>
        </div>
    );
}

/** The owner's screen's toast. */
export function Toast({ children }: { children: ReactNode }) {
    return (
        <div className="mk-st-pop absolute inset-x-0 bottom-4 flex justify-center">
            <span className="flex items-center gap-2 rounded-[10px] bg-foreground px-3.5 py-2.5 text-[12.5px] font-medium text-background shadow-[0_8px_24px_rgba(28,28,26,0.25)]">
                <Check aria-hidden className="size-3.5" />
                {children}
            </span>
        </div>
    );
}

const LOOK = {
    ink: {
        button: "border-mk-on-ink-line bg-transparent text-mk-on-ink",
        track: "bg-mk-on-ink-line",
        caption: "mk-st-scene text-[14.5px] leading-[1.4] text-mk-on-ink",
        count: "text-mk-on-ink-muted",
    },
    grey: {
        button: "border-neutral-600 bg-transparent text-background",
        track: "bg-neutral-600",
        caption: "text-[14.5px] leading-[1.4] text-background",
        count: "text-neutral-300",
    },
};

/** The demo's play button, its step bars and the step's sentence. */
export function DemoControls({
    paused,
    onPause,
    step,
    total,
    caps,
    onStep,
    words: W,
    legend,
    runKey,
    look,
}: {
    paused: boolean;
    onPause: () => void;
    step: number;
    total: number;
    caps: readonly string[];
    onStep: (i: number) => void;
    words: { play: string; pause: string; step: string; of: string };
    /** Names the bars as a group. */
    legend?: string;
    /** The run's key: a new one restarts the bar and the sentence. */
    runKey?: string;
    /** The hero's on-ink tokens; the gym page keeps its first greys. */
    look: keyof typeof LOOK;
}) {
    const L = LOOK[look];
    const run = runKey ? `${runKey}-` : "";
    return (
        <div className="flex items-center gap-3.5">
            <button
                type="button"
                aria-label={paused ? W.play : W.pause}
                onClick={onPause}
                className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-full border",
                    L.button,
                    "transition-transform active:scale-95",
                    ring({ color: "paper" }),
                )}
            >
                {paused ? (
                    <Play aria-hidden className="size-3.5 fill-current" />
                ) : (
                    <Pause aria-hidden className="size-3.5 fill-current" />
                )}
            </button>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div
                    role={legend ? "group" : undefined}
                    aria-label={legend}
                    className="flex gap-1.5"
                >
                    {caps.map((c, i) => (
                        <button
                            key={c}
                            type="button"
                            aria-label={`${W.step} ${i + 1}: ${c}`}
                            aria-current={i === step ? "step" : undefined}
                            onClick={() => onStep(i)}
                            className={cn(
                                "h-3.5 flex-1 bg-transparent py-[5px]",
                                ring({ color: "paper" }),
                            )}
                        >
                            <span
                                className={cn(
                                    "block h-1 overflow-hidden rounded-full",
                                    L.track,
                                )}
                            >
                                {i <= step ? (
                                    <span
                                        key={`${run}${step}-${paused}`}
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
                        key={runKey ? `${runKey}-${step}` : undefined}
                        className={L.caption}
                    >
                        {caps[step]}
                    </span>
                    <span className={cn("shrink-0 text-[12px]", L.count)}>
                        {W.step} {step + 1} {W.of} {total}
                    </span>
                </div>
            </div>
        </div>
    );
}

/** A two-sided section: the words and a toggle on one side, `children` on the other. */
export function MorningSection({
    title,
    lead,
    controls,
    children,
}: {
    title: ReactNode;
    lead: ReactNode;
    /** Under the lead: the toggle and anything with it. */
    controls: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="mk-st-rv border-y border-mk-line-soft bg-card">
            <div
                className={cn(
                    WRAP,
                    "flex flex-wrap items-center gap-14 py-[104px] max-[759px]:py-14",
                )}
            >
                <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-[18px]">
                    <h2 className={H2}>{title}</h2>
                    <p className="m-0 max-w-[42ch] text-[18px] leading-[1.6] text-mk-copy">
                        {lead}
                    </p>
                    {controls}
                </div>
                {children}
            </div>
        </section>
    );
}

export type Side = "today" | "with";

/** "Today" or "With Saroh": which side of the morning shows. */
export function SideToggle({
    legend,
    today,
    withSaroh,
    side,
    onPick,
}: {
    legend: string;
    today: string;
    withSaroh: string;
    side: Side;
    onPick: (side: Side) => void;
}) {
    return (
        <div
            role="group"
            aria-label={legend}
            className="inline-flex gap-0.5 rounded-[10px] bg-muted p-[3px]"
        >
            {(
                [
                    ["today", today],
                    ["with", withSaroh],
                ] as const
            ).map(([key, label]) => (
                <button
                    key={key}
                    type="button"
                    aria-pressed={side === key}
                    onClick={() => onPick(key)}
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
    );
}

/** The calm list "with Saroh": each row its status. */
export function CleanList({
    rows,
}: {
    rows: readonly { a: string; b: string; st: string; tone: PillTone }[];
}) {
    return (
        <div className="flex flex-col rounded-[16px] border border-mk-line-soft bg-card px-3.5 py-1.5">
            {rows.map((c) => (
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
    );
}

/**
 * One customer followed through: the chapters down one side (chips on a
 * phone), and beside them a picture that stays in view. `ch` is the
 * chapter showing; `useStoryScroll` moves it as the page scrolls.
 */
export function StorySection({
    title,
    lead,
    label,
    chapters,
    ch,
    setCh,
    pictureRef,
    minH,
    pictureKey,
    picture,
    captionClass,
}: {
    title: ReactNode;
    lead: ReactNode;
    label: string;
    /** Words already filled in; `when` is the gym's date over a chapter. */
    chapters: readonly {
        when?: string;
        title: string;
        text: string;
        caption: string;
    }[];
    ch: number;
    setCh: (i: number) => void;
    pictureRef: RefObject<HTMLDivElement | null>;
    /** The picture panel's least height. */
    minH: string;
    pictureKey: string | number;
    picture: ReactNode;
    captionClass?: string;
}) {
    return (
        <section
            id="story"
            className={cn(WRAP, "scroll-mt-24 pb-16 pt-28 max-[759px]:pt-14")}
        >
            <div className="mk-st-rv flex max-w-[760px] flex-col gap-3.5 pb-8">
                <h2 className={H2}>{title}</h2>
                <p className="m-0 text-[18px] leading-[1.6] text-mk-copy">
                    {lead}
                </p>
            </div>
            <div className="flex flex-wrap items-start gap-12">
                <div className="min-w-0 flex-[1_1_340px] flex-col max-[880px]:hidden min-[881px]:flex">
                    {chapters.map((c, i) => (
                        <div
                            key={c.title}
                            data-chapter={i}
                            className={cn(
                                "flex min-h-[440px] flex-col justify-center",
                                c.when ? "gap-2.5" : "gap-3",
                                "py-6",
                            )}
                        >
                            {c.when ? (
                                <span
                                    className={cn(
                                        "font-mono text-[13px]",
                                        i === ch
                                            ? "text-brand-700"
                                            : "text-neutral-500",
                                    )}
                                >
                                    {c.when}
                                </span>
                            ) : null}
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
                                        : "text-neutral-500",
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
                                {c.text}
                            </p>
                        </div>
                    ))}
                </div>
                <div className="hidden min-w-0 flex-[1_1_100%] flex-col gap-3 max-[880px]:flex">
                    <div
                        role="group"
                        aria-label={label}
                        className="flex flex-wrap gap-1.5"
                    >
                        <Chips
                            items={chapters.map((c) => ({
                                key: c.title,
                                label: c.title,
                            }))}
                            at={ch}
                            onPick={setCh}
                        />
                    </div>
                    <p className="m-0 text-[17px] leading-[1.6] text-mk-copy">
                        {chapters[ch].text}
                    </p>
                </div>
                <div className="min-w-0 flex-[1.25_1_460px] min-[881px]:sticky min-[881px]:top-[88px]">
                    <div
                        ref={pictureRef}
                        className={cn(
                            "flex",
                            minH,
                            "flex-col gap-4 rounded-[24px] bg-muted p-[clamp(16px,3vw,32px)] max-[880px]:min-h-0",
                        )}
                    >
                        <div aria-hidden className="flex gap-1.5">
                            {chapters.map((c, i) => (
                                <span
                                    key={c.title}
                                    className={cn(
                                        "h-1 flex-1 rounded-full",
                                        i <= ch ? "bg-foreground" : "bg-border",
                                    )}
                                />
                            ))}
                        </div>
                        <div key={pictureKey} className="contents">
                            {picture}
                            <div className={cn(NOTE, captionClass)}>
                                {chapters[ch].caption}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

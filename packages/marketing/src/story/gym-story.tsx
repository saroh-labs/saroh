"use client";

import { SarohSymbol } from "@saroh/ui/wordmark";
import { Check, Mail, Pause, Play } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

import { cn } from "../cn";
import { useAutoplay } from "../kit/autoplay";
import { ring } from "../ring";
import type { PillTone } from "./cards";
import { Pill } from "./cards";

interface Row {
    a: string;
    b: string;
    m?: string;
    st: string;
    tone: PillTone;
}
interface Plan {
    t: string;
    s: string;
    p: string;
}

/** The gym page's words and its example gym, whole (the site's `gym-story.ts`). */
export interface GymStoryData {
    hero: {
        eyebrow: string;
        before: string;
        mark: string;
        lede: string;
        legend: string;
        play: string;
        pause: string;
        step: string;
        of: string;
        site: string;
        member: string;
        biz: string;
        owner: string;
        you: string;
        pick: string;
        item: string;
        price: string;
        lines: readonly string[];
        paidInto: string;
        pay: string;
        joined: string;
        joinedLine: string;
        bill: string;
        billIn: string;
        toast: string;
        renewedAt: string;
        renewed: string;
        renewedLine: string;
        dash: {
            dec: string;
            jan: string;
            before: string;
            after: string;
            janSub: string;
            from: number;
            to: number;
            janTo: number;
        };
        newRow: {
            a: string;
            m: string;
            dec: { b: string; st: string };
            jan: { b: string; st: string };
        };
        decRows: readonly Row[];
        janRows: readonly Row[];
        caps: readonly string[];
    };
    plans: readonly Plan[];
    feeDay: {
        title: string;
        lead: string;
        today: string;
        withSaroh: string;
        legend: string;
        flips: string;
        phone: string;
        unread: string;
        msgs: readonly { who: string; t: string }[];
        registerTitle: string;
        register: readonly { n: string; v: string }[];
        todayNote: string;
        list: string;
        calm: string;
        clean: readonly Row[];
        withNote: string;
    };
    month: {
        title: string;
        lead: string;
        label: string;
        chapters: readonly {
            when: string;
            title: string;
            text: string;
            caption: string;
        }[];
        joinAt: string;
        tagline: string;
        join: string;
        novTitle: string;
        novDate: string;
        novRows: readonly Row[];
        failedTitle: string;
        failedText: string;
        member: string;
        due: string;
        fee: string;
        overdue: string;
        mailMeta: string;
        mailAt: string;
        mailSub: string;
        mailBody: string;
        mailBtn: string;
        nudge: string;
        nudgeLine: string;
        nudgeBtn: string;
        since: string;
        paidUp: string;
        hist: readonly { d: string; t: string }[];
    };
    classes: {
        title: string;
        lead: string;
        head: string;
        date: string;
        with: string;
        booked: string;
        full: string;
        left: string;
        list: readonly {
            time: string;
            name: string;
            coach: string;
            n: number;
            cap: number;
        }[];
    };
    calc: {
        title: string;
        members: string;
        fee: string;
        late: string;
        waiting: string;
        from: string;
        note: string;
    };
    money: {
        title: string;
        lead: string;
        pays: string;
        account: string;
        amount: string;
        cut: string;
        nothing: string;
    };
}

const H2 =
    "m-0 font-display font-bold text-[clamp(34px,4vw,48px)] leading-[1.04] tracking-[-0.04em] [text-wrap:balance]";
const WRAP = "mx-auto max-w-[1184px] px-[clamp(20px,5vw,48px)]";
const CARD =
    "mk-st-pop rounded-[16px] bg-card text-foreground shadow-[0_12px_32px_rgba(28,28,26,0.14)]";
const NOTE = "text-[13px] text-neutral-500";
const CHIP = (on: boolean) =>
    cn(
        "h-[38px] rounded-full border px-4 text-[14px] font-semibold transition-colors duration-200",
        on
            ? "border-foreground bg-foreground text-background"
            : "border-border bg-transparent text-foreground hover:bg-neutral-100",
        ring(),
    );

/** ₹ the Indian way: 64,500 and 1,20,000. */
export const inr = (x: number) => {
    const s = String(Math.round(x));
    if (s.length <= 3) return `₹${s}`;
    return `₹${s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${s.slice(-3)}`;
};

const initials = (name: string) =>
    name
        .split(" ")
        .map((w) => w.charAt(0))
        .slice(0, 2)
        .join("");

const POINTER = (
    <path
        d="M5 3 L19 12 L12.5 13.5 L9.5 20 Z"
        fill="hsl(var(--foreground))"
        stroke="hsl(var(--card))"
        strokeWidth="1.5"
        strokeLinejoin="round"
    />
);

function ListRow({
    row,
    fresh = false,
    size = "sm",
}: {
    row: Row;
    fresh?: boolean;
    size?: "sm" | "md";
}) {
    return (
        <div
            className={cn(
                "flex items-center gap-2.5",
                size === "sm" ? "px-2 py-2.5" : "mk-st-clean py-[11px]",
                fresh
                    ? "mk-st-row rounded-[10px]"
                    : "border-t border-mk-line-faint",
            )}
        >
            <div className="flex min-w-0 flex-1 flex-col">
                <span
                    className={cn(
                        "font-semibold leading-[1.35]",
                        size === "sm" ? "text-[13px]" : "text-[14px]",
                    )}
                >
                    {row.a}
                </span>
                <span
                    className={cn(
                        "leading-[1.35] text-neutral-500",
                        size === "sm" ? "text-[11.5px]" : "text-[12.5px]",
                    )}
                >
                    {row.b}
                </span>
            </div>
            {row.m ? (
                <span
                    className={cn(
                        "font-semibold",
                        size === "sm" ? "text-[13px]" : "text-[14px]",
                    )}
                >
                    {row.m}
                </span>
            ) : null}
            <Pill tone={row.tone}>{row.st}</Pill>
        </div>
    );
}

/** How long one step of the gym demo shows, and each side of fee day. */
export const GYM_STEP_MS = 3000;
export const GYM_FLIP_MS = 6000;

/**
 * The gym story page's body (board "Live demo gym page, features as rows",
 * owner 12 and 13 Dec 2026): the hero with one member joining and renewing,
 * fee day twice, three months of that member beside a picture that stays in
 * view, tomorrow's classes, the page's own sections (`children`), the unpaid
 * fees calculator and where the money goes. The demo plays by itself while in
 * view and pauses on the button; fee day flips until a side is picked; under
 * reduced motion nothing moves by itself and the totals do not count up.
 */
export function GymStory({
    data: D,
    actions,
    note,
    children,
}: {
    data: GymStoryData;
    /** The start button and the link to the story, from the site. */
    actions: ReactNode;
    /** The line under the hero's buttons, from the site. */
    note: ReactNode;
    /** The sections between the classes and the calculator. */
    children?: ReactNode;
}) {
    const H = D.hero;
    const [step, setStep] = useState(0);
    const [paused, setPaused] = useState(false);
    const [collected, setCollected] = useState(H.dash.from);
    const [side, setSide] = useState<"today" | "with">("today");
    const [flipped, setFlipped] = useState(false);
    const [ch, setCh] = useState(0);
    const [classesSeen, setClassesSeen] = useState(false);
    const [members, setMembers] = useState(120);
    const [fee, setFee] = useState(1500);
    const [late, setLate] = useState(25);
    const root = useRef<HTMLDivElement>(null);
    const demo = useRef<HTMLDivElement>(null);
    const morning = useRef<HTMLDivElement>(null);
    const picture = useRef<HTMLDivElement>(null);
    const raf = useRef(0);

    /** The owner's total counts to `to` over 0.9 s; at once under reduced motion. */
    const countTo = (from: number, to: number) => {
        cancelAnimationFrame(raf.current);
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setCollected(to);
            return;
        }
        let t0 = 0;
        const tick = (t: number) => {
            t0 ||= t;
            const p = Math.min(1, (t - t0) / 900);
            setCollected(Math.round(from + (to - from) * (1 - (1 - p) ** 3)));
            if (p < 1) raf.current = requestAnimationFrame(tick);
        };
        raf.current = requestAnimationFrame(tick);
    };
    const go = (i: number) => {
        setStep(i);
        if (i < 2) setCollected(H.dash.from);
        else if (i === 2) countTo(H.dash.from, H.dash.to);
        else if (i === 3) setCollected(H.dash.to);
        else countTo(0, H.dash.janTo);
    };
    useAutoplay(() => go((step + 1) % 5), GYM_STEP_MS, {
        stopped: paused,
        watch: demo,
    });
    useAutoplay(
        () => setSide((s) => (s === "today" ? "with" : "today")),
        GYM_FLIP_MS,
        { stopped: flipped, watch: morning },
    );

    useEffect(() => {
        const el = root.current;
        if (!el || typeof IntersectionObserver === "undefined") return;
        // The chapter beside the picture is the one that shows (owner, 14 Dec 2026).
        const marks = [...el.querySelectorAll<HTMLElement>("[data-chapter]")];
        let frame = 0;
        const sync = () => {
            frame = 0;
            const panel = picture.current?.getBoundingClientRect();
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
                    if (t.id === "classes") setClassesSeen(true);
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
            cancelAnimationFrame(raf.current);
            seen.disconnect();
        };
    }, []);

    const jan = step === 4;
    const M = D.month;
    const lateCount = Math.round((members * late) / 100);
    const billParts = H.billIn.split("{bill}");

    const phoneHead = (
        <>
            <div className="flex items-center justify-between text-[11px] text-neutral-500">
                <span className="font-mono">{H.site}</span>
                <span>{H.member}</span>
            </div>
            <div className="font-display text-[17px] font-semibold leading-[1.2] tracking-[-0.02em]">
                {H.biz}
            </div>
        </>
    );

    const pictures = [
        <div key="join" className={cn(CARD, "overflow-hidden")}>
            <div className="flex items-center gap-2 border-b border-neutral-100 bg-neutral-50 px-3.5 py-2.5">
                <span className="size-[9px] rounded-full bg-border" />
                <span className="size-[9px] rounded-full bg-border" />
                <span className="ml-2 flex-1 rounded-full border border-neutral-100 bg-card px-3 py-1 font-mono text-[12px] text-neutral-600">
                    {M.joinAt}
                </span>
            </div>
            <div className="flex flex-col gap-1.5 bg-mk-site p-6 text-background">
                <div className="font-serif text-[30px] leading-[1.1]">
                    {H.biz}
                </div>
                <div className="text-[14px] text-mk-site-muted">
                    {M.tagline}
                </div>
            </div>
            <div className="flex flex-col gap-2 p-4">
                {D.plans.map((o) => (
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
                            {M.join}
                        </span>
                    </div>
                ))}
            </div>
        </div>,
        <div key="nov" className={cn(CARD, "flex flex-col gap-1.5 p-[22px]")}>
            <div className="flex items-baseline justify-between gap-3 pb-2">
                <span className="font-display text-[20px] font-semibold tracking-[-0.02em]">
                    {M.novTitle}
                </span>
                <span className={NOTE}>{M.novDate}</span>
            </div>
            {M.novRows.map((r) => (
                <ListRow key={r.a} row={r} size="md" />
            ))}
        </div>,
        <div key="miss" className={cn(CARD, "flex flex-col gap-3.5 p-[22px]")}>
            <div className="flex flex-col gap-0.5 rounded-[12px] bg-mk-pill-warn-bg px-3.5 py-3">
                <span className="text-[14px] font-semibold text-mk-pill-warn">
                    {M.failedTitle}
                </span>
                <span className="text-[13.5px] leading-[1.5] text-neutral-700">
                    {M.failedText}
                </span>
            </div>
            <div className="flex items-center gap-3 rounded-[12px] border border-neutral-100 px-3.5 py-3">
                <span
                    aria-hidden
                    className="flex size-[26px] flex-none items-center justify-center rounded-full bg-neutral-200 text-[10px] font-semibold"
                >
                    {initials(M.member)}
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[14px] font-semibold">
                        {M.member}
                    </span>
                    <span className="text-[12.5px] text-neutral-500">
                        {M.due}
                    </span>
                </div>
                <span className="text-[14px] font-semibold">{M.fee}</span>
                <Pill tone="bad">{M.overdue}</Pill>
            </div>
        </div>,
        <div key="remind" className="mk-st-pop flex flex-col gap-3">
            <div className="flex flex-col gap-2.5 rounded-[16px] bg-card p-5 text-foreground shadow-[0_12px_32px_rgba(28,28,26,0.14)]">
                <div className="flex justify-between gap-2.5 text-[12.5px] text-neutral-500">
                    <span>{M.mailMeta}</span>
                    <span className="font-mono">{M.mailAt}</span>
                </div>
                <div className="text-[15px] font-semibold">{M.mailSub}</div>
                <div className="text-[14px] leading-[1.55] text-neutral-700">
                    {M.mailBody}
                </div>
                <div className="flex h-10 items-center self-start rounded-[10px] bg-mk-site px-4 text-[13.5px] font-semibold text-white">
                    {M.mailBtn}
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 rounded-[16px] border border-mk-line-soft bg-card px-5 py-4 text-foreground">
                <div className="flex flex-[1_1_200px] flex-col">
                    <span className="text-[14px] font-semibold">{M.nudge}</span>
                    <span className="text-[12.5px] text-neutral-500">
                        {M.nudgeLine}
                    </span>
                </div>
                <span className="flex h-9 items-center rounded-[10px] border border-neutral-300 px-3.5 text-[13.5px] font-semibold">
                    {M.nudgeBtn}
                </span>
            </div>
        </div>,
        <div key="page" className={cn(CARD, "flex flex-col gap-4 p-[22px]")}>
            <div className="flex items-center gap-3">
                <span
                    aria-hidden
                    className="flex size-12 flex-none items-center justify-center rounded-full bg-neutral-200 text-[16px] font-semibold"
                >
                    {initials(M.member)}
                </span>
                <div className="flex flex-col">
                    <span className="font-display text-[22px] font-semibold leading-[1.2] tracking-[-0.02em]">
                        {M.member}
                    </span>
                    <span className="text-[13px] text-neutral-500">
                        {M.since}
                    </span>
                </div>
                <span className="ml-auto">
                    <Pill tone="ok">{M.paidUp}</Pill>
                </span>
            </div>
            <div className="flex flex-col">
                {M.hist.map((h) => (
                    <div
                        key={h.t}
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
            <section
                className={cn(
                    WRAP,
                    "flex flex-wrap items-center gap-14 pb-24 pt-16 max-[759px]:gap-10 max-[759px]:pb-14 max-[759px]:pt-10",
                )}
            >
                <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-[22px]">
                    <p className="mk-st-in m-0 text-[13px] font-semibold text-brand-700">
                        {H.eyebrow}
                    </p>
                    <h1 className="mk-st-in mk-st-d1 m-0 font-display text-[clamp(42px,5vw,62px)] font-bold leading-[1.03] tracking-[-0.045em] [text-wrap:balance]">
                        {H.before}
                        <span className="text-brand-700">{H.mark}</span>
                    </h1>
                    <p className="mk-st-in mk-st-d2 m-0 max-w-[46ch] text-[18px] leading-[1.6] text-mk-copy [text-wrap:pretty]">
                        {H.lede}
                    </p>
                    <div className="mk-st-in mk-st-d3 flex flex-wrap gap-3">
                        {actions}
                    </div>
                    <p className="mk-st-in mk-st-d4 m-0 text-[14px] text-neutral-500">
                        {note}
                    </p>
                </div>

                <div
                    ref={demo}
                    id="demo"
                    className="mk-st-in mk-st-d2 min-w-0 flex-[1.3_1_560px] scroll-mt-24 max-[759px]:flex-[1_1_100%]"
                >
                    <div className="flex flex-col gap-4 rounded-[24px] bg-foreground p-[18px] shadow-[0_30px_80px_rgba(28,28,26,0.22)]">
                        <div className="flex flex-wrap items-stretch gap-3.5">
                            <div className="relative flex h-[400px] min-w-[210px] max-w-[300px] flex-[1_1_236px] flex-col gap-2.5 overflow-hidden rounded-[22px] bg-card p-3 text-foreground max-[559px]:h-[296px] max-[559px]:max-w-none">
                                {phoneHead}
                                {step === 0 ? (
                                    <>
                                        <div className="mk-st-scene flex flex-col gap-2">
                                            <div className="text-[12px] text-neutral-500">
                                                {H.pick}
                                            </div>
                                            {D.plans.map((o, i) => (
                                                <div
                                                    key={o.t}
                                                    className={cn(
                                                        "flex items-center justify-between gap-2.5 rounded-[12px] px-3 py-2.5",
                                                        i === 0
                                                            ? "mk-st-sel border-[1.5px] border-mk-line-soft"
                                                            : "border border-mk-line-soft",
                                                    )}
                                                >
                                                    <div className="flex flex-col">
                                                        <span className="text-[13px] font-semibold leading-[1.3]">
                                                            {o.t}
                                                        </span>
                                                        <span className="text-[11px] leading-[1.35] text-neutral-500">
                                                            {o.s}
                                                        </span>
                                                    </div>
                                                    <span className="text-[13px] font-semibold">
                                                        {o.p}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                        <svg
                                            aria-hidden
                                            viewBox="0 0 24 24"
                                            className="mk-st-ptr mk-st-ptr0"
                                        >
                                            {POINTER}
                                        </svg>
                                    </>
                                ) : null}
                                {step === 1 ? (
                                    <>
                                        <div className="mk-st-scene flex flex-1 flex-col gap-2.5">
                                            <div className="flex flex-col gap-1.5 rounded-[12px] border border-border p-3">
                                                <div className="flex justify-between gap-2 text-[13px] font-semibold">
                                                    <span>{H.item}</span>
                                                    <span>{H.price}</span>
                                                </div>
                                                {H.lines.map((l) => (
                                                    <div
                                                        key={l}
                                                        className="text-[11.5px] leading-[1.4] text-neutral-600"
                                                    >
                                                        {l}
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="mt-auto text-center text-[11px] text-neutral-500">
                                                {H.paidInto}
                                            </div>
                                            <div className="flex h-[42px] items-center justify-center rounded-[10px] bg-foreground text-[13px] font-semibold text-background motion-safe:animate-[mk-press_0.6s_ease-out_0.9s_both]">
                                                {H.pay}
                                            </div>
                                        </div>
                                        <svg
                                            aria-hidden
                                            viewBox="0 0 24 24"
                                            className="mk-st-ptr mk-st-ptr1"
                                        >
                                            {POINTER}
                                        </svg>
                                    </>
                                ) : null}
                                {step === 2 || step === 3 ? (
                                    <div
                                        key="joined"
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
                                            {H.joined}
                                        </div>
                                        <div className="max-w-[18em] text-[12.5px] leading-[1.45] text-neutral-700">
                                            {H.joinedLine}
                                        </div>
                                        {step === 3 ? (
                                            <div className="mk-st-pop mt-1.5 flex items-center gap-2 rounded-[10px] border border-border px-2.5 py-2 text-left text-[11.5px]">
                                                <Mail
                                                    aria-hidden
                                                    className="size-4 text-neutral-600"
                                                />
                                                <span>
                                                    {billParts[0]}
                                                    <span className="font-mono">
                                                        {H.bill}
                                                    </span>
                                                    {billParts[1]}
                                                </span>
                                            </div>
                                        ) : null}
                                    </div>
                                ) : null}
                                {jan ? (
                                    <div className="mk-st-scene flex flex-1 flex-col justify-center gap-2.5">
                                        <div className="text-center font-mono text-[12px] text-neutral-500">
                                            {H.renewedAt}
                                        </div>
                                        <div className="mk-st-pop flex items-start gap-2.5 rounded-[14px] border border-mk-line-soft p-3 shadow-[0_4px_12px_rgba(28,28,26,0.10)]">
                                            <div className="flex size-[30px] flex-none items-center justify-center rounded-[8px] bg-mk-pill-ok-bg">
                                                <Check
                                                    aria-hidden
                                                    strokeWidth={2.4}
                                                    className="size-4 text-mk-ok"
                                                />
                                            </div>
                                            <div className="flex flex-col gap-0.5">
                                                <span className="text-[12.5px] font-semibold">
                                                    {H.renewed}
                                                </span>
                                                <span className="text-[11.5px] leading-[1.4] text-neutral-600">
                                                    {H.renewedLine}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ) : null}
                            </div>

                            <div className="relative flex h-[400px] min-w-0 flex-[1_1_300px] flex-col overflow-hidden rounded-[16px] bg-card text-foreground max-[559px]:h-auto max-[559px]:min-h-[400px]">
                                <div className="flex items-center gap-2.5 border-b border-neutral-100 px-4 py-3">
                                    <SarohSymbol size={20} />
                                    <span className="text-[13px] font-semibold">
                                        {H.biz}
                                    </span>
                                    <span className="ml-auto flex items-center gap-2 text-[12px] text-neutral-500">
                                        {H.you}
                                        <span
                                            aria-hidden
                                            className="flex size-[26px] items-center justify-center rounded-full bg-foreground text-[10px] font-semibold text-background"
                                        >
                                            {initials(H.owner)}
                                        </span>
                                    </span>
                                </div>
                                <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5 px-4 pb-1 pt-3.5">
                                    <div className="flex flex-col">
                                        <span className="text-[12px] text-neutral-500">
                                            {jan ? H.dash.jan : H.dash.dec}
                                        </span>
                                        <span className="font-display text-[28px] font-semibold tabular-nums leading-[1.1] tracking-[-0.03em]">
                                            {inr(collected)}
                                        </span>
                                    </div>
                                    <span className="text-[12.5px] text-neutral-600">
                                        {jan
                                            ? H.dash.janSub
                                            : step >= 2
                                              ? H.dash.after
                                              : H.dash.before}
                                    </span>
                                </div>
                                <div className="flex flex-col p-2">
                                    {step >= 2 ? (
                                        <ListRow
                                            key={jan ? "jan" : "dec"}
                                            fresh
                                            row={{
                                                a: H.newRow.a,
                                                m: H.newRow.m,
                                                tone: "ok",
                                                ...(jan
                                                    ? H.newRow.jan
                                                    : H.newRow.dec),
                                            }}
                                        />
                                    ) : null}
                                    {(jan ? H.janRows : H.decRows).map((r) => (
                                        <ListRow key={r.a} row={r} />
                                    ))}
                                </div>
                                {step === 3 ? (
                                    <div className="mk-st-pop absolute inset-x-0 bottom-4 flex justify-center">
                                        <span className="flex items-center gap-2 rounded-[10px] bg-foreground px-3.5 py-2.5 text-[12.5px] font-medium text-background shadow-[0_8px_24px_rgba(28,28,26,0.25)]">
                                            <Check
                                                aria-hidden
                                                className="size-3.5"
                                            />
                                            {H.toast}
                                        </span>
                                    </div>
                                ) : null}
                            </div>
                        </div>

                        <div className="flex items-center gap-3.5">
                            <button
                                type="button"
                                aria-label={paused ? H.play : H.pause}
                                onClick={() => setPaused((p) => !p)}
                                className={cn(
                                    "flex size-10 shrink-0 items-center justify-center rounded-full border border-neutral-600 bg-transparent text-background transition-transform active:scale-95",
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
                                <div
                                    role="group"
                                    aria-label={H.legend}
                                    className="flex gap-1.5"
                                >
                                    {H.caps.map((c, i) => (
                                        <button
                                            key={c}
                                            type="button"
                                            aria-label={`${H.step} ${i + 1}: ${c}`}
                                            aria-current={
                                                i === step ? "step" : undefined
                                            }
                                            onClick={() => go(i)}
                                            className={cn(
                                                "h-3.5 flex-1 bg-transparent py-[5px]",
                                                ring({ color: "paper" }),
                                            )}
                                        >
                                            <span className="block h-1 overflow-hidden rounded-full bg-neutral-600">
                                                {i <= step ? (
                                                    <span
                                                        key={`${step}-${paused}`}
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
                                    <span className="text-[14.5px] leading-[1.4] text-background">
                                        {H.caps[step]}
                                    </span>
                                    <span className="shrink-0 text-[12px] text-neutral-300">
                                        {H.step} {step + 1} {H.of} 5
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="mk-st-rv border-y border-mk-line-soft bg-card">
                <div
                    className={cn(
                        WRAP,
                        "flex flex-wrap items-center gap-14 py-[104px] max-[759px]:py-14",
                    )}
                >
                    <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-[18px]">
                        <h2 className={H2}>{D.feeDay.title}</h2>
                        <p className="m-0 max-w-[42ch] text-[18px] leading-[1.6] text-mk-copy">
                            {D.feeDay.lead}
                        </p>
                        <div className="flex flex-wrap items-center gap-3">
                            <div
                                role="group"
                                aria-label={D.feeDay.legend}
                                className="inline-flex gap-0.5 rounded-[10px] bg-muted p-[3px]"
                            >
                                {(
                                    [
                                        ["today", D.feeDay.today],
                                        ["with", D.feeDay.withSaroh],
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
                            <span className={NOTE}>{D.feeDay.flips}</span>
                        </div>
                    </div>
                    <div
                        ref={morning}
                        className="flex min-h-[440px] min-w-0 flex-[1.1_1_460px] flex-col gap-3.5 rounded-[24px] bg-background p-6"
                    >
                        {side === "today" ? (
                            <>
                                <div className="flex flex-wrap gap-3.5">
                                    <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[13px] font-semibold text-neutral-600">
                                                {D.feeDay.phone}
                                            </span>
                                            <Pill tone="bad">
                                                {D.feeDay.unread}
                                            </Pill>
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            {D.feeDay.msgs.map((m) => (
                                                <div
                                                    key={m.who}
                                                    className="mk-st-msg flex max-w-[92%] flex-col gap-px self-start rounded-[16px_16px_16px_4px] border border-mk-line-soft bg-card px-[13px] py-[9px]"
                                                >
                                                    <span className="text-[12px] font-semibold text-neutral-500">
                                                        {m.who}
                                                    </span>
                                                    <span className="text-[14.5px] leading-[1.45]">
                                                        {m.t}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex min-w-0 flex-[1_1_200px] -rotate-[1.2deg] flex-col rounded-[6px] border border-mk-paper-line bg-mk-paper px-4 pb-3 pt-4 shadow-[0_4px_12px_rgba(28,28,26,0.10)]">
                                        <div className="border-b border-mk-paper-rule pb-2 font-serif text-[15px] italic text-neutral-700">
                                            {D.feeDay.registerTitle}
                                        </div>
                                        {D.feeDay.register.map((g) => (
                                            <div
                                                key={g.n}
                                                className="flex justify-between gap-2.5 border-b border-mk-paper-line py-[7px] font-serif text-[15px] italic text-neutral-700"
                                            >
                                                <span>{g.n}</span>
                                                <span className="text-neutral-500">
                                                    {g.v}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div className={cn(NOTE, "mt-auto")}>
                                    {D.feeDay.todayNote}
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="flex items-center justify-between gap-2.5">
                                    <span className="text-[13px] font-semibold text-neutral-600">
                                        {D.feeDay.list}
                                    </span>
                                    <Pill tone="ok">{D.feeDay.calm}</Pill>
                                </div>
                                <div className="flex flex-col rounded-[16px] border border-mk-line-soft bg-card px-3.5 py-1.5">
                                    {D.feeDay.clean.map((c) => (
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
                                    {D.feeDay.withNote}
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
                    <h2 className={H2}>{M.title}</h2>
                    <p className="m-0 text-[18px] leading-[1.6] text-mk-copy">
                        {M.lead}
                    </p>
                </div>
                <div className="flex flex-wrap items-start gap-12">
                    <div className="min-w-0 flex-[1_1_340px] flex-col max-[880px]:hidden min-[881px]:flex">
                        {M.chapters.map((c, i) => (
                            <div
                                key={c.title}
                                data-chapter={i}
                                className="flex min-h-[440px] flex-col justify-center gap-2.5 py-6"
                            >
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
                                    {c.text}
                                </p>
                            </div>
                        ))}
                    </div>
                    <div className="hidden min-w-0 flex-[1_1_100%] flex-col gap-3 max-[880px]:flex">
                        <div
                            role="group"
                            aria-label={M.label}
                            className="flex flex-wrap gap-1.5"
                        >
                            {M.chapters.map((c, i) => (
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
                            {M.chapters[ch].text}
                        </p>
                    </div>
                    <div className="min-w-0 flex-[1.25_1_460px] min-[881px]:sticky min-[881px]:top-[88px]">
                        <div
                            ref={picture}
                            className="flex min-h-[540px] flex-col gap-4 rounded-[24px] bg-muted p-[clamp(16px,3vw,32px)] max-[880px]:min-h-0"
                        >
                            <div aria-hidden className="flex gap-1.5">
                                {M.chapters.map((c, i) => (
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
                            <div key={ch} className="contents">
                                {pictures[ch]}
                                <div className={NOTE}>
                                    {M.chapters[ch].caption}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section
                id="classes"
                className={cn(
                    WRAP,
                    "mk-st-rv flex scroll-mt-24 flex-wrap items-center gap-14 pb-[104px] pt-16",
                )}
            >
                <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-4">
                    <h2 className={H2}>{D.classes.title}</h2>
                    <p className="m-0 max-w-[40ch] text-[18px] leading-[1.6] text-mk-copy">
                        {D.classes.lead}
                    </p>
                </div>
                <div className="flex min-w-0 flex-[1.1_1_460px] flex-col rounded-[20px] border border-mk-line-soft bg-card p-[22px]">
                    <div className="flex items-baseline justify-between gap-3 pb-2">
                        <span className="font-display text-[20px] font-semibold tracking-[-0.02em]">
                            {D.classes.head}
                        </span>
                        <span className={NOTE}>{D.classes.date}</span>
                    </div>
                    {D.classes.list.map((c) => {
                        const full = c.n >= c.cap;
                        return (
                            <div
                                key={c.name}
                                className="flex flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-mk-line-faint py-3.5"
                            >
                                <span className="w-16 flex-none font-mono text-[13px] text-neutral-600">
                                    {c.time}
                                </span>
                                <div className="flex min-w-0 flex-[1_1_120px] flex-col">
                                    <span className="text-[15px] font-semibold">
                                        {c.name}
                                    </span>
                                    <span className="text-[12.5px] text-neutral-500">
                                        {D.classes.with} {c.coach}
                                    </span>
                                </div>
                                <div className="flex min-w-[120px] flex-[1_1_140px] flex-col gap-1.5">
                                    <span className="h-2 overflow-hidden rounded-full bg-neutral-100">
                                        <span
                                            className={cn(
                                                "block h-2 rounded-full transition-[width] [transition-duration:1100ms] [transition-timing-function:cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
                                                full
                                                    ? "bg-foreground"
                                                    : "bg-mk-ok",
                                            )}
                                            style={{
                                                width: classesSeen
                                                    ? `${Math.round((100 * c.n) / c.cap)}%`
                                                    : 0,
                                            }}
                                        />
                                    </span>
                                    <span className="text-[12.5px] text-neutral-600">
                                        {D.classes.booked
                                            .replace("{n}", String(c.n))
                                            .replace("{cap}", String(c.cap))}
                                    </span>
                                </div>
                                {/* One width, so every bar ends on the same line. */}
                                <span className="flex w-[60px] flex-none justify-end">
                                    <Pill tone={full ? "plain" : "ok"}>
                                        {full
                                            ? D.classes.full
                                            : D.classes.left.replace(
                                                  "{n}",
                                                  String(c.cap - c.n),
                                              )}
                                    </Pill>
                                </span>
                            </div>
                        );
                    })}
                </div>
            </section>

            {children}

            <section className={cn(WRAP, "mk-st-rv pb-[104px]")}>
                <div className="flex flex-wrap items-center gap-x-14 gap-y-10 rounded-[24px] bg-foreground p-[clamp(28px,6vw,64px)] text-background">
                    <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-[22px]">
                        <h2 className="m-0 font-display text-[clamp(32px,4vw,46px)] font-bold leading-[1.04] tracking-[-0.04em] [text-wrap:balance]">
                            {D.calc.title}
                        </h2>
                        {(
                            [
                                [
                                    D.calc.members,
                                    String(members),
                                    members,
                                    setMembers,
                                    20,
                                    400,
                                    10,
                                ],
                                [
                                    D.calc.fee,
                                    inr(fee),
                                    fee,
                                    setFee,
                                    500,
                                    5000,
                                    100,
                                ],
                                [
                                    D.calc.late,
                                    `${late}%`,
                                    late,
                                    setLate,
                                    5,
                                    60,
                                    5,
                                ],
                            ] as const
                        ).map(([label, shown, value, set, min, max, by]) => (
                            <label key={label} className="flex flex-col gap-1">
                                <span className="flex justify-between text-[14px] text-mk-on-ink-soft">
                                    <span>{label}</span>
                                    <span className="font-semibold text-background">
                                        {shown}
                                    </span>
                                </span>
                                <input
                                    type="range"
                                    className="mk-st-range"
                                    min={min}
                                    max={max}
                                    step={by}
                                    value={value}
                                    onChange={(e) =>
                                        set(Number(e.target.value))
                                    }
                                />
                            </label>
                        ))}
                    </div>
                    <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2.5 rounded-[20px] bg-background p-7 text-[hsl(var(--foreground))]">
                        <span className="text-[14px] text-neutral-600">
                            {D.calc.waiting}
                        </span>
                        <span
                            aria-live="polite"
                            className="font-display text-[clamp(40px,5vw,56px)] font-bold tabular-nums leading-none tracking-[-0.04em]"
                        >
                            {inr(lateCount * fee)}
                        </span>
                        <span className="text-[15px] leading-[1.55] text-mk-copy">
                            {D.calc.from.replace("{n}", String(lateCount))}
                        </span>
                        <span className="border-t border-border pt-1.5 text-[13px] leading-[1.5] text-neutral-500">
                            {D.calc.note}
                        </span>
                    </div>
                </div>
            </section>

            <section className={cn(WRAP, "mk-st-rv pb-[104px]")}>
                <div className="flex flex-col gap-9 rounded-[24px] border border-border bg-card p-[clamp(28px,5vw,56px)]">
                    <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
                        <h2 className="m-0 flex-[1_1_380px] font-display text-[clamp(32px,4vw,46px)] font-bold leading-[1.04] tracking-[-0.04em]">
                            {D.money.title}
                        </h2>
                        <p className="m-0 max-w-[44ch] flex-[1_1_320px] text-[17px] leading-[1.6] text-mk-copy">
                            {D.money.lead}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-[18px]">
                        <div className="flex flex-[0_1_220px] flex-col gap-1 rounded-[16px] border border-border px-5 py-[18px]">
                            <span className={NOTE}>{D.money.pays}</span>
                            <span className="font-display text-[30px] font-semibold tracking-[-0.03em]">
                                {D.money.amount}
                            </span>
                        </div>
                        <div className="relative h-0.5 min-w-[120px] flex-[1_1_140px] bg-border">
                            <span aria-hidden className="mk-st-dot" />
                        </div>
                        <div className="mk-st-live flex flex-[0_1_260px] flex-col gap-1 rounded-[16px] bg-foreground px-5 py-[18px] text-background">
                            <span className="text-[13px] text-neutral-300">
                                {D.money.account}
                            </span>
                            <span className="font-display text-[30px] font-semibold tracking-[-0.03em]">
                                {D.money.amount}
                            </span>
                        </div>
                        <div className="flex flex-[1_1_200px] items-center gap-3 rounded-[16px] border border-dashed border-neutral-300 px-[18px] py-3.5">
                            <SarohSymbol size={20} />
                            <div className="flex flex-col">
                                <span className={NOTE}>{D.money.cut}</span>
                                <span className="font-display text-[22px] font-semibold text-brand-700">
                                    {D.money.nothing}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}

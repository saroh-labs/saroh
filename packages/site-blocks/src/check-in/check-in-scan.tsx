"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { clockParts, timeWords } from "../lib/clock";
import { payInPersonWords } from "../lib/pay-in-person";
import { qrPath } from "../pay-instructions/model";
import { SiteLogoMark } from "../site-chrome";
import { TEST_RELEASE_MESSAGE } from "../test-release/words";
import type {
    CheckInResult,
    ScanAnswer,
    ScanClass,
    ScanKeys,
    Standing,
} from "./types";

/*
 * The member's side of a scan (DEC-313, FD-VG2-2-Scan-Flow): the confirm
 * card, "Checking you in", and what happened. The business's look comes
 * from the page around it (`--site-*`); nothing here is Saroh's.
 */

const BUTTON =
    "inline-flex min-h-14 w-full cursor-pointer items-center justify-center rounded-site-s px-6 text-[17px] font-bold transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-site-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
const PRIMARY = `${BUTTON} bg-site-accent text-site-accent-fg hover:opacity-90`;
const SECONDARY = `${BUTTON} border border-site-border text-site-fg hover:bg-site-surface`;
const LINK =
    "text-site-fg underline underline-offset-4 min-h-11 inline-flex items-center text-[16px] font-semibold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-site-accent rounded-sm";
const HEADING =
    "font-site-heading text-site-fg text-[clamp(2.75rem,13vw,4.5rem)] leading-[0.95] font-bold tracking-tight uppercase [overflow-wrap:anywhere]";
const MAX_TRIES = 3;

/** `none`: `/in` opened with no poster key, as typed or bookmarked. */
export type MessageKind = "off" | "old" | "none" | "failed";

function timeIn(iso: string, zone: string): string {
    return timeWords(iso, zone);
}

function dayIn(iso: string, zone: string): string {
    return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: zone,
    }).format(new Date(iso));
}

function greetingAt(iso: string, zone: string): string {
    const { hour } = clockParts(iso, zone);
    return hour < 12
        ? "Good morning"
        : hour < 17
          ? "Good afternoon"
          : "Good evening";
}

function Frame({
    eyebrow,
    heading,
    children,
}: {
    eyebrow?: string;
    heading: string;
    children: React.ReactNode;
}) {
    return (
        <main className="mx-auto flex w-full max-w-[520px] flex-col px-5 py-10 text-[17px]">
            {eyebrow ? (
                // The clock moves between the server's render and the phone's.
                <p
                    suppressHydrationWarning
                    className="text-site-muted mb-4 text-[13px] font-semibold uppercase tracking-[0.12em]"
                >
                    {eyebrow}
                </p>
            ) : null}
            <h1 className={HEADING}>{heading}</h1>
            <div className="mt-6 flex flex-col gap-4">{children}</div>
        </main>
    );
}

/** The screens that need no tap: no poster, an old or switched-off one, or no connection. */
export function CheckInMessage({
    kind,
    business,
}: {
    kind: MessageKind;
    business: string;
}) {
    if (kind === "off") {
        return (
            <Frame eyebrow="Check-in is off" heading="Ask the desk">
                <p className="text-site-body">
                    {business || "This business"} isn&apos;t using QR check-in
                    right now.
                </p>
            </Frame>
        );
    }
    if (kind === "none") {
        return (
            <Frame eyebrow="Check in" heading="Scan the poster by the desk">
                <p className="text-site-body">
                    Scan the poster by the desk to check in, or tell the desk
                    your name.
                </p>
            </Frame>
        );
    }
    if (kind === "old") {
        return (
            <Frame eyebrow="Old code" heading="Scan the new poster">
                <p className="text-site-body">
                    This code was replaced. Scan the new one by the desk, or
                    tell the desk your name.
                </p>
            </Frame>
        );
    }
    return (
        <Frame eyebrow="Still offline" heading="Tell the desk">
            <p className="text-site-body">
                We couldn&apos;t reach {business || "the business"}. The desk
                can check you in by name.
            </p>
            <a href="" className={SECONDARY}>
                Try again
            </a>
        </Frame>
    );
}

/**
 * "You checked in at 6:52 am for Barbell basics. No need to scan again
 * today." (FD-VG2-2), "for a gym visit" when no class was marked.
 */
export function alreadyWords(
    when: string | null,
    c: { name: string } | null,
): string {
    const what = c ? c.name : "a gym visit";
    return `You checked in${when ? ` at ${when}` : ""} for ${what}. No need to scan again today.`;
}

/** "starts in 8 min", "starts now", "started 5 min ago" (FD-VG2-2). */
export function startsWords(startAt: string, now: Date): string {
    const min = Math.round(
        (new Date(startAt).getTime() - now.getTime()) / 60_000,
    );
    if (min > 0) return `starts in ${min} min`;
    if (min === 0) return "starts now";
    return `started ${-min} min ago`;
}

function ClassCard({
    c,
    zone,
    label,
}: {
    c: ScanClass;
    zone: string;
    label: string;
}) {
    return (
        <div className="rounded-site-s border-site-border border-2 p-5">
            <p className="text-site-accent-text text-[13px] font-bold uppercase tracking-[0.12em]">
                {label}
            </p>
            <p className="font-site-heading text-site-fg mt-1 text-[28px] font-bold uppercase leading-tight">
                {c.name} {timeIn(c.startAt, zone)}
            </p>
            <p suppressHydrationWarning className="text-site-body mt-1">
                {c.staffName ? `With ${c.staffName} · ` : ""}
                {startsWords(c.startAt, new Date())}
            </p>
        </div>
    );
}

function standingLine(s: Standing | null, zone: string): string | null {
    if (!s) return null;
    if (s.kind === "MEMBERSHIP") {
        return `${s.name} · ${s.daysLeft} ${s.daysLeft === 1 ? "day" : "days"} left · renews ${dayIn(s.renewsOn, zone)}.`;
    }
    if (s.kind === "PACK") {
        return `${s.name} · ${s.left} ${s.left === 1 ? "class" : "classes"} left.`;
    }
    return null;
}

/** A plan that doesn't cover today: what happened to it, and what to do. */
function planWords(s: Standing | null, zone: string) {
    if (s?.kind === "PAUSED") {
        return {
            eyebrow: "Membership paused",
            heading: `Your plan is paused${s.until ? ` until ${dayIn(s.until, zone)}` : ""}`,
            fix: "resume",
            button: "Resume membership",
        };
    }
    return {
        eyebrow: "Membership ended",
        heading: `Your plan ended${s?.kind === "ENDED" ? ` ${dayIn(s.endedOn, zone)}` : ""}`,
        fix: "renew",
        button: "Renew membership",
    };
}

/** What the business shows under "You're in" (What members see). */
function Extras({ a }: { a: ScanAnswer }) {
    const lines: string[] = [];
    if (a.page.daysLeft) {
        const s = standingLine(a.standing, a.timezone);
        if (s) lines.push(s);
    }
    if (a.page.visitsThisMonth && a.visitsThisMonth !== null) {
        lines.push(
            `This month: ${a.visitsThisMonth} ${a.visitsThisMonth === 1 ? "visit" : "visits"}.`,
        );
    }
    if (a.page.messageOn && a.page.message) lines.push(a.page.message);
    if (lines.length === 0) return null;
    return (
        <ul className="text-site-body flex flex-col gap-2">
            {lines.map((l) => (
                <li key={l}>{l}</li>
            ))}
        </ul>
    );
}

export function CheckInScan({
    first,
    keys,
    api,
    membershipsHref = null,
}: {
    first: ScanAnswer;
    keys: ScanKeys;
    /** The site's page selling memberships; null when it sells none. */
    membershipsHref?: string | null;
    api: {
        checkIn: (
            input: ScanKeys & { choice?: string },
        ) => Promise<CheckInResult>;
        signOut: () => Promise<{ ok: boolean }>;
    };
}) {
    const router = useRouter();
    const [answer, setAnswer] = useState<ScanAnswer>(first);
    const [step, setStep] = useState<
        "confirm" | "working" | "done" | "offline"
    >("confirm");
    const [tries, setTries] = useState(0);
    const [failure, setFailure] = useState<"offline" | "busy" | "test-release">(
        "offline",
    );
    const [choice, setChoice] = useState<string | null>(
        first.choices.at(0)?.bookingId ?? null,
    );
    const zone = answer.timezone;
    const name = answer.firstName;

    async function go() {
        setStep("working");
        const result = await api
            .checkIn({ ...keys, choice: choice ?? undefined })
            .catch(() => null);
        if (result?.ok) {
            setAnswer(result.answer);
            setStep("done");
            return;
        }
        if (result?.reason === "signed-out") {
            router.refresh();
            return;
        }
        const why = result?.reason ?? "offline";
        setFailure(why);
        // Only a lost connection counts towards "Still offline".
        if (why === "offline") setTries((t) => t + 1);
        setStep("offline");
    }

    async function another() {
        await api.signOut().catch(() => null);
        router.refresh();
    }

    if (step === "working") {
        return (
            <Frame heading="Checking you in">
                <p
                    role="status"
                    aria-live="polite"
                    className="text-site-body flex items-center gap-3"
                >
                    One moment.
                </p>
            </Frame>
        );
    }

    if (step === "offline") {
        if (failure === "test-release") {
            return (
                <Frame eyebrow="Check in" heading="Not checked in">
                    <p role="alert" className="text-site-body">
                        {TEST_RELEASE_MESSAGE}
                    </p>
                </Frame>
            );
        }
        if (tries >= MAX_TRIES) {
            return <CheckInMessage kind="failed" business={answer.business} />;
        }
        return (
            <Frame eyebrow="Check in" heading="Not checked in yet">
                <p role="alert" className="text-site-body">
                    {failure === "busy"
                        ? "Too many tries. Wait a minute and try again, or tell the desk your name."
                        : "Your phone lost its connection before we could save the visit. Try again, or tell the desk your name."}
                </p>
                <button
                    type="button"
                    className={PRIMARY}
                    onClick={() => void go()}
                >
                    Try again
                </button>
            </Frame>
        );
    }

    const s = answer.state;
    const when = answer.at ? timeIn(answer.at, zone) : null;

    if (s === "off" || s === "old") {
        return <CheckInMessage kind={s} business={answer.business} />;
    }

    if (s === "notmember") {
        return (
            <Frame
                eyebrow="Not a member yet"
                heading={`Welcome to ${answer.business}`}
            >
                <p className="text-site-body">
                    We couldn&apos;t find a membership for this email or number.
                </p>
                <Link href="/book" className={PRIMARY}>
                    Book a class
                </Link>
                {membershipsHref ? (
                    <Link href={membershipsHref} className={SECONDARY}>
                        See memberships
                    </Link>
                ) : null}
                <p className="text-site-muted text-[15px]">
                    Member under another email or number?{" "}
                    <button
                        type="button"
                        className={LINK}
                        onClick={() => void another()}
                    >
                        Use another
                    </button>{" "}
                    or ask the desk.
                </p>
            </Frame>
        );
    }

    if (s === "refused") {
        const plan = planWords(answer.standing, zone);
        return (
            <Frame eyebrow={plan.eyebrow} heading={plan.heading}>
                <p className="text-site-body">
                    {plan.fix === "resume" ? "Resume it" : "Renew"} to check in,
                    or ask the desk.
                </p>
                <Link href="/account/plan" className={PRIMARY}>
                    {plan.button}
                </Link>
            </Frame>
        );
    }

    if (s === "already") {
        return (
            <Frame eyebrow="Check in" heading="Already in">
                <p aria-live="polite" className="text-site-body">
                    {alreadyWords(when, answer.class)}
                </p>
                <Link href="/account" className={SECONDARY}>
                    Done
                </Link>
            </Frame>
        );
    }

    if (step === "done") {
        const done = (
            <button
                type="button"
                className={SECONDARY}
                onClick={() => setAnswer({ ...answer, state: "already" })}
            >
                Done
            </button>
        );
        const greet =
            answer.page.greeting && name && answer.at
                ? `${greetingAt(answer.at, zone)}, ${name}.`
                : null;
        if (s === "ended") {
            const plan = planWords(answer.standing, zone);
            return (
                <section aria-live="polite">
                    <Frame eyebrow={plan.eyebrow} heading={plan.heading}>
                        <p className="text-site-body">
                            Your visit is saved and the desk knows. You can
                            train today: {plan.fix} now, or pay{" "}
                            {payInPersonWords()}.
                        </p>
                        <Link href="/account/plan" className={PRIMARY}>
                            {plan.button}
                        </Link>
                        <button
                            type="button"
                            className={SECONDARY}
                            onClick={() =>
                                setAnswer({ ...answer, state: "already" })
                            }
                        >
                            I&apos;ll pay {payInPersonWords()}
                        </button>
                    </Frame>
                </section>
            );
        }
        return (
            <section aria-live="polite">
                <Frame
                    eyebrow={when ? `Checked in · ${when}` : "Checked in"}
                    heading={
                        s === "class" && answer.class && answer.page.classToday
                            ? `You're in for ${answer.class.name}`
                            : "You're in"
                    }
                >
                    {greet ? (
                        <p className="text-site-fg text-[20px] font-semibold">
                            {greet}
                        </p>
                    ) : null}
                    {s === "class" && answer.class && answer.page.classToday ? (
                        <p className="text-site-body">
                            At {timeIn(answer.class.startAt, zone)}
                            {answer.class.staffName
                                ? ` with ${answer.class.staffName}`
                                : ""}
                            . Your place is marked as arrived.
                        </p>
                    ) : (
                        <p className="text-site-body">Checked in at {when}.</p>
                    )}
                    <Extras a={answer} />
                    {done}
                </Frame>
            </section>
        );
    }

    // Confirm: one tap for a member this phone remembers.
    return (
        <Frame
            eyebrow={`${new Intl.DateTimeFormat("en-GB", {
                weekday: "short",
                day: "numeric",
                month: "short",
                timeZone: zone,
            }).format(new Date())} · ${timeIn(new Date().toISOString(), zone)}`}
            heading={name ? `Hi ${name}` : "Check in"}
        >
            {s === "ask" ? (
                <fieldset className="flex flex-col gap-3">
                    <legend className="text-site-fg mb-2 font-semibold">
                        What are you here for?
                    </legend>
                    {[...answer.choices, null].map((c) => {
                        const id = c?.bookingId ?? "visit";
                        return (
                            <label
                                key={id}
                                className="rounded-site-s border-site-border has-[:checked]:border-site-fg flex min-h-14 cursor-pointer items-center gap-3 border-2 px-4"
                            >
                                <input
                                    type="radio"
                                    name="choice"
                                    className="size-5 accent-[hsl(var(--site-accent))]"
                                    checked={(choice ?? "visit") === id}
                                    onChange={() => setChoice(id)}
                                />
                                <span className="text-site-fg">
                                    {c
                                        ? `${c.name}, ${timeIn(c.startAt, zone)}`
                                        : "Gym visit"}
                                </span>
                            </label>
                        );
                    })}
                </fieldset>
            ) : answer.class ? (
                <ClassCard c={answer.class} zone={zone} label="Your booking" />
            ) : (
                <div className="rounded-site-s border-site-border border-2 p-5">
                    <p className="text-site-muted text-[15px]">
                        No class booked in the next hour
                    </p>
                    <p className="font-site-heading text-site-fg mt-1 text-[28px] font-bold uppercase">
                        Gym visit
                    </p>
                </div>
            )}
            <button
                type="button"
                className={`${PRIMARY} mt-6`}
                onClick={() => void go()}
            >
                Check in
            </button>
            <button
                type="button"
                className={`${LINK} self-center`}
                onClick={() => void another()}
            >
                Not {name ?? "you"}? Use another email or number
            </button>
        </Frame>
    );
}

/** Signed out on the scan page: the site's sign-in, under "Check in". */
export function CheckInSignInFrame({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <Frame heading="Check in">
            {children}
            <p className="text-site-muted text-[15px]">
                No phone with you? Tell the desk your name.
            </p>
        </Frame>
    );
}

/**
 * The tablet at the desk (DEC-313): the code, new every minute, and the
 * address under it for a camera that won't scan.
 */
export function CheckInTablet({ host, code }: { host: string; code: string }) {
    const qr = qrPath(`https://${host}/in?t=${encodeURIComponent(code)}`);
    return (
        <main className="mx-auto flex w-full max-w-[960px] flex-col items-center gap-8 px-6 py-10 min-[700px]:flex-row min-[700px]:items-center">
            <div className="flex-1">
                <h1 className={HEADING}>Scan to check in</h1>
                <p className="text-site-body mt-4 text-[18px]">
                    Open your camera, scan, tap Check in. First time, we send
                    you a code.
                </p>
                <p className="text-site-muted mt-4 text-[15px]">{host}/in</p>
            </div>
            <svg
                role="img"
                aria-label="Check-in code"
                viewBox={`0 0 ${qr.size} ${qr.size}`}
                shapeRendering="crispEdges"
                className="size-[min(70vw,420px)] shrink-0 bg-white"
            >
                <path d={qr.path} fill="black" />
            </svg>
        </main>
    );
}

/**
 * The bar over the scan page and the tablet (FD-VG2-2): the business's
 * mark and name and "Check in", with no menu, link or button, so the
 * tablet at the desk has nothing to tap away to. In the site's look.
 */
export function CheckInBar({
    name,
    logo = null,
}: {
    name: string;
    logo?: { url: string } | null;
}) {
    const mark = logo?.url.trim() ? logo.url.trim() : null;
    return (
        <header className="bg-site-bg border-site-border text-site-fg border-b">
            <div className="mx-auto flex min-h-14 w-full max-w-[960px] items-center gap-3 px-5">
                {mark ? <SiteLogoMark src={mark} /> : null}
                <span className="font-site-heading min-w-0 flex-1 truncate text-lg font-bold uppercase tracking-[-0.01em]">
                    {name}
                </span>
                <span className="text-site-fg shrink-0 text-[12px] font-bold uppercase tracking-[0.14em]">
                    Check in
                </span>
            </div>
        </header>
    );
}

/** The scan page and the tablet: `/in` and under it. */
export function isCheckInPath(pathname: string): boolean {
    return pathname === "/in" || pathname.startsWith("/in/");
}

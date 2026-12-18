"use client";

import { ButtonLink } from "@saroh/marketing/button";
import { cn } from "@saroh/marketing/cn";
import { fieldClasses } from "@saroh/marketing/field-classes";
import { useId, useState } from "react";

import { track } from "@/lib/analytics";
import { ACCOUNTS_URL, cta } from "@/lib/links";
import { keepButtonSource } from "@/lib/referral";

/**
 * "Your link is one name away" (board "Live demo home", owner 12 Dec 2026):
 * the visitor types a business name and sees the address it would get. The
 * name rides on the start link for sign-up to prefill (`cta`'s `name`); it is
 * never sent anywhere from this page, and the address shown is a sample, not
 * a check that it is free.
 */
export function ClaimName({
    src,
    words,
    host,
}: {
    /** Where this button is, as every start button says (`cta_click`). */
    src: string;
    words: {
        title: string;
        lead: string;
        label: string;
        placeholder: string;
        fallback: string;
        shown: string;
        line: string;
        note: string;
        /** A sample price list on the card: the example business's own plans. */
        plans?: readonly { t: string; p: string }[];
    };
    /** The address ending: "saroh.app". */
    host: string;
}) {
    const [name, setName] = useState("");
    const id = useId();
    const typed = name.trim();
    const slug =
        typed
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "")
            .slice(0, 28) || words.fallback;
    const action = cta({ src, name: typed });

    return (
        <div className="flex flex-wrap items-center gap-10 rounded-[24px] border border-border bg-card p-[clamp(28px,5vw,64px)] text-foreground">
            <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-[18px]">
                <h2 className="m-0 font-display text-[clamp(34px,4vw,52px)] font-bold leading-[1.02] tracking-[-0.045em]">
                    {words.title}
                </h2>
                <p className="m-0 max-w-[40ch] text-[17px] leading-[1.6] text-mk-copy">
                    {words.lead}
                </p>
                <div className="flex max-w-[420px] flex-col gap-1.5">
                    <label
                        htmlFor={id}
                        className="text-[13px] font-semibold text-foreground"
                    >
                        {words.label}
                    </label>
                    <input
                        id={id}
                        type="text"
                        autoComplete="organization"
                        maxLength={60}
                        placeholder={words.placeholder}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={fieldClasses({ className: "h-11 w-full" })}
                    />
                </div>
                <div>
                    <ButtonLink
                        href={action.href}
                        size="kit"
                        onClick={() => {
                            keepButtonSource(src, ACCOUNTS_URL);
                            track("cta_click", {
                                page: src,
                                mode: action.mode,
                            });
                        }}
                    >
                        {action.label}
                    </ButtonLink>
                </div>
            </div>
            <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-3 rounded-[20px] bg-background p-5">
                <div className="flex items-center gap-2 rounded-full border border-mk-line-soft bg-card px-3.5 py-2">
                    <svg
                        aria-hidden
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        className="flex-none text-neutral-500"
                    >
                        <path
                            d="M7 11 V8 A5 5 0 0 1 17 8 V11 M5 11 H19 V20 H5 Z"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                    <span
                        aria-live="polite"
                        className="truncate font-mono text-[14px]"
                    >
                        <span className="font-medium">{slug}</span>
                        <span className="text-neutral-500">.{host}</span>
                    </span>
                </div>
                <div
                    className={cn(
                        "flex flex-col gap-1.5 rounded-[14px] bg-mk-site text-background",
                        words.plans
                            ? "p-6"
                            : "min-h-[150px] justify-end px-6 py-7",
                    )}
                >
                    <span className="font-serif text-[30px] leading-[1.1] [overflow-wrap:anywhere]">
                        {typed || words.shown}
                    </span>
                    <span className="text-[14px] text-mk-site-muted">
                        {words.line}
                    </span>
                    {words.plans ? (
                        <div className="flex flex-col gap-1.5 pt-3">
                            {words.plans.map((o) => (
                                <div
                                    key={o.t}
                                    className="flex justify-between gap-2.5 rounded-[10px] bg-white/[0.08] px-3 py-2.5 text-[14px]"
                                >
                                    <span>{o.t}</span>
                                    <span className="font-semibold">{o.p}</span>
                                </div>
                            ))}
                        </div>
                    ) : null}
                </div>
                <div className="text-[12.5px] text-neutral-500">
                    {words.note}
                </div>
            </div>
        </div>
    );
}

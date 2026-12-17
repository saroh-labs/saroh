"use client";

import type { ReactNode } from "react";
import { useId, useRef, useState } from "react";

import { cn } from "../cn";
import { useAutoplay } from "../kit/autoplay";
import { ring } from "../ring";

export interface FeatureItem {
    name: string;
    line: string;
}

export interface FeatureGroup {
    title: string;
    line: string;
    items: readonly FeatureItem[];
    /** What this group can't do yet, said plainly. */
    note?: string;
    /** The group's one picture, drawn by the page from its world. */
    picture: ReactNode;
}

/** How long a row stays open while the rows step by themselves. */
export const ROW_MS = 5600;

/**
 * Everything the product does, as rows that open beside one picture (board
 * "Live demo home, features as rows", owner 12 Dec 2026). The rows step on
 * their own, a line filling above the open one, until the visitor picks a
 * row; never under reduced motion. Every row's words and picture are in the
 * HTML: a closed row is hidden, not left out.
 */
export function FeatureRows({ groups }: { groups: readonly FeatureGroup[] }) {
    const [at, setAt] = useState(0);
    const [picked, setPicked] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const id = useId();
    useAutoplay(() => setAt((i) => (i + 1) % groups.length), ROW_MS, {
        stopped: picked,
        watch: box,
    });

    return (
        <div
            ref={box}
            className="flex flex-wrap items-stretch gap-x-12 gap-y-8"
        >
            <div className="flex min-w-0 flex-[1_1_340px] flex-col border-b border-border">
                {groups.map((g, i) => {
                    const open = i === at;
                    return (
                        <div
                            key={g.title}
                            className="relative border-t border-border"
                        >
                            {open ? (
                                <span
                                    key={picked ? "still" : `run-${at}`}
                                    aria-hidden
                                    className={cn(
                                        "absolute -top-px left-0 h-0.5 w-full origin-left bg-foreground",
                                        !picked &&
                                            "animate-[mk-fill_5.6s_linear_both] motion-reduce:animate-none",
                                    )}
                                />
                            ) : null}
                            <h3 className="m-0">
                                <button
                                    type="button"
                                    aria-expanded={open}
                                    aria-controls={`${id}-${i}`}
                                    onClick={() => {
                                        setAt(i);
                                        setPicked(true);
                                    }}
                                    className={cn(
                                        "flex w-full items-center justify-between gap-4 bg-transparent px-1 py-[18px] text-left text-foreground transition-colors duration-200 hover:bg-neutral-100",
                                        ring(),
                                    )}
                                >
                                    <span className="font-display text-[21px] font-semibold tracking-[-0.02em]">
                                        {g.title}
                                    </span>
                                    <span
                                        aria-hidden
                                        className="text-[22px] leading-none text-neutral-500"
                                    >
                                        {open ? "−" : "+"}
                                    </span>
                                </button>
                            </h3>
                            <div
                                id={`${id}-${i}`}
                                className={cn(
                                    "mk-st-clean flex-col gap-2.5 px-1 pb-5",
                                    open ? "flex" : "hidden",
                                )}
                            >
                                <p className="m-0 text-[16px] text-neutral-600">
                                    {g.line}
                                </p>
                                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                                    {g.items.map((f) => (
                                        <li
                                            key={f.name}
                                            className="flex items-start gap-2.5 text-[16px] font-medium leading-[1.45]"
                                        >
                                            <svg
                                                aria-hidden
                                                width="16"
                                                height="16"
                                                viewBox="0 0 16 16"
                                                className="mt-1 flex-none text-mk-ok"
                                            >
                                                <path
                                                    d="M3 8.5l3.2 3.2L13 5"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                            </svg>
                                            <span className="flex flex-col gap-px">
                                                <span>{f.name}</span>
                                                <span className="text-[14.5px] font-normal leading-[1.5] text-neutral-600">
                                                    {f.line}
                                                </span>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                {g.note ? (
                                    <p className="m-0 text-[13px] text-neutral-500">
                                        {g.note}
                                    </p>
                                ) : null}
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="flex min-h-[440px] min-w-0 flex-[1.3_1_400px] items-center justify-center rounded-[20px] bg-muted p-8">
                <div className="mk-st-pic">
                    {groups.map((g, i) => (
                        <div key={g.title} className={cn(i !== at && "hidden")}>
                            {g.picture}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

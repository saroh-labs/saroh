"use client";

import type { ReactNode } from "react";
import { useState } from "react";

import type { PublicBatch } from "../../batches/model";
import { EditableText } from "../../editable-text";
import { cn } from "../../lib/utils";
import { cx } from "../kit";
import { Round, useKit } from "../kit-scope";
import { said, SectionHead, StarText, Tick } from "./parts";

/**
 * Ironworks' memberships, class packs and batches (boards 5 and 6), drawn
 * from what the house blocks already read and already do: the plans' and
 * packs' Join and Buy (their sign-in and pay sheets), the batches' join
 * sheet. These pieces only lay them out as the board does; every action
 * is the block's own, handed in as a node.
 */

export const INTERVAL_WORD: Record<string, string> = {
    WEEK: "Weekly",
    MONTH: "Monthly",
    QUARTER: "Quarterly",
    HALF_YEAR: "Half-yearly",
    YEAR: "Yearly",
};

export interface IwPlan {
    id: string;
    name: string;
    description: string | null;
    interval: string;
    mostChosen: boolean;
    /** The business's own pick (DEC-318); absent from an older API. */
    highlighted?: boolean;
}

/**
 * The plan a look raises: the business's own pick where it made one
 * (`highlighted`, DEC-318), else the one most members are on.
 */
export function raisedPlan<P extends IwPlan>(plans: readonly P[]): P | null {
    return (
        plans.find((p) => p.highlighted === true) ??
        plans.find((p) => p.mostChosen) ??
        null
    );
}

/** A Monthly/Quarterly switch only where both are on sale, and the plans it leaves. */
export function useBilling<P extends IwPlan>(plans: readonly P[]) {
    const intervals = Array.from(new Set(plans.map((p) => p.interval)));
    const [every, setEvery] = useState(intervals[0] ?? "MONTH");
    const shown =
        intervals.length > 1
            ? plans.filter((p) => p.interval === every)
            : plans;
    return { intervals, every, setEvery, shown };
}

/** The plans in the board's three columns; the most chosen inked. */
export function IronworksPlans<P extends IwPlan>({
    content,
    title,
    intro,
    plans,
    price,
    ticks,
    action,
    notes,
    packsFollow,
}: {
    /** The section's content, for a look's round marker over it. */
    content?: unknown;
    title: string;
    intro: string | null;
    plans: readonly P[];
    /** The amount, set large, and what it is per ("/ month"). */
    price: (
        plan: P,
    ) => { money: string; per: string | null; gst: string | null } | null;
    ticks: (plan: P) => string[];
    /** The plan's button, the block's own Join. */
    action: (plan: P, highlighted: boolean) => ReactNode;
    /** Joined and not-taking-orders notes, and the Join sheets. */
    notes?: ReactNode;
    /** Packs are drawn right under, in the same band. */
    packsFollow?: boolean;
}) {
    const kit = useKit();
    const { intervals, every, setEvery, shown } = useBilling(plans);
    return (
        <section
            className={cx(
                kit,
                cn("iw iw-pad iw-plans", packsFollow && "iw-has-packs"),
            )}
            aria-label="Memberships"
        >
            <div className={cx(kit, "iw-in")}>
                <Round content={content} />
                <div className={cx(kit, "iw-head")}>
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 18,
                        }}
                    >
                        <h2 className={cx(kit, "d iw-h2")}>
                            <StarText field="title" text={title} />
                        </h2>
                        {intervals.length > 1 ? (
                            <div
                                role="group"
                                aria-label="Billing"
                                className={cx(kit, "iw-seg-group")}
                            >
                                {intervals.map((i) => (
                                    <button
                                        key={i}
                                        type="button"
                                        className={cx(kit, "iw-seg")}
                                        aria-pressed={i === every}
                                        onClick={() => setEvery(i)}
                                    >
                                        {INTERVAL_WORD[i] ?? i}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>
                    {intro ? (
                        <p className="mk">
                            <EditableText field="intro">{intro}</EditableText>
                        </p>
                    ) : null}
                </div>
                {notes}
                <ul className={cx(kit, "iw-pcards")}>
                    {shown.map((plan) => {
                        const hi = plan.id === raisedPlan(shown)?.id;
                        const p = price(plan);
                        const list = ticks(plan);
                        return (
                            <li
                                key={plan.id}
                                className={cx(
                                    kit,
                                    cn("iw-pcard iw-card", hi && "iw-hi"),
                                )}
                            >
                                <span className="lb">
                                    {hi
                                        ? kit.words.mostChosen
                                        : kit.words.planLabel}
                                </span>
                                <h3 className="d">{plan.name}</h3>
                                {said(plan.description) ? (
                                    <p className={cx(kit, "iw-pline")}>
                                        {plan.description}
                                    </p>
                                ) : null}
                                {p ? (
                                    <>
                                        <span className={cx(kit, "iw-price")}>
                                            <span className="d">{p.money}</span>
                                            {p.per ? (
                                                <span>{`/ ${p.per}`}</span>
                                            ) : null}
                                        </span>
                                        {p.gst ? (
                                            <span
                                                className={cx(kit, "iw-gst")}
                                                data-price-gst=""
                                            >
                                                {p.gst}
                                            </span>
                                        ) : null}
                                    </>
                                ) : null}
                                <ul className={cx(kit, "iw-ticks")}>
                                    {list.map((t) => (
                                        <li key={t}>
                                            <Tick />
                                            <span>{t}</span>
                                        </li>
                                    ))}
                                </ul>
                                {action(plan, hi)}
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
}

export interface IwPack {
    id: string;
    name: string;
    validityDays: number;
    description?: string | null;
}

/** The packs as one ruled strip: its name panel, then a cell a pack. */
export function IronworksPacks<P extends IwPack>({
    title,
    line,
    packs,
    price,
    action,
    notes,
    alone,
}: {
    title: string;
    line: string | null;
    packs: readonly P[];
    price: (pack: P) => string;
    action: (pack: P) => ReactNode;
    notes?: ReactNode;
    /** No plans on the page: the packs are the section. */
    alone: boolean;
}) {
    const kit = useKit();
    return (
        <section
            className={cx(
                kit,
                cn("iw iw-pad iw-plans iw-packsec", !alone && "iw-after-plans"),
            )}
            aria-label="Class packs"
        >
            <div className={cx(kit, "iw-in")}>
                {notes}
                <div className={cx(kit, "iw-packs")}>
                    <div className={cx(kit, "iw-packs-head")}>
                        <span className="d">{title}</span>
                        {line ? <span>{line}</span> : null}
                    </div>
                    {packs.map((pack) => (
                        <div key={pack.id} className={cx(kit, "iw-pack")}>
                            <div>
                                <span className="d">{pack.name}</span>
                                <p className="mk">
                                    {kit.words.packUnder?.(pack) ??
                                        validity(pack.validityDays)}
                                </p>
                                <p className={cx(kit, "iw-pack-price")}>
                                    {price(pack)}
                                </p>
                            </div>
                            {action(pack)}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

/** "Use within 45 days", "Use within 6 months". */
export function validity(days: number): string {
    if (days > 0 && days % 30 === 0 && days >= 120) {
        return `Use within ${days / 30} months`;
    }
    return `Use within ${days} ${days === 1 ? "day" : "days"}`;
}

export interface IwBatchCard {
    id: string;
    /** The batch as read, and its two actions, for a look's own card. */
    batch: PublicBatch;
    onJoin: () => void;
    /** Null: the batch takes no single sessions. */
    onOne: (() => void) | null;
    days: string;
    places: string | null;
    time: string;
    name: string;
    /** Who coaches it, then how long it runs: a look sets them in a line or two. */
    meta: string[];
    join: ReactNode;
    one: ReactNode;
}

/** The batches' head: the big heading left, its line right. */
export function IronworksBatchesHead({
    content,
    title,
    intro,
}: {
    content?: unknown;
    title: string;
    intro: string | null;
}) {
    return (
        <>
            <Round content={content} />
            <SectionHead heading={title} headingField="title" intro={intro} />
        </>
    );
}

/** The batches as the board's three cards, each with its own Join. */
export function IronworksBatchCards({
    cards,
}: {
    cards: readonly IwBatchCard[];
}) {
    const kit = useKit();
    return (
        <ul className={cx(kit, "iw-cards")}>
            {cards.map((c) => (
                <li key={c.id}>
                    <div className={cx(kit, "iw-bcard iw-card")}>
                        <div className={cx(kit, "iw-btop")}>
                            <span className="lb">{c.days}</span>
                            {c.places ? <span>{c.places}</span> : null}
                        </div>
                        <span className={cx(kit, "d iw-btime")}>{c.time}</span>
                        <div>
                            <h3>{c.name}</h3>
                            {said(c.batch.description) ? (
                                <p className={cx(kit, "mk iw-bdesc")}>
                                    {c.batch.description}
                                </p>
                            ) : null}
                            <p className={cx(kit, "mk iw-bmeta")}>
                                {c.meta.map((m) => (
                                    <span key={m}>{m}</span>
                                ))}
                            </p>
                        </div>
                        {c.join}
                        {c.one}
                    </div>
                </li>
            ))}
        </ul>
    );
}

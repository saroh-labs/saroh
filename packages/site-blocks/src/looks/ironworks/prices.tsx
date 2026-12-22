"use client";

import type { ReactNode } from "react";
import { useState } from "react";

import { EditableText } from "../../editable-text";
import { cn } from "../../lib/utils";
import { Tick, said } from "./parts";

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
}

/** The plans in the board's three columns; the most chosen inked. */
export function IronworksPlans<P extends IwPlan>({
    title,
    intro,
    plans,
    price,
    ticks,
    action,
    notes,
    packsFollow,
}: {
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
    // A Monthly/Quarterly switch only where both are on sale.
    const intervals = Array.from(new Set(plans.map((p) => p.interval)));
    const [every, setEvery] = useState(intervals[0] ?? "MONTH");
    const shown =
        intervals.length > 1
            ? plans.filter((p) => p.interval === every)
            : plans;
    return (
        <section
            className={cn("iw iw-pad iw-plans", packsFollow && "iw-has-packs")}
            aria-label="Memberships"
        >
            <div className="iw-in">
                <div className="iw-head">
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 18,
                        }}
                    >
                        <h2 className="d iw-h2">
                            <EditableText field="title">{title}</EditableText>
                        </h2>
                        {intervals.length > 1 ? (
                            <div
                                role="group"
                                aria-label="Billing"
                                className="iw-seg-group"
                            >
                                {intervals.map((i) => (
                                    <button
                                        key={i}
                                        type="button"
                                        className="iw-seg"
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
                <ul className="iw-pcards">
                    {shown.map((plan) => {
                        const hi = plan.mostChosen;
                        const p = price(plan);
                        const list = ticks(plan);
                        return (
                            <li
                                key={plan.id}
                                className={cn(
                                    "iw-pcard iw-card",
                                    hi && "iw-hi",
                                )}
                            >
                                <span className="lb">
                                    {hi
                                        ? "Most members pick this"
                                        : "Membership"}
                                </span>
                                <h3 className="d">{plan.name}</h3>
                                {said(plan.description) ? (
                                    <p className="iw-pline">
                                        {plan.description}
                                    </p>
                                ) : null}
                                {p ? (
                                    <>
                                        <span className="iw-price">
                                            <span className="d">{p.money}</span>
                                            {p.per ? (
                                                <span>{`/ ${p.per}`}</span>
                                            ) : null}
                                        </span>
                                        {p.gst ? (
                                            <span
                                                className="iw-gst"
                                                data-price-gst=""
                                            >
                                                {p.gst}
                                            </span>
                                        ) : null}
                                    </>
                                ) : null}
                                <ul className="iw-ticks">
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
    return (
        <section
            className={cn(
                "iw iw-pad iw-plans iw-packsec",
                !alone && "iw-after-plans",
            )}
            aria-label="Class packs"
        >
            <div className="iw-in">
                {notes}
                <div className="iw-packs">
                    <div className="iw-packs-head">
                        <span className="d">{title}</span>
                        {line ? <span>{line}</span> : null}
                    </div>
                    {packs.map((pack) => (
                        <div key={pack.id} className="iw-pack">
                            <div>
                                <span className="d">{pack.name}</span>
                                <p className="mk">
                                    {validity(pack.validityDays)}
                                </p>
                                <p className="iw-pack-price">{price(pack)}</p>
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
    days: string;
    places: string | null;
    time: string;
    name: string;
    meta: string;
    join: ReactNode;
    one: ReactNode;
}

/** The batches' head: the big heading left, its line right. */
export function IronworksBatchesHead({
    title,
    intro,
}: {
    title: string;
    intro: string | null;
}) {
    return (
        <div className="iw-head">
            <h2 className="d iw-h2">
                <EditableText field="title">{title}</EditableText>
            </h2>
            {intro ? (
                <p className="mk">
                    <EditableText field="intro">{intro}</EditableText>
                </p>
            ) : null}
        </div>
    );
}

/** The batches as the board's three cards, each with its own Join. */
export function IronworksBatchCards({
    cards,
}: {
    cards: readonly IwBatchCard[];
}) {
    return (
        <ul className="iw-cards">
            {cards.map((c) => (
                <li key={c.id}>
                    <div className="iw-bcard iw-card">
                        <div className="iw-btop">
                            <span className="lb">{c.days}</span>
                            {c.places ? <span>{c.places}</span> : null}
                        </div>
                        <span className="d iw-btime">{c.time}</span>
                        <div>
                            <h3>{c.name}</h3>
                            <p className="mk iw-bmeta">{c.meta}</p>
                        </div>
                        {c.join}
                        {c.one}
                    </div>
                </li>
            ))}
        </ul>
    );
}

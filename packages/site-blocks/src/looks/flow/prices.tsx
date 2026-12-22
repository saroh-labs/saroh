"use client";

import type { ReactNode } from "react";
import { useState } from "react";

import { cn } from "../../lib/utils";
import { Head, Tick, cols, said } from "./parts";

/**
 * Flow's memberships, class packs and batches (boards 5 and 6), drawn
 * from what the house blocks already read and already do: the plans' and
 * packs' Join and Buy (their sign-in and pay sheets), the batches' join
 * sheet. These pieces only lay them out as the board does; every action
 * is the block's own, handed in as a node.
 */

const INTERVAL_WORD: Record<string, string> = {
    WEEK: "Weekly",
    MONTH: "Monthly",
    QUARTER: "Quarterly",
    HALF_YEAR: "Half-yearly",
    YEAR: "Yearly",
};

export interface FlPlan {
    id: string;
    name: string;
    description: string | null;
    interval: string;
    mostChosen: boolean;
}

/** The plans in the board's three round cards; the most chosen inked. */
export function FlowPlans<P extends FlPlan>({
    eyebrow,
    title,
    intro,
    plans,
    price,
    ticks,
    action,
    notes,
    sheets,
    packsFollow,
}: {
    eyebrow?: string | null;
    title: string;
    intro: string | null;
    plans: readonly P[];
    /** The amount, set large, and what it is per ("month"). */
    price: (
        plan: P,
    ) => { money: string; per: string | null; gst: string | null } | null;
    ticks: (plan: P) => string[];
    /** The plan's button, the block's own Join. */
    action: (plan: P, highlighted: boolean) => ReactNode;
    /** Joined and not-taking-orders notes, the house's own pieces. */
    notes?: ReactNode;
    /** The Join sheets, drawn beside the section, never inside its sheet. */
    sheets?: ReactNode;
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
        <>
            {sheets}
            <section
                className={cn(
                    "fl fl-s fl-sand fl-plans",
                    packsFollow && "fl-has-packs",
                )}
                aria-label="Memberships"
            >
                <div className="fl-phead">
                    <Head eyebrow={eyebrow} field="title" heading={title} />
                    {intro ? <p className="mut">{intro}</p> : null}
                    {intervals.length > 1 ? (
                        <div
                            role="group"
                            aria-label="Billing"
                            className="fl-seg"
                        >
                            {intervals.map((i) => (
                                <button
                                    key={i}
                                    type="button"
                                    aria-pressed={i === every}
                                    onClick={() => setEvery(i)}
                                >
                                    {INTERVAL_WORD[i] ?? i}
                                </button>
                            ))}
                        </div>
                    ) : null}
                </div>
                {notes ? <div className="fl-house">{notes}</div> : null}
                <ul className="fl-pcards" style={cols(shown.length, 3)}>
                    {shown.map((plan) => {
                        const hi = plan.mostChosen;
                        const p = price(plan);
                        const list = ticks(plan);
                        return (
                            <li
                                key={plan.id}
                                className={cn(
                                    "fl-pcard fl-lift",
                                    hi && "fl-hi",
                                )}
                            >
                                {hi ? (
                                    <span className="fl-badge">
                                        Most members pick this
                                    </span>
                                ) : null}
                                <div>
                                    <h3 className="fr">{plan.name}</h3>
                                    {said(plan.description) ? (
                                        <p className="fl-pline">
                                            {plan.description}
                                        </p>
                                    ) : null}
                                </div>
                                {p ? (
                                    <div>
                                        <p className="fl-price">
                                            {p.money}
                                            {p.per ? (
                                                <span>{`/ ${p.per}`}</span>
                                            ) : null}
                                        </p>
                                        {p.gst ? (
                                            <p
                                                className="fl-gst"
                                                data-price-gst=""
                                            >
                                                {p.gst}
                                            </p>
                                        ) : null}
                                    </div>
                                ) : null}
                                {list.length > 0 ? (
                                    <ul className="fl-ticks">
                                        {list.map((t) => (
                                            <li key={t}>
                                                <Tick />
                                                <span>{t}</span>
                                            </li>
                                        ))}
                                    </ul>
                                ) : null}
                                <div className="fl-pgo">{action(plan, hi)}</div>
                            </li>
                        );
                    })}
                </ul>
            </section>
        </>
    );
}

export interface FlPack {
    id: string;
    name: string;
    description?: string | null;
    validityDays: number;
}

/** "Use within 45 days", "Use within 6 months". */
function validity(days: number): string {
    if (days > 0 && days % 30 === 0 && days >= 120) {
        return `Use within ${days / 30} months`;
    }
    return `Use within ${days} ${days === 1 ? "day" : "days"}`;
}

/** The packs as one round strip: its name panel, then a cell a pack. */
export function FlowPacks<P extends FlPack>({
    title,
    line,
    packs,
    price,
    action,
    notes,
    sheets,
    alone,
}: {
    title: string;
    line: string | null;
    packs: readonly P[];
    price: (pack: P) => string;
    action: (pack: P) => ReactNode;
    notes?: ReactNode;
    /** The Buy sheets, drawn beside the section. */
    sheets?: ReactNode;
    /** No plans on the page: the packs are the section. */
    alone: boolean;
}) {
    return (
        <>
            {sheets}
            <section
                className={cn(
                    "fl fl-s fl-sand fl-packsec",
                    !alone && "fl-after-plans",
                )}
                aria-label="Class packs"
            >
                {notes ? <div className="fl-house">{notes}</div> : null}
                <div className="fl-packs" style={cols(packs.length, 4)}>
                    <div className="fl-packs-head">
                        <h3 className="lb">{title}</h3>
                        {line ? <p className="fr">{line}</p> : null}
                    </div>
                    {packs.map((pack) => (
                        <div key={pack.id} className="fl-pack">
                            <div>
                                <p className="fr">{pack.name}</p>
                                <p className="mut">
                                    {said(pack.description) ??
                                        validity(pack.validityDays)}
                                </p>
                            </div>
                            <div>
                                <span className="fl-price">{price(pack)}</span>
                                {action(pack)}
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </>
    );
}

export interface FlBatchCard {
    id: string;
    days: string;
    places: string | null;
    time: string;
    name: string;
    meta: string;
    join: ReactNode;
    one: ReactNode;
}

/** The batches' head: the label and heading left, its line right. */
export function FlowBatchesHead({
    eyebrow,
    title,
    intro,
}: {
    eyebrow?: string | null;
    title: string;
    intro: string | null;
}) {
    return (
        <div className="fl-head">
            <Head eyebrow={eyebrow} field="title" heading={title} />
            {intro ? <p className="fl-bline">{intro}</p> : null}
        </div>
    );
}

/** The batches as the board's three arched cards, each with its own Join. */
export function FlowBatchCards({ cards }: { cards: readonly FlBatchCard[] }) {
    return (
        <ul className="fl-bcards" style={cols(cards.length, 3)}>
            {cards.map((c) => (
                <li key={c.id} className="fl-bcard fl-lift">
                    <span className="fl-bdays">{c.days}</span>
                    <div className="fl-bwho">
                        <h3 className="fr">{c.name}</h3>
                        <p className="fl-bmeta">{c.meta}</p>
                        {c.places ? (
                            <p className="fl-bplaces">{c.places}</p>
                        ) : null}
                    </div>
                    <p className="fr fl-btime">{c.time}</p>
                    {c.join}
                    {c.one}
                </li>
            ))}
        </ul>
    );
}

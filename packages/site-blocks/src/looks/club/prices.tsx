"use client";

import type { ReactNode } from "react";
import { useState } from "react";

import { EditableText } from "../../editable-text";
import { cn } from "../../lib/utils";
import { said } from "../ironworks/parts";
import { validity } from "../ironworks/prices";
import { Eyebrow, Tick, Words } from "./parts";

/**
 * Club's memberships, class packs and batches (boards 5 and 6), drawn from
 * what the house blocks already read and already do: the plans' and packs'
 * Join and Buy (their sign-in and pay sheets), the batches' join sheet.
 * These pieces only lay them out as the board does; every action is the
 * block's own, handed in as a node.
 */

const INTERVAL_WORD: Record<string, string> = {
    WEEK: "Weekly",
    MONTH: "Monthly",
    QUARTER: "Quarterly",
    HALF_YEAR: "Half-yearly",
    YEAR: "Yearly",
};

export interface ClPlan {
    id: string;
    name: string;
    description: string | null;
    interval: string;
    mostChosen: boolean;
}

/** The plans in the board's three columns; the most chosen on the green. */
export function ClubPlans<P extends ClPlan>({
    eyebrow,
    title,
    intro,
    plans,
    price,
    ticks,
    action,
    notes,
    packsFollow,
}: {
    eyebrow?: string;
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
            className={cn(
                "cl cl-s cl-paper cl-plans",
                packsFollow && "cl-has-packs",
            )}
            aria-label="Memberships"
        >
            <Eyebrow>{eyebrow}</Eyebrow>
            <div className="cl-head">
                <h2 className="cl-h2">
                    <Words field="title">{title}</Words>
                </h2>
                {intro ? (
                    <p>
                        <EditableText field="intro">{intro}</EditableText>
                    </p>
                ) : null}
                {intervals.length > 1 ? (
                    <div
                        role="group"
                        aria-label="Billing"
                        className="cl-chips cl-bill"
                    >
                        <span className="lb">Billing</span>
                        {intervals.map((i) => (
                            <button
                                key={i}
                                type="button"
                                className="cl-chip cl-ul"
                                aria-pressed={i === every}
                                onClick={() => setEvery(i)}
                            >
                                {INTERVAL_WORD[i] ?? i}
                            </button>
                        ))}
                    </div>
                ) : null}
            </div>
            {notes}
            <ul className="cl-pcards">
                {shown.map((plan, n) => {
                    const hi = plan.mostChosen;
                    const p = price(plan);
                    const list = ticks(plan);
                    return (
                        <li
                            key={plan.id}
                            className={cn("cl-pcard", hi && "cl-hi")}
                        >
                            <span className="cl-plabel">
                                {hi
                                    ? "Most chosen"
                                    : String(n + 1).padStart(2, "0")}
                            </span>
                            <div>
                                <h3 className="se">{plan.name}</h3>
                                {said(plan.description) ? (
                                    <p className="cl-pline">
                                        {plan.description}
                                    </p>
                                ) : null}
                            </div>
                            {p ? (
                                <>
                                    <p className="se cl-price">
                                        {p.money}
                                        {p.per ? (
                                            <span>{` / ${p.per}`}</span>
                                        ) : null}
                                    </p>
                                    {p.gst ? (
                                        <span
                                            className="cl-gst"
                                            data-price-gst=""
                                        >
                                            {p.gst}
                                        </span>
                                    ) : null}
                                </>
                            ) : null}
                            {list.length > 0 ? (
                                <ul className="cl-ticks">
                                    {list.map((t) => (
                                        <li key={t}>
                                            <Tick size={16} />
                                            <span>{t}</span>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                            {action(plan, hi)}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export interface ClPack {
    id: string;
    name: string;
    description: string | null;
    validityDays: number;
}

/** The packs as one ruled strip: its name, then a cell a pack. */
export function ClubPacks<P extends ClPack>({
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
                "cl cl-s cl-paper cl-plans cl-packsec",
                !alone && "cl-after-plans",
            )}
            aria-label="Class packs"
        >
            {notes}
            <div className="cl-packs">
                <div className="cl-packs-head">
                    <h3 className="lb">{title}</h3>
                    {line ? <p className="se">{line}</p> : null}
                </div>
                {packs.map((pack) => (
                    <div key={pack.id} className="cl-pack">
                        <div>
                            <p className="se cl-pack-name">{pack.name}</p>
                            <p className="mut">
                                {said(pack.description) ??
                                    validity(pack.validityDays)}
                            </p>
                        </div>
                        <div className="cl-pack-buy">
                            <span className="se cl-pack-price">
                                {price(pack)}
                            </span>
                            {action(pack)}
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}

export interface ClBatchCard {
    id: string;
    days: string;
    places: string | null;
    time: string;
    name: string;
    meta: string;
    join: ReactNode;
    one: ReactNode;
}

/** The batches' head: the label, the heading left, its line right. */
export function ClubBatchesHead({
    eyebrow,
    title,
    intro,
}: {
    eyebrow?: string;
    title: string;
    intro: string | null;
}) {
    return (
        <>
            <Eyebrow>{eyebrow}</Eyebrow>
            <div className="cl-head">
                <h2 className="cl-h2">
                    <Words field="title">{title}</Words>
                </h2>
                {intro ? (
                    <p>
                        <EditableText field="intro">{intro}</EditableText>
                    </p>
                ) : null}
            </div>
        </>
    );
}

/** The batches as the board's ruled columns, each with its own Join. */
export function ClubBatchCards({ cards }: { cards: readonly ClBatchCard[] }) {
    return (
        <ul className="cl-bgrid">
            {cards.map((c) => (
                <li key={c.id}>
                    <div className="cl-bcard">
                        <span className="cl-bdays">{c.days}</span>
                        <p className="se cl-btime">{c.time}</p>
                        <h3 className="se">{c.name}</h3>
                        {c.meta ? <p className="cl-bmeta">{c.meta}</p> : null}
                        {c.places ? (
                            <p className="cl-bplaces">{c.places}</p>
                        ) : null}
                        <div className="cl-bgo">
                            {c.join}
                            {c.one}
                        </div>
                    </div>
                </li>
            ))}
        </ul>
    );
}

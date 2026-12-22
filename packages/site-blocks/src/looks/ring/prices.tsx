"use client";

import type { ReactNode } from "react";
import { useState } from "react";

import { cn } from "../../lib/utils";
import { Clock, Tick, said } from "../ironworks/parts";
import type { IwBatchCard, IwPack, IwPlan } from "../ironworks/prices";
import { validity } from "../ironworks/prices";
import { Person, RgText, Round } from "./parts";

/**
 * Ring's memberships, class packs and batches (boards 5 and 7), drawn from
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

/** The plans as the board's white cards on bone; the most chosen inked. */
export function RingPlans<P extends IwPlan>({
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
    /** The section's content, for its round marker's word. */
    content: unknown;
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
                "rg rg-bone rg-pad rg-plans",
                packsFollow && "rg-has-packs",
            )}
            aria-label="Memberships"
        >
            <div className="rg-in">
                <Round content={content} />
                <div className="rg-head">
                    <div className="rg-headl">
                        <h2 className="d rg-h2">
                            <RgText field="title" text={title} />
                        </h2>
                        {intervals.length > 1 ? (
                            <div
                                role="group"
                                aria-label="Billing"
                                className="rg-seg-group"
                            >
                                {intervals.map((i) => (
                                    <button
                                        key={i}
                                        type="button"
                                        className="rg-seg"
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
                            <RgText field="intro" text={intro} />
                        </p>
                    ) : null}
                </div>
                {notes}
                <ul className="rg-pcards">
                    {shown.map((plan) => {
                        const hi = plan.mostChosen;
                        const p = price(plan);
                        const list = ticks(plan);
                        return (
                            <li
                                key={plan.id}
                                className={cn(
                                    "rg-pcard rg-card",
                                    hi && "rg-hi",
                                )}
                            >
                                <span className="lb">
                                    {hi
                                        ? "Most members pick this"
                                        : "Membership"}
                                </span>
                                <h3 className="d">{plan.name}</h3>
                                {said(plan.description) ? (
                                    <p className="rg-pline">
                                        {plan.description}
                                    </p>
                                ) : null}
                                {p ? (
                                    <>
                                        <span className="rg-price">
                                            <span className="d">{p.money}</span>
                                            {p.per ? (
                                                <span>{`/ ${p.per}`}</span>
                                            ) : null}
                                        </span>
                                        {p.gst ? (
                                            <span
                                                className="rg-gst"
                                                data-price-gst=""
                                            >
                                                {p.gst}
                                            </span>
                                        ) : null}
                                    </>
                                ) : null}
                                <ul className="rg-ticks">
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

/** The packs as one inked pill: its name, then a cell a pack. */
export function RingPacks<P extends IwPack>({
    content,
    title,
    line,
    packs,
    price,
    action,
    notes,
    alone,
}: {
    content: unknown;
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
                "rg rg-bone rg-pad rg-plans rg-packsec",
                !alone && "rg-after-plans",
            )}
            aria-label="Class packs"
        >
            <div className="rg-in">
                {alone ? <Round content={content} /> : null}
                {notes}
                <div
                    className={cn("rg-packs", packs.length > 2 && "rg-many")}
                    style={alone ? { marginTop: 36 } : undefined}
                >
                    <div className="rg-packs-head">
                        <span className="d">{title}</span>
                        {line ? <span>{line}</span> : null}
                    </div>
                    {packs.map((pack) => (
                        <div key={pack.id} className="rg-pack">
                            <div>
                                <span className="d">{pack.name}</span>
                                <p className="mk">
                                    {validity(pack.validityDays)}
                                </p>
                                <p className="rg-pack-price">{price(pack)}</p>
                            </div>
                            {action(pack)}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

/** A batch's card; `coach` and `length` are the board's two icon lines. */
export interface RgBatchCard extends Omit<IwBatchCard, "meta"> {
    coach: string | null;
    length: string;
}

/** The batches' head: the round, the big heading left, its line right. */
export function RingBatchesHead({
    content,
    title,
    intro,
}: {
    content: unknown;
    title: string;
    intro: string | null;
}) {
    return (
        <>
            <Round content={content} />
            <div className="rg-head">
                <h2 className="d rg-h2">
                    <RgText field="title" text={title} />
                </h2>
                {intro ? (
                    <p className="mk">
                        <RgText field="intro" text={intro} />
                    </p>
                ) : null}
            </div>
        </>
    );
}

/** The batches as the board's three cards, each with its own Join. */
export function RingBatchCards({ cards }: { cards: readonly RgBatchCard[] }) {
    return (
        <ul className="rg-cards">
            {cards.map((c) => (
                <li key={c.id}>
                    <div className="rg-bcard rg-card">
                        <div className="rg-btop">
                            <span className="lb">{c.days}</span>
                            {c.places ? <span>{c.places}</span> : null}
                        </div>
                        <div className="rg-bbody">
                            <span className="d rg-btime">{c.time}</span>
                            <h3>{c.name}</h3>
                            <ul className="rg-bmeta">
                                {c.coach ? (
                                    <li>
                                        <Person />
                                        {`Coach ${c.coach}`}
                                    </li>
                                ) : null}
                                <li>
                                    <Clock />
                                    {c.length}
                                </li>
                            </ul>
                            {c.join}
                            {c.one}
                        </div>
                    </div>
                </li>
            ))}
        </ul>
    );
}

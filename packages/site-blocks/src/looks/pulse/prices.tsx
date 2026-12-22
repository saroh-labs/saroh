"use client";

import type { ReactNode } from "react";
import { useState } from "react";

import { EditableText } from "../../editable-text";
import { cn } from "../../lib/utils";
import { Tick, said } from "../ironworks/parts";
import type { IwBatchCard, IwPack, IwPlan } from "../ironworks/prices";
import { validity } from "../ironworks/prices";
import { Time } from "./parts";

/**
 * Pulse's memberships, class packs and batches (boards 6, 7 and 8), drawn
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

/** The plans in the board's three round cards; the most chosen in the accent, raised. */
export function PulsePlans<P extends IwPlan>({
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
    eyebrow?: string | null;
    title: string;
    intro: string | null;
    plans: readonly P[];
    /** The amount, and what it is per ("month"). */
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
            className={cn("pz pz-plans", packsFollow && "pz-has-packs")}
            aria-label="Memberships"
        >
            <div className="pz-in">
                <div className="pz-plans-head">
                    {eyebrow ? <p className="lb pz-pk">{eyebrow}</p> : null}
                    <h2 className="d pz-h2">
                        <EditableText field="title">{title}</EditableText>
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
                            className="pz-seg"
                        >
                            {intervals.map((i) => (
                                <button
                                    key={i}
                                    type="button"
                                    className="pz-btn pz-sm pz-pick"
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
                <ul className="pz-pcards" data-n={shown.length}>
                    {shown.map((plan) => {
                        const hi = plan.mostChosen;
                        const p = price(plan);
                        return (
                            <li
                                key={plan.id}
                                className={cn(
                                    "pz-pcard pz-lift",
                                    hi && "pz-hi",
                                )}
                            >
                                {hi ? (
                                    <span className="pz-tag">Most picked</span>
                                ) : null}
                                {said(plan.description) ? (
                                    <p className="lb">{plan.description}</p>
                                ) : null}
                                <h3 className="d">{plan.name}</h3>
                                {p ? (
                                    <p className="pz-price">
                                        {p.money}
                                        {p.per ? (
                                            <span>{` / ${p.per}`}</span>
                                        ) : null}
                                    </p>
                                ) : null}
                                {p?.gst ? (
                                    <p className="pz-gst" data-price-gst="">
                                        {p.gst}
                                    </p>
                                ) : null}
                                <ul className="pz-ticks">
                                    {ticks(plan).map((t) => (
                                        <li key={t}>
                                            <Tick size={20} />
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

/** The packs, each one ruled strip: its name, its line, the price and Buy. */
export function PulsePacks<P extends IwPack & { description?: string | null }>({
    title,
    packs,
    price,
    action,
    notes,
    alone,
}: {
    title: string;
    packs: readonly P[];
    price: (pack: P) => string;
    action: (pack: P) => ReactNode;
    notes?: ReactNode;
    /** No plans on the page: the packs are the section. */
    alone: boolean;
}) {
    return (
        <section
            className={cn("pz pz-plans pz-packsec", !alone && "pz-after-plans")}
            aria-label="Class packs"
        >
            <div className="pz-in">
                {notes}
                {packs.map((pack) => (
                    <div key={pack.id} className="pz-pack">
                        <p className="lb pz-pk">{title}</p>
                        <h3>{pack.name}</h3>
                        <p className="pz-pack-line">
                            {said(pack.description) ??
                                validity(pack.validityDays)}
                        </p>
                        <div className="pz-pack-buy">
                            <p className="pz-pack-price">{price(pack)}</p>
                            {action(pack)}
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}

/** The batches' head: its label and heading left, its line right. */
export function PulseBatchesHead({
    eyebrow,
    title,
    intro,
}: {
    eyebrow?: string | null;
    title: string;
    intro: string | null;
}) {
    return (
        <div className="pz-head">
            <div>
                {eyebrow ? <p className="lb">{eyebrow}</p> : null}
                <h2 className="d pz-h2">
                    <EditableText field="title">{title}</EditableText>
                </h2>
            </div>
            {intro ? (
                <p>
                    <EditableText field="intro">{intro}</EditableText>
                </p>
            ) : null}
        </div>
    );
}

/** The batches as the board's three dark cards, each with its own Join. */
export function PulseBatchCards({ cards }: { cards: readonly IwBatchCard[] }) {
    return (
        <ul className="pz-bcards">
            {cards.map((c) => {
                const [t = c.time, ap = ""] = c.time.split(" ");
                return (
                    <li key={c.id} className="pz-bcard pz-lift">
                        <p className="lb pz-pk">
                            {[c.days, c.places].filter(Boolean).join(" · ")}
                        </p>
                        <Time t={t} ap={ap} className="pz-btime" />
                        <h3>{c.name}</h3>
                        <p className="pz-bmeta">{c.meta}</p>
                        <div className="pz-bgo">
                            {c.join}
                            {c.one}
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

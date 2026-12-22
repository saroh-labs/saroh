"use client";

import { EditableText } from "../../editable-text";
import { cn } from "../../lib/utils";
import { said, StarText } from "../ironworks/parts";
import type {
    IronworksBatchCards,
    IronworksBatchesHead,
    IronworksPacks,
    IronworksPlans,
    IwPack,
    IwPlan,
} from "../ironworks/prices";
import {
    INTERVAL_WORD,
    raisedPlan,
    useBilling,
    validity,
} from "../ironworks/prices";
import { Eyebrow, eyebrowOf, Tick } from "./parts";
import { CLUB_WORDS } from "./words";

/**
 * Club's memberships, class packs and batches (boards 5 and 6), laid out
 * as its board does from what their blocks hand every look (`../pieces`):
 * the plans' and packs' Join and Buy (their sign-in and pay sheets), the
 * batches' join sheet. Every action is the block's own, handed in as a
 * node; only the drawing is Club's.
 */

/** The plans in the board's three columns; the raised one on the green. */
export function ClubPlans<P extends IwPlan>(
    props: Parameters<typeof IronworksPlans<P>>[0],
) {
    const { title, intro, price, ticks, action } = props;
    const { intervals, every, setEvery, shown } = useBilling(props.plans);
    const raised = raisedPlan(shown);
    return (
        <section
            className={cn(
                "cl cl-s cl-paper cl-plans",
                props.packsFollow && "cl-has-packs",
            )}
            aria-label="Memberships"
        >
            <Eyebrow>{eyebrowOf(props.content)}</Eyebrow>
            <div className="cl-head">
                <h2 className="cl-h2">
                    <StarText field="title" text={title} />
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
            {props.notes}
            <ul className="cl-pcards">
                {shown.map((plan, n) => {
                    const hi = plan.id === raised?.id;
                    const p = price(plan);
                    const list = ticks(plan);
                    return (
                        <li
                            key={plan.id}
                            className={cn("cl-pcard", hi && "cl-hi")}
                        >
                            <span className="cl-plabel">
                                {hi
                                    ? CLUB_WORDS.mostChosen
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

/** The packs as one ruled strip: its name, then a cell a pack. */
export function ClubPacks<P extends IwPack>(
    props: Parameters<typeof IronworksPacks<P>>[0],
) {
    const { alone, line } = props;
    return (
        <section
            className={cn(
                "cl cl-s cl-paper cl-plans cl-packsec",
                !alone && "cl-after-plans",
            )}
            aria-label="Class packs"
        >
            {props.notes}
            <div className="cl-packs">
                <div className="cl-packs-head">
                    {/* Under the plans the strip is the board's "Packs". */}
                    <h3 className="lb">{alone ? props.title : "Packs"}</h3>
                    {line ? <p className="se">{line}</p> : null}
                </div>
                {props.packs.map((pack) => (
                    <div key={pack.id} className="cl-pack">
                        <div>
                            <p className="se cl-pack-name">{pack.name}</p>
                            <p className="mut">
                                {/* What the pack is for, where the business
                                    says; else how long it lasts. */}
                                {said(
                                    (pack as { description?: unknown })
                                        .description,
                                ) ?? validity(pack.validityDays)}
                            </p>
                        </div>
                        <div className="cl-pack-buy">
                            <span className="se cl-pack-price">
                                {props.price(pack)}
                            </span>
                            {props.action(pack)}
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}

/** The batches' head: the label, the heading left, its line right. */
export function ClubBatchesHead({
    content,
    title,
    intro,
}: Parameters<typeof IronworksBatchesHead>[0]) {
    return (
        <>
            <Eyebrow>{eyebrowOf(content)}</Eyebrow>
            <div className="cl-head">
                <h2 className="cl-h2">
                    <StarText field="title" text={title} />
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
export function ClubBatchCards({
    cards,
}: Parameters<typeof IronworksBatchCards>[0]) {
    return (
        <ul className="cl-bgrid">
            {cards.map((c) => (
                <li key={c.id}>
                    <div className="cl-bcard">
                        <span className="cl-bdays">{c.days}</span>
                        <p className="se cl-btime">{c.time}</p>
                        <h3 className="se">{c.name}</h3>
                        {/* Who coaches it; the board says no length here. */}
                        {said(c.batch.staffName) ? (
                            <p className="cl-bmeta">{c.batch.staffName}</p>
                        ) : null}
                        {said(c.batch.description) ? (
                            <p className="cl-bmeta">{c.batch.description}</p>
                        ) : null}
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

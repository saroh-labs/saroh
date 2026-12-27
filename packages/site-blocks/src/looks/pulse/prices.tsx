"use client";

import { cn } from "../../lib/utils";
import { SiteLink } from "../../site-link";
import { useClassesHrefs } from "../classes-link";
import { clockParts } from "../ironworks/data";
import { said } from "../ironworks/parts";
import type { IronworksPacks, IwBatchCard, IwPack } from "../ironworks/prices";
import { validity } from "../ironworks/prices";
import { Time } from "./parts";

/**
 * Pulse's batches and class pack (boards 6 and 8), drawn from what the
 * house blocks already read and do: the batch's Join is the block's own
 * button, "See dates" opens its sheet of dates (where one session is
 * booked), and the pack's Buy is the block's own.
 */

/** The batches as the board's three dark cards. */
export function PulseBatchCards({ cards }: { cards: readonly IwBatchCard[] }) {
    const { classes } = useClassesHrefs();
    return (
        <ul className="pz-cards">
            {cards.map((c) => {
                const { t, ap } = clockParts(
                    `${Math.floor(c.batch.startMinute / 60)}:${String(c.batch.startMinute % 60).padStart(2, "0")}`,
                );
                return (
                    <li key={c.id}>
                        <div className="pz-bcard pz-card">
                            <p className="lb pz-bdays">
                                {[c.days, c.places].filter(Boolean).join(" · ")}
                            </p>
                            <Time t={t} ap={ap} className="pz-btime" />
                            <h3>{c.name}</h3>
                            <p className="pz-bmeta">
                                {said(c.batch.description)
                                    ? // The board's one line: who, then the batch's own words.
                                      [
                                          c.batch.staffName
                                              ? `With ${c.batch.staffName}.`
                                              : null,
                                          c.batch.description,
                                      ]
                                          .filter(Boolean)
                                          .join(" ")
                                    : [
                                          c.batch.staffName
                                              ? `With ${c.batch.staffName}`
                                              : null,
                                          `${c.batch.durationMinutes} min`,
                                      ]
                                          .filter(Boolean)
                                          .join(" · ")}
                            </p>
                            <div className="pz-bgo">
                                {c.join}
                                {c.onOne ? (
                                    <button
                                        type="button"
                                        className="pz-btn pz-sm pz-bo"
                                        onClick={c.onOne}
                                    >
                                        See dates
                                    </button>
                                ) : classes ? (
                                    <SiteLink
                                        href={classes}
                                        className="pz-btn pz-sm pz-bo"
                                    >
                                        See dates
                                    </SiteLink>
                                ) : null}
                            </div>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

/** The pack as the board's one ruled row: its label, name, line, price, Buy. */
export function PulsePacks<P extends IwPack>(
    props: Parameters<typeof IronworksPacks<P>>[0],
) {
    const { title, packs, price, action, notes, alone } = props;
    return (
        <section
            className={cn("pz pz-plans pz-packsec", !alone && "pz-after-plans")}
            aria-label="Class packs"
        >
            <div className="pz-in">
                {notes}
                {packs.map((pack) => (
                    <div key={pack.id} className="pz-pack">
                        {/* "Class packs" over one pack is "Class pack". */}
                        <p className="lb">
                            {packs.length === 1 && title === "Class packs"
                                ? "Class pack"
                                : title}
                        </p>
                        <h3>{pack.name}</h3>
                        <p className="pz-pack-line">
                            {said(
                                (pack as { description?: string | null })
                                    .description,
                            ) ?? validity(pack.validityDays)}
                        </p>
                        <p className="pz-pack-price">{price(pack)}</p>
                        {action(pack)}
                    </div>
                ))}
            </div>
        </section>
    );
}

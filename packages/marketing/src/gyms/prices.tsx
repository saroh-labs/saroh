"use client";

import { useState } from "react";

import { Icon } from "./parts";
import type { GymPrices } from "./plans";
import type { GymsWords } from "./words";

/** The plans a gym would choose from, priced by the month or by the year. */
export function Prices({
    plans,
    words,
    yearly: offered,
    src,
}: GymPrices & {
    words: GymsWords["prices"];
    src: string;
}) {
    const [cycle, setCycle] = useState<"month" | "year">("month");
    return (
        <section className="cost live" id="cost">
            <div className="wrap">
                <div className="ch">
                    <h2>{words.title}</h2>
                    {offered ? (
                        <div className="seg" role="group" aria-label="Billing">
                            {(["month", "year"] as const).map((c) => (
                                <button
                                    key={c}
                                    type="button"
                                    aria-pressed={cycle === c}
                                    onClick={() => setCycle(c)}
                                >
                                    {c === "month" ? "Monthly" : "Yearly"}
                                </button>
                            ))}
                        </div>
                    ) : null}
                </div>
                <div className="plans">
                    {plans.map((p) => (
                        <div
                            key={p.id}
                            className={p.main ? "plan main" : "plan"}
                        >
                            <h3>{p.name}</h3>
                            <p>{words.plans[p.id].line}</p>
                            <div className="pr" aria-live="polite">
                                <b>{p[cycle].price}</b>
                                {p[cycle].per ? (
                                    <span>{p[cycle].per}</span>
                                ) : null}
                                <small>{p[cycle].note}</small>
                            </div>
                            <ul>
                                {p.lines.map((line) => (
                                    <li key={line}>
                                        <Icon name="check" />
                                        {line}
                                    </li>
                                ))}
                            </ul>
                            <a
                                className={p.main ? "btn" : "btn line"}
                                href={p.start[cycle].href}
                                data-cta={`${src}-${p.id}`}
                            >
                                {p.start[cycle].label}
                            </a>
                        </div>
                    ))}
                </div>
                <p className="fine">
                    {words.fine} <a href="/pricing">{words.link}</a>.
                </p>
            </div>
        </section>
    );
}

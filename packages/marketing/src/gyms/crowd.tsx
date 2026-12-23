"use client";

import { useEffect, useId, useRef, useState } from "react";

import { countTo } from "./motion";
import type { GymsWords } from "./words";

const MOST = 300;
/** A fixed scatter in whole numbers, so every browser and the server agree. */
const SCATTER = Array.from(
    { length: MOST },
    (_, k) => Math.imul(k + 11, 2654435761) >>> 0,
);
const latest = (members: number) =>
    Array.from({ length: members }, (_, k) => k).sort(
        (a, b) => SCATTER[a] - SCATTER[b],
    );

/** Every dot is a member: what the late ones owe, and what a reminder brings in. */
export function Crowd({
    money,
    crowd,
}: {
    money: GymsWords["money"];
    crowd: GymsWords["crowd"];
}) {
    const id = useId();
    const [members, setMembers] = useState(120);
    const [fee, setFee] = useState(crowd.fee);
    const [wanted, setLate] = useState(18);
    const [paid, setPaid] = useState(false);
    const out = useRef<HTMLElement>(null);
    const late = Math.min(wanted, members);
    const show = (n: number) => money.symbol + n.toLocaleString(money.locale);
    const due = paid ? 0 : late * fee;
    const { symbol, locale } = money;
    useEffect(() => {
        if (out.current)
            countTo(out.current, due, (n) => symbol + n.toLocaleString(locale));
    }, [due, symbol, locale]);
    const isLate = new Set(latest(members).slice(0, late));
    const sliders = [
        {
            label: "Members",
            value: members,
            shown: String(members),
            set: setMembers,
            range: { min: 20, max: MOST, step: 5 },
        },
        {
            label: "Monthly fee",
            value: fee,
            shown: show(fee),
            set: setFee,
            range: { min: crowd.min, max: crowd.max, step: crowd.step },
        },
        {
            label: "Pay late",
            value: wanted,
            shown: String(late),
            set: setLate,
            range: { min: 0, max: 80, step: 1 },
        },
    ];
    return (
        <section className="count" id="count">
            <div className="wrap">
                <div className="lead">
                    <h2>
                        Every dot is a member. <em>These haven&apos;t paid.</em>
                    </h2>
                    <div className="sum">
                        {/* The first figure is the server's; the effect counts from there. */}
                        <b ref={out}>{show(18 * crowd.fee)}</b>
                        <span aria-live="polite">
                            {paid
                                ? "left, if they all pay from the reminder"
                                : "waiting to be collected each month"}
                        </span>
                    </div>
                    <div className="ctl">
                        {sliders.map((s) => (
                            <div key={s.label}>
                                <label htmlFor={`${id}${s.label}`}>
                                    {s.label}
                                    <b>{s.shown}</b>
                                </label>
                                <input
                                    id={`${id}${s.label}`}
                                    type="range"
                                    {...s.range}
                                    value={s.value}
                                    aria-valuetext={s.shown}
                                    onChange={(e) => {
                                        setPaid(false);
                                        s.set(Number(e.target.value));
                                    }}
                                />
                            </div>
                        ))}
                    </div>
                    <button
                        type="button"
                        className="btn"
                        onClick={() => setPaid(!paid)}
                    >
                        {paid ? "Start again" : "Remind them all"}
                    </button>
                </div>
                <div className="crowd" aria-hidden>
                    {Array.from({ length: members }, (_, k) => (
                        <i
                            key={k}
                            className={
                                isLate.has(k)
                                    ? paid
                                        ? "late paid"
                                        : "late"
                                    : undefined
                            }
                            style={
                                paid
                                    ? { transitionDelay: `${(k % 40) * 18}ms` }
                                    : undefined
                            }
                        />
                    ))}
                </div>
            </div>
        </section>
    );
}

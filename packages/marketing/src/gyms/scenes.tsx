import type { CSSProperties, ReactNode } from "react";

import { Face, Icon, Pic, Qr } from "./parts";
import type { GymsSample, SceneId } from "./words";

/*
 * Every feature is a scene: a small piece of the product that moves by
 * itself. This is its markup; `motion.ts` adds `on1`, `on2`, … while it is on
 * screen and `scenes.css` does the rest. A picture for the eye only: the
 * heading beside it says the same, so it is hidden from screen readers.
 */
type Money = (n: number) => string;
interface Props {
    s: GymsSample;
    money: Money;
}

const beat = (k: number) => ({ "--k": k }) as CSSProperties;
const HOURS = ["4 pm", "5 pm", "6 pm", "7 pm", "8 pm", "9 pm"];
/** The beat each free hour is taken on. */
const SLOT_BEAT: Record<number, number> = { 1: 3, 2: 2, 4: 4, 5: 5 };
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const SCENES: Record<SceneId, (p: Props) => ReactNode> = {
    fees: ({ s, money }) => (
        <div className="sc-fees">
            <div className="total">
                <span>{s.fees.title}</span>
                <b data-odo={s.fees.totals.join()}>{money(s.fees.totals[0])}</b>
            </div>
            <ul>
                {s.fees.rows.map((r, k) => (
                    <li key={r.name} className={`b${k + 2}`}>
                        <i className="ok">
                            <Icon name="check" />
                        </i>
                        <span>
                            {r.name}
                            <small>{s.fees.how}</small>
                        </span>
                        <b>{money(r.amount)}</b>
                    </li>
                ))}
            </ul>
        </div>
    ),
    places: ({ s }) => (
        <div className="sc-places">
            <div className="cls">
                <b>HIIT</b>
                <span>Tomorrow, 6:00 am</span>
            </div>
            <div className="dots12">
                {s.names.map((n, k) => (
                    <span
                        key={n}
                        className={`pl ${k < 6 ? "had" : `b${k - 4}`}`}
                    >
                        {n.slice(0, 2)}
                    </span>
                ))}
            </div>
            <div className="flap">
                <span>Places left</span>
                <span className="full b8">Full</span>
            </div>
        </div>
    ),
    wait: ({ s }) => (
        <div className="sc-wait">
            <div className="seat">
                <div className="who out">
                    {s.wait.out}
                    <small className="two">
                        <i>booked, 6 pm</i>
                        <i>can&apos;t make it</i>
                    </small>
                </div>
                <div className="who in">
                    {s.wait.next}
                    <small>got the place</small>
                </div>
            </div>
            <div className="queue">
                {[s.wait.next, ...s.wait.queue].map((n, k) => (
                    <span key={n} className={`q q${k + 1}`}>
                        {n}
                    </span>
                ))}
            </div>
            <p className="mailed">
                <Icon name="mail" />
                {s.wait.mail}
            </p>
        </div>
    ),
    remind: ({ s, money }) => (
        <div className="sc-remind">
            <ul>
                {s.late.map((n, k) => (
                    <li key={n} className={`l${k}`}>
                        <span>
                            {n}
                            <small>{money(s.fee)}</small>
                        </span>
                        <em>
                            <i className="late">Late</i>
                            <i className="sent">Reminded</i>
                            <i className="paid">Paid</i>
                        </em>
                        <b className="env">
                            <Icon name="mail" />
                        </b>
                    </li>
                ))}
            </ul>
            <div className="press">Remind all</div>
        </div>
    ),
    qr: ({ s, money }) => (
        <div className="sc-qr">
            <div className="poster">
                <strong>Join here</strong>
                <Qr />
                <span>Scan with your phone</span>
            </div>
            <div className="mini">
                <Pic file="look-ironworks" look />
                <span className="nm" data-looknm hidden>
                    <i data-name />
                </span>
                <div className="view">
                    <Qr />
                    <i className="beam" />
                </div>
                <div className="sheet">
                    <span>
                        Monthly<b>{money(s.fee)}</b>
                    </span>
                    <u>{s.payBy}</u>
                    <div className="joined">
                        <Icon name="check" />
                        Joined
                    </div>
                </div>
            </div>
        </div>
    ),
    trainer: ({ s }) => (
        <div className="sc-trainer">
            <div className="tr">
                <Face n={1} />
                <div>
                    <b>{s.trainer.name}</b>
                    <small>Personal training, Thursday</small>
                </div>
            </div>
            <div className="slots">
                {HOURS.map((t, k) => {
                    const who = s.trainer.booked[k];
                    return (
                        <span
                            key={t}
                            className={`sl ${who ? `b${SLOT_BEAT[k]}` : "had"}`}
                        >
                            {t}
                            <small className="two">
                                <i>{who ? "Free" : "Taken"}</i>
                                <i>{who}</i>
                            </small>
                        </span>
                    );
                })}
            </div>
        </div>
    ),
    lead: ({ s }) => (
        <div className="sc-lead">
            <div className="msg">Hi, can I try one class before I join?</div>
            <div className="turn">
                <div className="lc">
                    <b>{s.lead}</b>
                    <small>Free trial, Thursday 7 am</small>
                    <span className="due">
                        <Icon name="bell" />
                        Call her Friday
                    </span>
                </div>
            </div>
        </div>
    ),
    bill: ({ s, money }) => (
        <div className="sc-bill">
            <div className="paper">
                <div className="head">
                    <b data-name-or={s.bill.business}>{s.bill.business}</b>
                    <small>{s.bill.number}</small>
                </div>
                <p>
                    <span>Monthly membership</span>
                    <b>{money(s.fee)}</b>
                </p>
                <p>
                    <span>{s.bill.row[0]}</span>
                    <b>{s.bill.row[1]}</b>
                </p>
                <p className="sum">
                    <span>{s.bill.paidBy}</span>
                    <b>{money(s.fee)}</b>
                </p>
                <div className="stamp">PAID</div>
            </div>
        </div>
    ),
    ask: ({ s, money }) => (
        <div className="sc-ask">
            <div className="qn">
                <span className="type">
                    {[..."Who hasn't paid this month?"].map((l, k) => (
                        // The letters of one fixed sentence.
                        <i key={k} style={beat(k)}>
                            {l}
                        </i>
                    ))}
                </span>
            </div>
            <div className="an">
                <b>One member, {money(s.fee)}.</b>
                <span>
                    {s.askAnswer}
                    <i>24 days late</i>
                </span>
            </div>
        </div>
    ),
    shop: ({ s, money }) => (
        <div className="sc-shop">
            <svg viewBox="0 0 120 140" aria-hidden>
                <path
                    className="lid"
                    d="M28 14h64a5 5 0 0 1 5 5v15H23V19a5 5 0 0 1 5-5z"
                />
                <path
                    className="tub"
                    d="M20 34h80v84a12 12 0 0 1-12 12H32a12 12 0 0 1-12-12z"
                />
                <path className="lab" d="M20 58h80v44H20z" />
                <text x="60" y="86" textAnchor="middle">
                    WHEY
                </text>
            </svg>
            <div>
                <b>{money(s.shopPrice)}</b>
                <p className="stock">
                    <span data-odo="5,4,3,2" data-plain>
                        5
                    </span>{" "}
                    left
                </p>
            </div>
        </div>
    ),
    account: () => (
        <div className="sc-account">
            <div className="gring">
                <svg viewBox="0 0 100 100" aria-hidden>
                    <circle cx="50" cy="50" r="42" />
                    <circle
                        className="arc"
                        cx="50"
                        cy="50"
                        r="42"
                        pathLength="100"
                    />
                </svg>
                <b>
                    4<small>classes left</small>
                </b>
            </div>
            <ul>
                <li className="b2">Plan renews 9 Jan</li>
                <li className="b3">HIIT booked, Friday</li>
                <li className="b4">3 receipts</li>
            </ul>
        </div>
    ),
    checkin: () => (
        <div className="sc-check">
            <div className="desk">
                <Qr />
            </div>
            <div className="hand">
                <i>
                    <Icon name="check" />
                </i>
            </div>
            <p className="tally">
                <b data-odo="38,38,39,40,41,42" data-plain>
                    38
                </b>{" "}
                in today
            </p>
            <div className="faces">
                {[1, 2, 3, 4].map((k) => (
                    <span key={k} className={`b${k + 1}`}>
                        <Face n={k} />
                    </span>
                ))}
            </div>
        </div>
    ),
    nudge: ({ s }) => (
        <div className="sc-nudge">
            <div className="dial">
                <svg viewBox="0 0 100 100" aria-hidden>
                    <circle cx="50" cy="50" r="44" />
                    <path className="hr" d="M50 50V28" />
                    <path className="mn" d="M50 50V18" />
                </svg>
            </div>
            <div className="note">
                <b>HIIT tomorrow, 6 am</b>
                <span>See you there, {s.wait.next}.</span>
                <em>
                    <u>Move it</u>
                    <u>Cancel</u>
                </em>
            </div>
        </div>
    ),
    batch: () => (
        <div className="sc-batch">
            <div className="cls">
                <b>Morning yoga</b>
                <span>7 am</span>
            </div>
            <div className="week">
                {WEEK.map((d, k) => (
                    <span
                        key={d}
                        className={`dy ${k < 5 ? `b${k + 1}` : "off"}`}
                    >
                        {d}
                        <i />
                    </span>
                ))}
            </div>
            <div className="onejoin">Joined all five, one tap</div>
        </div>
    ),
    line: ({ s, money }) => (
        <div className="sc-line">
            <div className="tr">
                <Face n={6} />
                <div>
                    <b>{s.member}</b>
                    <small>Member since October</small>
                </div>
            </div>
            <ol>
                {[
                    "Checked in, 6:04 am",
                    `Paid ${money(s.fee)}`,
                    "Booked HIIT",
                    "Joined online",
                ].map((t, k) => (
                    <li key={t} className={`b${k + 2}`}>
                        {t}
                    </li>
                ))}
            </ol>
        </div>
    ),
    wa: ({ s }) => (
        <div className="sc-wa">
            <div className="tapb">Nudge on WhatsApp</div>
            <div className="chat">
                <p>
                    {s.nudge}
                    <u data-pay={s.host}>{s.host}/pay</u>
                </p>
                <p className="re">Paid! Sorry, forgot</p>
            </div>
        </div>
    ),
};

export function Scene({
    id,
    big = false,
    ...rest
}: Props & { id: SceneId; big?: boolean }) {
    const Drawn = SCENES[id];
    return (
        <div
            className={big ? "scene big" : "scene"}
            data-scene={id}
            aria-hidden
        >
            <Drawn {...rest} />
        </div>
    );
}

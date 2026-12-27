import "./gyms.css";
import "./scenes.css";

import type { CSSProperties } from "react";

import { Crowd } from "./crowd";
import { LOOK_FONTS } from "./fonts";
import { GymsMotion } from "./gyms-motion";
import { fanPlace, LOOKS } from "./looks";
import { moneyIn } from "./money";
import { Face, Icon, Pic } from "./parts";
import type { GymPrices } from "./plans";
import { Prices } from "./prices";
import { Scene } from "./scenes";
import type { GymsWords } from "./words";
import { COMING_SOON } from "./words";

/** A start link as the site builds it: its address, and its words for the launch mode. */
export type StartLink = (
    /** Where the button is: "hero", "bar", "steps", "closing". */
    place: string,
    label: string,
) => { href: string; label: string };

interface Props {
    words: GymsWords;
    /** What a click says it came from, before the place: "for-gyms". */
    src: string;
    start: StartLink;
    /** From the catalogue (`gymPrices`); null with no catalogue to show. */
    prices: GymPrices | null;
}

/** Stops everything that moves by itself; hidden until the motion runs. */
const Still = () => (
    <button
        type="button"
        className="still"
        data-still
        aria-pressed={false}
        aria-label="Pause the moving pictures"
        hidden
    >
        <Icon name="pause" className="is-pause" />
        <Icon name="play" className="is-play" />
    </button>
);

/**
 * The name box: a plain form to sign-up, so it works before any script does.
 * The name goes on the sign-up link only, for sign-up to fill in.
 */
function Claim({
    id,
    src,
    link,
}: {
    id: string;
    src: string;
    link: { href: string; label: string };
}) {
    const [action, query = ""] = link.href.split("?");
    return (
        <>
            <form className="claim" action={action} method="get">
                {[...new URLSearchParams(query)].map(([name, value]) => (
                    <input key={name} type="hidden" name={name} value={value} />
                ))}
                <label className="sr" htmlFor={id}>
                    Your gym&apos;s name
                </label>
                <input
                    id={id}
                    name="name"
                    data-gym
                    type="text"
                    placeholder="Your gym's name"
                    autoComplete="organization"
                    maxLength={26}
                />
                <button className="btn" data-cta={src}>
                    {link.label}
                </button>
            </form>
            <p className="url" data-slug>
                yourgym.saroh.app
            </p>
        </>
    );
}

function Hero({ words, src, start }: Omit<Props, "prices">) {
    return (
        <section className="h-looks" id="top">
            <div className="wrap">
                <div className="copy">
                    <h1>{words.hero.title}</h1>
                    <p>{words.hero.line}</p>
                    <Claim
                        id="gym-name"
                        src={`${src}-hero`}
                        link={start("hero", "Claim it free")}
                    />
                    <div
                        className="swatches"
                        role="group"
                        aria-label="Pick a look"
                    >
                        {LOOKS.map((l, k) => (
                            <button
                                key={l.id}
                                type="button"
                                data-k={k}
                                aria-label={l.name}
                                aria-pressed={k === 0}
                                className={k === 0 ? "on" : undefined}
                            >
                                <i style={{ background: l.bg }} />
                                <i style={{ background: l.accent }} />
                                <span>{l.name}</span>
                            </button>
                        ))}
                        <Still />
                    </div>
                </div>
                <div className="fan">
                    {LOOKS.map((l, k) => (
                        <button
                            key={l.id}
                            type="button"
                            className="lk"
                            data-k={k}
                            data-pos={fanPlace(k, 0)}
                            aria-label={`Show the ${l.name} look`}
                            aria-pressed={k === 0}
                        >
                            <Pic
                                file={`look-${l.id}`}
                                alt={`${l.name}, a gym website look: full-width photo, headline and a Book a free class button`}
                                eager
                            />
                            <span
                                className="nm"
                                data-look={l.id}
                                style={{ background: l.bar, color: l.barFg }}
                            >
                                <i data-name>Your Gym</i>
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        </section>
    );
}

function Day({ words, money }: { words: GymsWords; money: Money }) {
    return (
        <section className="day" id="day" aria-label="One day at a gym">
            <div className="clock">
                <div className="wrap">
                    <b data-clock aria-hidden>
                        {words.day[0].time}
                    </b>
                    <span className="at" data-name-or="" aria-hidden />
                    <div className="track" aria-hidden>
                        <i data-sun />
                    </div>
                    <Still />
                </div>
            </div>
            {words.day.map((h) => (
                <article key={h.time} className="hour" data-time={h.time}>
                    <div className="wrap">
                        <div className="tx">
                            <time>{h.time}</time>
                            {h.soon ? <Soon /> : null}
                            <h2>{h.title}</h2>
                            <p>{h.line}</p>
                        </div>
                        <Scene
                            id={h.scene}
                            s={words.sample}
                            money={money}
                            big
                        />
                    </div>
                </article>
            ))}
        </section>
    );
}

type Money = (n: number) => string;
const Soon = () => <span className="soon">{COMING_SOON}</span>;

/** Each tile's ground, and the ones that take two columns. */
const TILE: Partial<Record<string, string>> = {
    checkin: "ink w2",
    nudge: "saf w2",
    bill: "sand",
    line: "sand",
    account: "leaf",
    shop: "saf",
    batch: "wht w2",
    wa: "leaf w2",
};

function Features({ words, money }: { words: GymsWords; money: Money }) {
    return (
        <section className="wall" id="features">
            <div className="wrap">
                <h2>{words.features.title}</h2>
                <div
                    className="bento"
                    // A row to swipe on a phone, so the keyboard can scroll it.
                    tabIndex={0}
                    role="group"
                    aria-label="Features"
                >
                    {words.features.tiles.map((t) => (
                        <figure
                            key={t.scene}
                            className={`tile ${TILE[t.scene] ?? "wht"}`}
                        >
                            <figcaption>
                                {t.title}
                                {t.soon ? <Soon /> : null}
                            </figcaption>
                            <Scene
                                id={t.scene}
                                s={words.sample}
                                money={money}
                            />
                        </figure>
                    ))}
                </div>
            </div>
        </section>
    );
}

function MoneyPath({ words, money }: { words: GymsWords; money: Money }) {
    const { fee } = words.sample;
    return (
        <section className="money">
            <div className="wrap">
                <h2>Fees go to you. Not us.</h2>
                <div className="pipe" role="img" aria-label={words.pipe.alt}>
                    <div className="end">
                        <Face n={6} />
                        <b>{money(fee)}</b>
                        <span>Your member pays</span>
                    </div>
                    <div className="tube">
                        <i />
                        <i />
                        <i />
                        <div className="us">
                            <b>{money(0)}</b>
                            <span>Saroh&apos;s cut</span>
                        </div>
                    </div>
                    <div className="end you">
                        <Icon name="lock" />
                        <b>{money(fee)}</b>
                        <span>{words.pipe.account}</span>
                    </div>
                </div>
                <p className="fine">{words.pipe.fine}</p>
            </div>
        </section>
    );
}

/** How long after its step starts a piece lands, in seconds. */
const after = (seconds: number) =>
    ({ "--d": `${seconds.toFixed(2)}s` }) as CSSProperties;

function Steps({
    words,
    money,
    src,
    start,
}: Pick<Props, "words" | "src" | "start"> & { money: Money }) {
    const go = start("steps", "Start with my gym's name");
    const { steps } = words;
    return (
        <section className="steps" id="how">
            <div className="wrap">
                <h2>Three moves and you&apos;re open.</h2>
                <div
                    className="rail"
                    data-steps
                    tabIndex={0}
                    role="group"
                    aria-label="Three steps"
                >
                    <i className="wire" />
                    <i className="wire two" />
                    <div className="st s-a">
                        <div className="pic" aria-hidden>
                            <div className="fld pop">
                                <span className="caret">
                                    <span className="type2" data-typed>
                                        Iron Temple
                                    </span>
                                </span>
                            </div>
                            <div className="pg pop" style={after(0.8)}>
                                <Pic file="look-ironworks" look />
                                <span
                                    className="nm"
                                    data-stepnm
                                    data-look={LOOKS[0].id}
                                    style={{
                                        background: LOOKS[0].bar,
                                        color: LOOKS[0].barFg,
                                    }}
                                >
                                    <i data-typed>Iron Temple</i>
                                </span>
                            </div>
                        </div>
                        <h3>Name your gym</h3>
                        <p>Your page appears, ready to edit.</p>
                    </div>
                    <div className="st s-b">
                        <div className="pic" aria-hidden>
                            <div className="plug left pop" style={after(0.25)}>
                                <b>Your page</b>
                                {steps.rows.map(([name, price], k) => (
                                    <span
                                        key={name}
                                        className="pop"
                                        style={after(0.45 + k * 0.1)}
                                    >
                                        {name}
                                        <em>{money(price)}</em>
                                    </span>
                                ))}
                            </div>
                            <svg viewBox="0 0 120 40">
                                <path
                                    className="base"
                                    d="M0 20h120"
                                    pathLength="100"
                                />
                                <path
                                    className="flow"
                                    d="M0 20h120"
                                    pathLength="100"
                                />
                            </svg>
                            <div className="plug right pop" style={after(0.9)}>
                                <b>Your bank</b>
                                <small>through {steps.through}</small>
                                <Icon name="lock" />
                            </div>
                        </div>
                        <h3>{steps.add.title}</h3>
                        <p>{steps.add.line}</p>
                    </div>
                    <div className="st s-c">
                        <div className="pic" aria-hidden>
                            <div className="insta pop" style={after(0.25)}>
                                <div className="av">
                                    <Face n={2} />
                                </div>
                                <b data-typed>Iron Temple</b>
                                <small>Strength gym, open 5 am to 10 pm</small>
                                <span className="lnk">
                                    <Icon name="link" />
                                    <em data-slug2>irontemple.saroh.app</em>
                                </span>
                                <div className="shots">
                                    {[1, 3, 4, 6, 5, 2].map((n, k) => (
                                        <span
                                            key={n}
                                            className="pop"
                                            style={after(0.45 + k * 0.06)}
                                        >
                                            <Face n={n} />
                                        </span>
                                    ))}
                                </div>
                            </div>
                            <div className="ping pop" style={after(1.2)}>
                                <Icon name="check" />
                                {steps.ping}
                            </div>
                        </div>
                        <h3>Put the link in your bio</h3>
                        <p>{steps.last}</p>
                    </div>
                </div>
                <div className="acts">
                    <a className="btn" href={go.href} data-cta={`${src}-steps`}>
                        {go.label}
                    </a>
                </div>
            </div>
        </section>
    );
}

/**
 * The gyms page, for both editions, between each site's own header and footer
 * (design D, owner 23 Dec 2026): the gym's site as its name is typed, one day
 * at the gym, the other features, what late fees add up to, where fees go,
 * the live prices, three steps, questions and the name box again.
 */
export function GymsPage({ words, src, start, prices }: Props) {
    const money = moneyIn(words.money.symbol, words.money.locale);
    const bar = start("bar", "Start free");
    return (
        <div
            className={`gymp ${LOOK_FONTS}`}
            data-symbol={words.money.symbol}
            data-locale={words.money.locale}
        >
            <Hero words={words} src={src} start={start} />
            <Day words={words} money={money} />
            <Features words={words} money={money} />
            <Crowd money={words.money} crowd={words.crowd} />
            <MoneyPath words={words} money={money} />
            {prices ? (
                <Prices
                    plans={prices.plans}
                    yearly={prices.yearly}
                    words={words.prices}
                    src={src}
                />
            ) : null}
            <Steps words={words} money={money} src={src} start={start} />
            <section className="faq" id="faq">
                <div className="wrap">
                    <h2>Asked by gym owners.</h2>
                    <div>
                        {words.faq.map(({ q, a }) => (
                            <details key={q}>
                                <summary>{q}</summary>
                                <p>{a}</p>
                            </details>
                        ))}
                    </div>
                </div>
            </section>
            <section className="close" data-closing>
                <Pic
                    file="floor"
                    alt="A gym floor with treadmills by tall windows"
                />
                <div className="wrap">
                    <h2>
                        <span data-name-or="Your gym">Your gym</span>, open
                        online.
                    </h2>
                    <Claim
                        id="gym-name-again"
                        src={`${src}-closing`}
                        link={start("closing", "Claim it free")}
                    />
                    <p className="fine">
                        Saroh is new and has no gym stories to show yet, so it
                        shows you the product instead. Every gym and person here
                        is a sample. Photographs from Unsplash, as used in
                        Saroh&apos;s gym templates.
                    </p>
                </div>
            </section>
            <div className="stick">
                <span>Free to start. No card.</span>
                <a className="btn" href={bar.href} data-cta={`${src}-bar`}>
                    {bar.label}
                </a>
            </div>
            <GymsMotion />
        </div>
    );
}

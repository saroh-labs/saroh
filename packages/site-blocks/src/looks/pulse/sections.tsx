"use client";

import type { Weekday } from "../../lib/opening-hours";
import { LONG_DAY } from "../../lib/opening-hours";
import { cn } from "../../lib/utils";
import { SiteLink } from "../../site-link";
import { hoursRuns } from "../hours";
import {
    Arrow,
    Chat,
    IwImg,
    Phone,
    photoOf,
    Pin,
    said,
    StarText,
} from "../ironworks/parts";
import type { LookClosingProps, LookVisitProps } from "../ironworks/sections";
import {
    useVisitPlace,
    visitActions,
    visitWaitWords,
} from "../ironworks/sections";
import { Round, useKit } from "../kit-scope";

/* 13 — Find the floor (Visit us, Map; or Hours) ------------------------ */

/** "Sat" alone is said in full, as the board's card does: "Saturday". */
const dayWords = (days: string) =>
    days.toUpperCase() in LONG_DAY
        ? LONG_DAY[days.toUpperCase() as Weekday]
        : days;

const NEW_TAB = { target: "_blank", rel: "noopener" };

/** Each way to reach the studio, as the board's button draws it. */
const GO = {
    map: { tone: "pz-bv", icon: <Pin /> },
    whatsapp: { tone: "pz-bi", icon: <Chat /> },
    call: { tone: "pz-bo", icon: <Phone /> },
};

/** The board's map: a drawn grid of streets, the studio's pin on it. */
function Streets({ phone }: { phone?: boolean }) {
    return (
        <svg
            className={phone ? "pz-phone" : "pz-desk"}
            width="100%"
            height="100%"
            viewBox={phone ? "0 0 350 250" : "0 0 600 560"}
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
        >
            <g className="pz-roads" strokeWidth="2" fill="none">
                {(phone
                    ? [
                          "M0 60 L350 30",
                          "M0 150 L350 120",
                          "M0 230 L350 210",
                          "M70 0 L100 250",
                          "M200 0 L180 250",
                          "M290 0 L320 250",
                      ]
                    : [
                          "M0 120 L600 60",
                          "M0 300 L600 240",
                          "M0 470 L600 430",
                          "M120 0 L170 560",
                          "M330 0 L300 560",
                          "M480 0 L540 560",
                      ]
                ).map((d) => (
                    <path key={d} d={d} />
                ))}
            </g>
            <path
                className="pz-route"
                d={
                    phone
                        ? "M0 180 C90 160 150 200 350 150"
                        : "M0 380 C150 340 250 420 600 330"
                }
                strokeWidth={phone ? 7 : 10}
                fill="none"
                opacity=".5"
            />
        </svg>
    );
}

/**
 * Pulse's Visit (board 13, "Find the floor"): the address beside its pin,
 * the week as a card with days that keep the same hours said once and
 * today's line in pink, then Directions, WhatsApp and Call; beside it (on
 * a phone, right under the heading) the drawn map that opens the real one.
 */
export function PulseVisit(props: LookVisitProps) {
    const { content, reach, name } = props;
    const kit = useKit();
    const { v, state, place, today, address, map, phone, hours } =
        useVisitPlace(props);
    if (state.kind === "ready" && !place) return null;
    const mapped = v.showMap !== false && map;
    const go = visitActions(
        v,
        { map, whatsapp: reach?.whatsapp, phone },
        kit.words,
    );
    return (
        <section className="pz pz-visit" aria-label="Location and hours">
            <div className={cn("pz-in pz-vgrid", !mapped && "pz-no-map")}>
                <div className="pz-vside">
                    <div className="pz-vhead">
                        <Round content={content} />
                        <h2 className="d pz-h2">
                            <StarText
                                field="title"
                                text={said(v.title) ?? "Find us"}
                            />
                        </h2>
                    </div>
                    {state.kind !== "ready" ? (
                        <p className="pz-addr" role="status">
                            {visitWaitWords(state.kind)}
                        </p>
                    ) : (
                        <p className="pz-addr">
                            <Pin size={24} width={2.2} />
                            <span>
                                {address}
                                {said(v.extraLine) ? (
                                    <>
                                        <br />
                                        {v.extraLine}
                                    </>
                                ) : null}
                            </span>
                        </p>
                    )}
                    {hours && hours.length > 0 ? (
                        <ul className="pz-hours" aria-label="Opening hours">
                            {hoursRuns(hours, today).map((run) => (
                                <li
                                    key={run.days}
                                    aria-current={
                                        run.today ? "date" : undefined
                                    }
                                >
                                    <span>
                                        {dayWords(run.days)}
                                        {run.today ? " · Today" : ""}
                                    </span>
                                    <span>{run.hours}</span>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {go.length > 0 ? (
                        <div className="pz-vgo">
                            {go.map(({ kind, href, label }) => (
                                <a
                                    key={kind}
                                    href={href}
                                    {...(kind === "call" ? {} : NEW_TAB)}
                                    className={`pz-btn ${GO[kind].tone}`}
                                >
                                    {GO[kind].icon}
                                    {label}
                                </a>
                            ))}
                        </div>
                    ) : null}
                </div>
                {mapped ? (
                    <a
                        href={map}
                        {...NEW_TAB}
                        aria-label={`Open the map for ${address}`}
                        className="pz-map pz-card"
                    >
                        <Streets />
                        <Streets phone />
                        <span className="pz-pin">
                            {name ? <span>{name}</span> : null}
                            <i />
                        </span>
                        <span className="pz-btn pz-sm pz-bi">
                            Open in Maps
                            <Arrow size={16} />
                        </span>
                        <span className="lb pz-map-note">Map loads on tap</span>
                    </a>
                ) : null}
            </div>
        </section>
    );
}

/* 15 — See you on the floor (CTA, Photo) ------------------------------- */

/**
 * Pulse's closing (board 15): the photo in the look's two colours, and on
 * it a pink card with the heading, its one line and the one button.
 */
export function PulseClosing({ content }: LookClosingProps) {
    const image = photoOf(content.image);
    const heading = said(content.heading);
    const text = said(content.text);
    return (
        <section className="pz pz-close" aria-label="Book">
            {image ? (
                <IwImg image={image} sizes="100vw" className="pz-close-img" />
            ) : null}
            <div className="pz-wash" aria-hidden="true" />
            <div className="pz-close-body">
                {heading ? (
                    <h2 className="d">
                        <StarText field="heading" text={heading} />
                    </h2>
                ) : null}
                {text ? <p>{text}</p> : null}
                {content.href.trim() ? (
                    <SiteLink href={content.href} className="pz-btn pz-bi">
                        {content.label}
                        <Arrow />
                    </SiteLink>
                ) : null}
            </div>
        </section>
    );
}

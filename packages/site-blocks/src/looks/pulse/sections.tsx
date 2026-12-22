"use client";

import type {
    RenderedCtaSection,
    RenderedFaq,
    RenderedFeatures,
    RenderedGallery,
    RenderedHours,
    RenderedPerson,
    RenderedServicesList,
    RenderedTestimonials,
    RenderedVisitUs,
} from "@saroh/block-contract";
import { sectionFrameOf } from "@saroh/block-contract";
import { useState } from "react";

import { groupedHoursRows } from "../../blocks/hours";
import { Lightbox } from "../../blocks/lightbox";
import type { PublicService } from "../../blocks/service-words";
import { EditableText } from "../../editable-text";
import type { OpeningHoursDay, Weekday } from "../../lib/opening-hours";
import { clockText, weekdayIn } from "../../lib/opening-hours";
import type { PublicVisit } from "../../lib/public-visit";
import { usePublicVisit } from "../../lib/use-public-visit";
import { cn } from "../../lib/utils";
import type { BusinessReach } from "../../reach-links";
import { SiteLink } from "../../site-link";
import { useServices } from "../ironworks/data";
import { Arrow, Phone, Pin, Tick, photoOf, said } from "../ironworks/parts";
import { coachesOf } from "../ironworks/sections";
import { Chat, Duo, Plus } from "./parts";

const eyebrowOf = (content: unknown) => sectionFrameOf(content).eyebrow;

/** A section head: its label and heading left, its line right (desk). */
export function Head({
    eyebrow,
    heading,
    headingField,
    intro,
}: {
    eyebrow?: string | null;
    heading: string | null;
    headingField: string;
    intro?: string | null;
}) {
    if (!eyebrow && !heading && !intro) return null;
    return (
        <div className="pz-head">
            <div>
                {eyebrow ? <p className="lb pz-pk">{eyebrow}</p> : null}
                {heading ? (
                    <h2 className="d pz-h2">
                        <EditableText field={headingField}>
                            {heading}
                        </EditableText>
                    </h2>
                ) : null}
            </div>
            {intro ? (
                <p>
                    <EditableText field="intro">{intro}</EditableText>
                </p>
            ) : null}
        </div>
    );
}

/* 3 — Your first class is on us (Features, Steps) ---------------------- */

export function PulseFirstClass({ content }: { content: RenderedFeatures }) {
    const eyebrow = eyebrowOf(content);
    return (
        <section className="pz pz-first" aria-label="First class">
            <div className="pz-in pz-first-grid">
                <div>
                    {eyebrow ? <p className="lb">{eyebrow}</p> : null}
                    {content.heading ? (
                        <h2 className="d">
                            <EditableText field="heading">
                                {content.heading}
                            </EditableText>
                        </h2>
                    ) : null}
                </div>
                <div className="pz-first-card pz-lift">
                    {content.intro ? (
                        <p className="pz-first-lead">
                            <EditableText field="intro">
                                {content.intro}
                            </EditableText>
                        </p>
                    ) : null}
                    <ul>
                        {content.items.map((item, i) => (
                            <li key={i}>
                                <Tick size={22} />
                                {item.title}
                            </li>
                        ))}
                    </ul>
                    {content.button?.href.trim() ? (
                        <SiteLink
                            href={content.button.href}
                            className="pz-btn pz-bp"
                        >
                            {content.button.label}
                            <Arrow />
                        </SiteLink>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

/* 10 — In numbers (Features, Band) ------------------------------------- */

export function PulseNumbers({ content }: { content: RenderedFeatures }) {
    return (
        <section
            className="pz pz-numbers"
            aria-label={said(content.heading) ?? "In numbers"}
        >
            <ul className="pz-in">
                {content.items.map((item, i) => (
                    <li key={i}>
                        <p className="d pz-num">{item.value ?? item.title}</p>
                        <p>{item.value ? item.title : (item.body ?? "")}</p>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/* 4 — Find your move (Services list, Photo cards) ---------------------- */

export function PulseClasses({
    content,
    services,
    siteId,
    apiUrl,
}: {
    content: RenderedServicesList;
    services?: PublicService[];
    siteId?: string | null;
    apiUrl: string;
}) {
    const read = useServices({
        ids: content.serviceIds,
        given: services,
        siteId,
        apiUrl,
    });
    if (read.status === "ready" && read.data.length === 0) return null;
    const photos = new Map(
        (content.photos ?? []).map((p) => [p.serviceId, photoOf(p.image)]),
    );
    return (
        <section className="pz pz-classes" aria-label="Classes">
            <div className="pz-in">
                <Head
                    eyebrow={eyebrowOf(content)}
                    heading={said(content.heading)}
                    headingField="heading"
                    intro={said(content.intro)}
                />
                {read.status === "ready" ? (
                    <div
                        className={cn(
                            "pz-tiles",
                            read.data.length >= 5 && "pz-bento",
                        )}
                        data-n={read.data.length}
                    >
                        {read.data.map((s, i) => (
                            <a key={s.id} href="#timetable" className="pz-tile">
                                <Duo
                                    image={photos.get(s.id) ?? null}
                                    alt=""
                                    other={i % 2 === 1}
                                    sizes="(max-width: 1023px) 100vw, 42vw"
                                    className="pz-fill"
                                />
                                <span className="pz-scrim" />
                                <div className="pz-tile-words">
                                    <h3 className="d">{s.name}</h3>
                                    {s.description ? (
                                        <p>{s.description}</p>
                                    ) : null}
                                    <span className="pz-cue">
                                        {said(content.buttonLabel) ??
                                            "See times"}
                                        <Arrow size={14} />
                                    </span>
                                </div>
                            </a>
                        ))}
                    </div>
                ) : read.status === "failed" ? (
                    <p className="pz-note" role="alert">
                        We couldn&apos;t load the classes right now.
                    </p>
                ) : read.status === "none" ? (
                    <p className="pz-note">
                        Your classes show here on your live site, each with its
                        photo.
                    </p>
                ) : (
                    <div
                        className="pz-tiles"
                        role="status"
                        aria-label="Loading"
                    >
                        {content.serviceIds.slice(0, 3).map((id) => (
                            <span key={id} className="pz-tile pz-sk" />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}

/* 9 — The people who set the beat (Person, Team) ----------------------- */

/** A coach's name as the board sets it: the last word in the accent. */
function nameParts(name: string): { first: string; last: string | null } {
    const words = name.trim().split(/\s+/);
    if (words.length < 2) return { first: name.trim(), last: null };
    return {
        first: words.slice(0, -1).join(" "),
        last: words[words.length - 1] ?? null,
    };
}

/** "Zumba. Turns a Monday morning into the best part of the week." */
function coachLine(role?: string, bio?: string): string | null {
    const r = said(role);
    const b = said(bio);
    if (r && b) return `${/[.!?]$/.test(r) ? r : `${r}.`} ${b}`;
    return r ?? b;
}

export function PulseCoaches({ content }: { content: RenderedPerson }) {
    const coaches = coachesOf(content);
    const [open, setOpen] = useState<number | null>(null);
    if (coaches.length === 0) return null;
    // The portraits a tap opens: a coach without one opens nothing.
    const photos = coaches.flatMap((c) =>
        c.image
            ? [
                  {
                      ...c.image,
                      alt: c.image.alt ?? `Portrait of ${c.name}`,
                      caption:
                          [c.name, coachLine(c.role, c.bio)]
                              .filter(Boolean)
                              .join(" · ") || null,
                  },
              ]
            : [],
    );
    let withPhoto = -1;
    return (
        <section className="pz pz-coaches" aria-label="Coaches">
            <div className="pz-in">
                <Head
                    eyebrow={eyebrowOf(content)}
                    heading={said(content.title)}
                    headingField="title"
                    intro={said(content.intro)}
                />
            </div>
            <ul className="pz-in pz-cgrid">
                {coaches.map((c, i) => {
                    const { first, last } = nameParts(c.name);
                    const line = coachLine(c.role, c.bio);
                    const at = c.image ? ++withPhoto : null;
                    const card = (
                        <>
                            <Duo
                                image={c.image}
                                alt={
                                    c.image?.alt ?? `Portrait of ${c.name}`
                                }
                                other={i % 2 === 1}
                                sizes="(max-width: 1023px) 262px, 25vw"
                            />
                            <span className="d pz-cname">
                                {first}
                                {last ? (
                                    <>
                                        {" "}
                                        <span>{last}</span>
                                    </>
                                ) : null}
                            </span>
                            {line ? (
                                <span className="pz-cline">{line}</span>
                            ) : null}
                        </>
                    );
                    return (
                        <li key={i}>
                            {at !== null ? (
                                <button
                                    type="button"
                                    className="pz-coach pz-ph pz-lift"
                                    onClick={() => setOpen(at)}
                                >
                                    {card}
                                </button>
                            ) : (
                                <div className="pz-coach">{card}</div>
                            )}
                        </li>
                    );
                })}
            </ul>
            {coaches.length > 1 ? (
                <p className="lb pz-swipe">{`Swipe for all ${coaches.length}`}</p>
            ) : null}
            <Lightbox
                photos={photos}
                index={open}
                look="live"
                onIndex={setOpen}
                onClose={() => setOpen(null)}
            />
        </section>
    );
}

/* 11 — On the floor (Gallery, Lookbook) -------------------------------- */

export function PulseFloor({ content }: { content: RenderedGallery }) {
    const photos = content.images.flatMap((img) => {
        const p = photoOf(img);
        return p ? [{ ...p, caption: img.caption ?? null }] : [];
    });
    const [open, setOpen] = useState<number | null>(null);
    if (photos.length === 0) return null;
    const title = said((content as { title?: string }).title);
    return (
        <section className="pz pz-floor" aria-label="Gallery">
            {title ? (
                <div className="pz-in pz-floor-head">
                    <h2 className="d pz-h2">
                        <EditableText field="title">{title}</EditableText>
                    </h2>
                </div>
            ) : null}
            <ul className="pz-fgrid">
                {photos.slice(0, 5).map((p, i) => (
                    <li key={i}>
                        <button
                            type="button"
                            className="pz-ph"
                            onClick={() => setOpen(i)}
                            aria-label={`Open photo${p.alt ? `: ${p.alt}` : ""}`}
                        >
                            <Duo
                                image={p}
                                other={i % 2 === 1}
                                sizes={
                                    i === 0
                                        ? "(max-width: 1023px) 100vw, 50vw"
                                        : "(max-width: 1023px) 50vw, 25vw"
                                }
                                className="pz-fill"
                            />
                        </button>
                    </li>
                ))}
            </ul>
            <Lightbox
                photos={photos}
                index={open}
                look="live"
                onIndex={setOpen}
                onClose={() => setOpen(null)}
            />
        </section>
    );
}

/* 12 — Members (Testimonials, Lead quote) ------------------------------ */

function By({ name, role }: { name: string; role?: string }) {
    return (
        <footer className="lb">
            {name}
            {said(role) ? <span>{` · ${role}`}</span> : null}
        </footer>
    );
}

export function PulseMembers({ content }: { content: RenderedTestimonials }) {
    if (content.items.length === 0) return null;
    const [lead, ...rest] = content.items;
    return (
        <section className="pz pz-members" aria-label="Members">
            <div className="pz-in">
                {content.heading ? (
                    <h2 className="lb pz-pk">
                        <EditableText field="heading">
                            {content.heading}
                        </EditableText>
                    </h2>
                ) : null}
                <blockquote className="pz-lead">
                    <p>{`“${lead.quote}”`}</p>
                    <By name={lead.name} role={lead.role} />
                </blockquote>
                {rest.length > 0 ? (
                    <div className="pz-mgrid">
                        {rest.slice(0, 2).map((q, i) => (
                            <blockquote key={i} className="pz-lift">
                                <p>{`“${q.quote}”`}</p>
                                <By name={q.name} role={q.role} />
                            </blockquote>
                        ))}
                    </div>
                ) : null}
            </div>
        </section>
    );
}

/* 14 — Before you come (FAQ, Split) ------------------------------------ */

export function PulseFaq({
    content,
    askHref,
}: {
    content: RenderedFaq;
    askHref?: string | null;
}) {
    const eyebrow = eyebrowOf(content);
    return (
        <section className="pz pz-faq" aria-label="Questions">
            <div className="pz-in pz-fgrid2">
                <div>
                    {eyebrow ? <p className="lb pz-pk">{eyebrow}</p> : null}
                    {content.heading ? (
                        <h2 className="d pz-h2">
                            <EditableText field="heading">
                                {content.heading}
                            </EditableText>
                        </h2>
                    ) : null}
                </div>
                <div>
                    <div className="pz-flist">
                        {content.items.map((item, i) => (
                            <details key={i} open={i === 0} name="pz-faq">
                                <summary>
                                    <span>{item.question}</span>
                                    <span className="pz-fq-ic">
                                        <Plus />
                                    </span>
                                </summary>
                                <p>{item.answer}</p>
                            </details>
                        ))}
                    </div>
                    {content.showAsk && askHref ? (
                        <p className="pz-ask">
                            {said(content.askLine) ?? "Still wondering?"}{" "}
                            <SiteLink href={askHref} className="pz-ul">
                                {said(
                                    (content as { askLabel?: string })
                                        .askLabel,
                                ) ?? "Ask us"}
                            </SiteLink>
                        </p>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

/* 15 — See you on the floor (CTA, Photo) ------------------------------- */

export function PulseClosing({ content }: { content: RenderedCtaSection }) {
    const heading = said(content.heading);
    const text = said(content.text);
    return (
        <section className="pz pz-close" aria-label="Book">
            <Duo
                image={photoOf(content.image)}
                sizes="100vw"
                className="pz-fill"
            />
            <div className="pz-wash" aria-hidden="true" />
            <div className="pz-close-card">
                {heading ? (
                    <h2 className="d">
                        <EditableText field="heading">{heading}</EditableText>
                    </h2>
                ) : null}
                {text ? (
                    <p>
                        <EditableText field="text">{text}</EditableText>
                    </p>
                ) : null}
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

/* 13 — Find the floor (Visit us, Map; or Hours) ------------------------ */

const SHORT: Record<Weekday, string> = {
    MON: "Mon",
    TUE: "Tue",
    WED: "Wed",
    THU: "Thu",
    FRI: "Fri",
    SAT: "Sat",
    SUN: "Sun",
};
const LONG: Record<Weekday, string> = {
    MON: "Monday",
    TUE: "Tuesday",
    WED: "Wednesday",
    THU: "Thursday",
    FRI: "Friday",
    SAT: "Saturday",
    SUN: "Sunday",
};

/** "6:00 am to 10:00 pm", as the board's table says it. */
function hoursWords(d: OpeningHoursDay): string {
    if (d.closed) return "Closed";
    const t = (c: string) => {
        const text = clockText(c).replace(/(am|pm)$/, " $1");
        return /:\d\d/.test(text) ? text : text.replace(/^(\d+)/, "$1:00");
    };
    return `${t(d.open)} to ${t(d.close)}`;
}

/** The week as the board's card: days in a row with the same hours as one. */
export function hoursLines(
    hours: readonly OpeningHoursDay[],
): { days: Weekday[]; label: string; hours: string }[] {
    return groupedHoursRows(
        hours.map((d) => ({ day: d.day, hours: hoursWords(d) })),
    ).map((line) => {
        const first = line.days[0];
        const last = line.days[line.days.length - 1];
        return {
            days: line.days,
            label:
                !first || !last
                    ? line.label
                    : line.days.length === 1
                      ? LONG[first]
                      : `${SHORT[first]} ${line.days.length === 2 ? "and" : "to"} ${SHORT[last]}`,
            hours: line.hours ?? "",
        };
    });
}

export function PulseVisit({
    content,
    siteId,
    apiUrl,
    visit,
    now,
    reach,
    name,
}: {
    content: RenderedVisitUs | RenderedHours;
    siteId?: string | null;
    apiUrl: string;
    visit?: PublicVisit;
    now?: Date;
    reach?: BusinessReach | null;
    name?: string | null;
}) {
    const v = content as RenderedVisitUs;
    const { state } = usePublicVisit({
        siteId,
        storeId: v.storeId ?? null,
        apiUrl,
        given: visit,
    });
    const place = state.kind === "ready" ? state.visit : null;
    if (state.kind === "ready" && !place) return null;
    const eyebrow = eyebrowOf(content);
    const title = said(v.title) ?? "Find us";
    const today = place
        ? weekdayIn(now ?? new Date(), place.timezone)
        : undefined;
    const address = place?.address ?? null;
    const map = address
        ? `https://maps.google.com/?q=${encodeURIComponent(address)}`
        : null;
    const phone = reach?.phone ?? place?.phone ?? null;
    const hours = v.showHours === false ? null : (place?.hours ?? null);
    const showMap = v.showMap !== false && map;
    return (
        <section className="pz pz-visit" aria-label="Location and hours">
            <div className={cn("pz-in pz-vgrid", !showMap && "pz-no-map")}>
                <div className="pz-vhead">
                    {eyebrow ? <p className="lb">{eyebrow}</p> : null}
                    <h2 className="d pz-h2">
                        <EditableText field="title">{title}</EditableText>
                    </h2>
                </div>
                <div className="pz-vside">
                    {state.kind !== "ready" ? (
                        <p className="pz-addr" role="status">
                            {state.kind === "error"
                                ? "We couldn't load the address right now."
                                : state.kind === "idle"
                                  ? "Your address and opening hours show here on your live site."
                                  : "Loading the address…"}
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
                            {hoursLines(hours).map((line) => {
                                const on =
                                    today !== undefined &&
                                    line.days.includes(today);
                                return (
                                    <li
                                        key={line.label}
                                        aria-current={on ? "date" : undefined}
                                    >
                                        <span>
                                            {line.label}
                                            {on ? " · Today" : ""}
                                        </span>
                                        <span className="pz-num">
                                            {line.hours}
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : null}
                    {map || reach?.whatsapp || phone ? (
                        <div className="pz-vgo">
                            {map ? (
                                <a
                                    href={map}
                                    target="_blank"
                                    rel="noopener"
                                    className="pz-btn pz-bp"
                                >
                                    <Pin />
                                    {said(v.directionsLabel) ??
                                        "Get directions"}
                                </a>
                            ) : null}
                            {reach?.whatsapp ? (
                                <a
                                    href={reach.whatsapp}
                                    target="_blank"
                                    rel="noopener"
                                    className="pz-btn pz-bi"
                                >
                                    <Chat />
                                    {said(v.whatsappLabel) ?? "WhatsApp us"}
                                </a>
                            ) : null}
                            {phone ? (
                                <a
                                    href={`tel:${phone}`}
                                    className="pz-btn pz-bo"
                                >
                                    <Phone />
                                    {said(v.callLabel) ?? `Call ${phone}`}
                                </a>
                            ) : null}
                        </div>
                    ) : null}
                </div>
                {showMap ? (
                    <a
                        href={map}
                        target="_blank"
                        rel="noopener"
                        aria-label={`Open the map for ${address}`}
                        className="pz-map pz-ph pz-lift"
                    >
                        <svg
                            width="100%"
                            height="100%"
                            viewBox="0 0 600 560"
                            preserveAspectRatio="xMidYMid slice"
                            aria-hidden="true"
                        >
                            <g className="pz-roads" strokeWidth="2" fill="none">
                                <path d="M0 120 L600 60" />
                                <path d="M0 300 L600 240" />
                                <path d="M0 470 L600 430" />
                                <path d="M120 0 L170 560" />
                                <path d="M330 0 L300 560" />
                                <path d="M480 0 L540 560" />
                            </g>
                            <path
                                className="pz-route"
                                d="M0 380 C150 340 250 420 600 330"
                                strokeWidth="10"
                                fill="none"
                                opacity=".5"
                            />
                        </svg>
                        <span className="pz-pin">
                            {name ? <span>{name}</span> : null}
                            <i />
                        </span>
                        <span className="pz-btn pz-sm pz-bi">
                            Open in Maps
                            <Arrow size={16} />
                        </span>
                    </a>
                ) : null}
            </div>
        </section>
    );
}

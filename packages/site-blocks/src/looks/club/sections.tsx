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
import { useId, useState } from "react";

import { Lightbox } from "../../blocks/lightbox";
import type { PublicService } from "../../blocks/service-words";
import { EditableText } from "../../editable-text";
import { Emphasised } from "../../lib/emphasis";
import type { OpeningHoursDay, Weekday } from "../../lib/opening-hours";
import { weekdayIn } from "../../lib/opening-hours";
import type { PublicVisit } from "../../lib/public-visit";
import { usePublicVisit } from "../../lib/use-public-visit";
import type { BusinessReach } from "../../reach-links";
import { SiteLink } from "../../site-link";
import { clockWords, useServices } from "../ironworks/data";
import { photoOf, said } from "../ironworks/parts";
import { coachesOf } from "../ironworks/sections";
import {
    Arrow,
    Chat,
    Chevron,
    ClImg,
    Compass,
    Eyebrow,
    Phone,
    Pin,
    Tick,
    Words,
    eyebrowOf,
} from "./parts";

/* 2 — First visit (Features, Steps) ----------------------------------- */

export function ClubFirstVisit({ content }: { content: RenderedFeatures }) {
    return (
        <section className="cl cl-s cl-first" aria-label="First class">
            <Eyebrow>{eyebrowOf(content)}</Eyebrow>
            <div className="cl-first-grid">
                {content.heading ? (
                    <h2>
                        <Words field="heading">{content.heading}</Words>
                    </h2>
                ) : (
                    <span />
                )}
                <div>
                    <ul>
                        {content.items.map((item, i) => (
                            <li key={i}>
                                <Tick />
                                <span>{item.title}</span>
                            </li>
                        ))}
                    </ul>
                    <div className="cl-first-go">
                        {content.button?.href.trim() ? (
                            <SiteLink
                                href={content.button.href}
                                className="cl-btn"
                            >
                                {content.button.label}
                                <Arrow />
                            </SiteLink>
                        ) : null}
                        {content.intro ? (
                            <span className="mut">
                                <EditableText field="intro">
                                    {content.intro}
                                </EditableText>
                            </span>
                        ) : null}
                    </div>
                </div>
            </div>
        </section>
    );
}

/* 8 — In numbers (Features, Band) -------------------------------------- */

export function ClubNumbers({ content }: { content: RenderedFeatures }) {
    return (
        <section
            className="cl cl-s cl-green cl-numbers"
            aria-label={said(content.heading) ?? "In numbers"}
        >
            <ul className="cl-ngrid">
                {content.items.map((item, i) => (
                    <li key={i} className="cl-n">
                        <p className="se cl-nv">{item.value ?? item.title}</p>
                        <p className="cl-nl">
                            {item.value ? item.title : (item.body ?? "")}
                        </p>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/* 3 — One club, three floors (Services list, Photo cards) -------------- */

export function ClubFloors({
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
    const heading = said(content.heading);
    const intro = said(content.intro);
    return (
        <section
            className="cl cl-s cl-paper cl-floors"
            aria-label="Disciplines"
        >
            <Eyebrow>{eyebrowOf(content)}</Eyebrow>
            {heading || intro ? (
                <div className="cl-head">
                    {heading ? (
                        <h2 className="cl-h2">
                            <Words field="heading">{heading}</Words>
                        </h2>
                    ) : (
                        <span />
                    )}
                    {intro ? (
                        <p>
                            <EditableText field="intro">{intro}</EditableText>
                        </p>
                    ) : null}
                </div>
            ) : null}
            {read.status === "ready" ? (
                <div className="cl-tiles">
                    {read.data.map((s, i) => {
                        const photo = photos.get(s.id);
                        return (
                            <a
                                key={s.id}
                                href="#timetable"
                                className="cl-tile cl-floor"
                            >
                                <span className="cl-zm">
                                    {photo ? (
                                        <ClImg
                                            image={photo}
                                            alt=""
                                            sizes="(max-width: 1023px) 100vw, 33vw"
                                        />
                                    ) : null}
                                    <span className="cl-rvl">
                                        {`See ${s.name} sessions`}
                                    </span>
                                </span>
                                <span className="cl-floor-bar">
                                    <span className="lb">
                                        {String(i + 1).padStart(2, "0")}
                                    </span>
                                    <span className="cl-ul cl-explore">
                                        {said(content.buttonLabel) ?? "Explore"}
                                        <Arrow size={14} />
                                    </span>
                                </span>
                                <h3 className="se">{s.name}</h3>
                                {s.description ? <p>{s.description}</p> : null}
                            </a>
                        );
                    })}
                </div>
            ) : read.status === "failed" ? (
                <p className="cl-note" role="alert">
                    We couldn&apos;t load the classes right now.
                </p>
            ) : read.status === "none" ? (
                <p className="cl-note">
                    Your classes show here on your live site, each with its
                    photo.
                </p>
            ) : (
                <div className="cl-tiles" role="status" aria-label="Loading">
                    {content.serviceIds.slice(0, 3).map((id) => (
                        <span key={id} className="cl-floor">
                            <span className="cl-zm cl-sk" />
                        </span>
                    ))}
                </div>
            )}
        </section>
    );
}

/* 7 — People who know your name (Person, Roster) ----------------------- */

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export function ClubCoaches({
    content,
    bookHref,
}: {
    content: RenderedPerson;
    bookHref?: string;
}) {
    const coaches = coachesOf(content);
    const [shown, setShown] = useState(0);
    if (coaches.length === 0) return null;
    const on = coaches[Math.min(shown, coaches.length - 1)];
    const title = said(content.title);
    return (
        <section className="cl cl-s cl-coaches" aria-label="Coaches">
            <Eyebrow>{eyebrowOf(content)}</Eyebrow>
            {title ? (
                <h2 className="cl-h2">
                    <Words field="title">{title}</Words>
                </h2>
            ) : null}
            <div className="cl-cgrid">
                {/* Buttons, not list items: the look's dress sets `#coaches li`. */}
                <div className="cl-clist">
                    {coaches.map((c, i) => (
                        <button
                            key={i}
                            type="button"
                            className="cl-cn"
                            aria-current={i === shown}
                            onMouseEnter={() => setShown(i)}
                            onFocus={() => setShown(i)}
                            onClick={() => setShown(i)}
                        >
                            <span className="se">{c.name}</span>
                            {c.role ? (
                                <span className="lb">{c.role}</span>
                            ) : null}
                        </button>
                    ))}
                </div>
                <figure className="cl-cfig">
                    <div className="cl-tile">
                        <div className="cl-zm">
                            {on.image ? (
                                <ClImg
                                    image={on.image}
                                    sizes="(max-width: 1023px) 100vw, 40vw"
                                    alt={on.image.alt ?? `Coach ${on.name}`}
                                />
                            ) : null}
                        </div>
                    </div>
                    <figcaption>
                        <p className="lb">
                            {[on.name, on.role].filter(Boolean).join(" · ")}
                        </p>
                        {on.bio ? <p className="se cl-bio">{on.bio}</p> : null}
                        {bookHref ? (
                            <SiteLink
                                href={bookHref}
                                className="cl-ul cl-arrowlink cl-clink"
                            >
                                {`Book with ${firstName(on.name)}`}
                                <Arrow size={14} />
                            </SiteLink>
                        ) : null}
                    </figcaption>
                </figure>
            </div>
        </section>
    );
}

/* 9 — Inside the club (Gallery, Lookbook) ------------------------------ */

export function ClubRoom({ content }: { content: RenderedGallery }) {
    const photos = content.images.flatMap((img) => {
        const p = photoOf(img);
        return p ? [{ ...p, caption: img.caption ?? null }] : [];
    });
    const [open, setOpen] = useState<number | null>(null);
    if (photos.length === 0) return null;
    const title = said((content as { title?: string }).title);
    const tiles = photos.slice(0, 4);
    return (
        <section className="cl cl-paper cl-room" aria-label="Gallery">
            <ul
                className="cl-rgrid"
                data-few={tiles.length < 4 ? "" : undefined}
            >
                {tiles.map((p, i) => (
                    <li key={i}>
                        <button
                            type="button"
                            className="cl-tile"
                            onClick={() => setOpen(i)}
                            aria-label={`Open photo${p.alt ? `: ${p.alt}` : ""}`}
                        >
                            <span
                                className="cl-zm"
                                style={{ display: "block" }}
                            >
                                <ClImg
                                    image={p}
                                    sizes={
                                        i === 0
                                            ? "(max-width: 1023px) 100vw, 66vw"
                                            : "(max-width: 1023px) 50vw, 33vw"
                                    }
                                />
                                <span className="cl-rvl">View</span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
            <div className="cl-rfoot">
                {title ? (
                    <h2 className="lb">
                        <EditableText field="title">{title}</EditableText>
                    </h2>
                ) : (
                    <span />
                )}
                <button
                    type="button"
                    className="cl-ul cl-arrowlink cl-all"
                    onClick={() => setOpen(0)}
                >
                    All photos
                    <Arrow size={14} />
                </button>
            </div>
            <Lightbox
                photos={photos}
                index={open}
                look="folio"
                onIndex={setOpen}
                onClose={() => setOpen(null)}
            />
        </section>
    );
}

/* 10 — Members (Testimonials, Lead quote) ------------------------------ */

function Quote({ q }: { q: { quote: string; name: string; role?: string } }) {
    return (
        <>
            <blockquote className="se">
                <Emphasised text={`“${q.quote}”`} />
            </blockquote>
            <figcaption>
                <span className="lb">{q.name}</span>
                {q.role ? <span className="mut">{` · ${q.role}`}</span> : null}
            </figcaption>
        </>
    );
}

export function ClubMembers({ content }: { content: RenderedTestimonials }) {
    if (content.items.length === 0) return null;
    const [lead, ...rest] = content.items;
    return (
        <section className="cl cl-s cl-members" aria-label="Members">
            {content.heading ? (
                <h2 className="ix">
                    <EditableText field="heading">
                        {content.heading}
                    </EditableText>
                </h2>
            ) : null}
            <figure className="cl-lead">
                <Quote q={lead} />
            </figure>
            {rest.length > 0 ? (
                <div className="cl-mgrid">
                    {rest.slice(0, 2).map((q, i) => (
                        <figure key={i}>
                            <Quote q={q} />
                        </figure>
                    ))}
                </div>
            ) : null}
        </section>
    );
}

/* 12 — Good to know (FAQ, Split) --------------------------------------- */

export function ClubFaq({
    content,
    askHref,
}: {
    content: RenderedFaq;
    askHref?: string | null;
}) {
    // One open at a time, as the board's: the browser's own accordion.
    const group = useId();
    return (
        <section className="cl cl-s cl-faq" aria-label="Questions">
            <div className="cl-fgrid">
                <div>
                    <Eyebrow>{eyebrowOf(content)}</Eyebrow>
                    {content.heading ? (
                        <h2 className="cl-h2">
                            <Words field="heading">{content.heading}</Words>
                        </h2>
                    ) : null}
                </div>
                <div>
                    <div className="cl-flist">
                        {content.items.map((item, i) => (
                            <details key={i} name={group} open={i === 0}>
                                <summary>
                                    <span className="se">{item.question}</span>
                                    <span className="cl-box">
                                        <Chevron />
                                    </span>
                                </summary>
                                <p>{item.answer}</p>
                            </details>
                        ))}
                    </div>
                    {content.showAsk && askHref ? (
                        <p className="cl-ask">
                            {said(content.askLine) ?? "Still wondering?"}{" "}
                            <SiteLink href={askHref} className="cl-ul">
                                {said(
                                    (content as { askLabel?: string }).askLabel,
                                ) ?? "Ask us"}
                            </SiteLink>
                        </p>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

/* 13 — Come and see the club (CTA, Photo) ------------------------------ */

export function ClubClosing({ content }: { content: RenderedCtaSection }) {
    const image = photoOf(content.image);
    const heading = said(content.heading);
    const text = said(content.text);
    return (
        <section className="cl cl-close" aria-label="Book">
            {image ? (
                <ClImg
                    image={image}
                    alt=""
                    sizes="100vw"
                    className="cl-close-img"
                />
            ) : null}
            <div className="cl-wash" aria-hidden="true" />
            <div className="cl-close-body">
                {heading ? (
                    <h2>
                        <Words field="heading">{heading}</Words>
                    </h2>
                ) : (
                    <span />
                )}
                <div className="cl-close-side">
                    {text ? (
                        <p>
                            <EditableText field="text">{text}</EditableText>
                        </p>
                    ) : null}
                    {content.href.trim() ? (
                        <SiteLink href={content.href} className="cl-btn">
                            {content.label}
                            <Arrow />
                        </SiteLink>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

/* 11 — Visit (Visit us, Map; or Hours) --------------------------------- */

const WEEK: readonly Weekday[] = [
    "MON",
    "TUE",
    "WED",
    "THU",
    "FRI",
    "SAT",
    "SUN",
];
const SHORT: Record<Weekday, string> = {
    MON: "Mon",
    TUE: "Tue",
    WED: "Wed",
    THU: "Thu",
    FRI: "Fri",
    SAT: "Sat",
    SUN: "Sun",
};

/**
 * The week as the board's rows: neighbouring days that keep the same hours
 * said once ("Mon to Fri"), a closed day said closed, today's row marked.
 */
export function hourRows(
    week: readonly OpeningHoursDay[],
    today?: Weekday,
): { days: string; hours: string; today: boolean }[] {
    const rows: {
        from: Weekday;
        to: Weekday;
        hours: string;
        today: boolean;
    }[] = [];
    for (const day of WEEK) {
        const d = week.find((x) => x.day === day);
        if (!d) continue;
        const hours = d.closed
            ? "Closed"
            : `${clockWords(d.open)} to ${clockWords(d.close)}`;
        const last = rows.at(-1);
        if (last && last.hours === hours) {
            last.to = day;
            last.today ||= day === today;
        } else {
            rows.push({ from: day, to: day, hours, today: day === today });
        }
    }
    return rows.map((r) => ({
        days:
            r.from === r.to
                ? SHORT[r.from]
                : `${SHORT[r.from]} to ${SHORT[r.to]}`,
        hours: r.hours,
        today: r.today,
    }));
}

export function ClubVisit({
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
    const title = said(v.title) ?? "Visit";
    const today = place
        ? weekdayIn(now ?? new Date(), place.timezone)
        : undefined;
    const address = place?.address ?? null;
    const map = address
        ? `https://maps.google.com/?q=${encodeURIComponent(address)}`
        : null;
    const phone = reach?.phone ?? place?.phone ?? null;
    const hours = v.showHours === false ? null : (place?.hours ?? null);
    const rows = hours ? hourRows(hours, today) : [];
    const showMap = v.showMap !== false && map !== null;
    const reachLine = [phone, reach?.email].filter(Boolean).join(" · ");
    return (
        <section
            className="cl cl-s cl-paper cl-visit"
            aria-label="Location and hours"
        >
            <div className="cl-vgrid" data-no-map={showMap ? undefined : ""}>
                {showMap && map ? (
                    <a
                        href={map}
                        target="_blank"
                        rel="noopener"
                        aria-label={`Open the map for ${address}`}
                        className="cl-tile cl-map"
                    >
                        <span className="cl-mapbox">
                            <svg
                                viewBox="0 0 800 620"
                                preserveAspectRatio="xMidYMid slice"
                                aria-hidden="true"
                            >
                                <g fill="none" strokeLinecap="square">
                                    <path
                                        d="M-20 360 L 820 300"
                                        strokeWidth="26"
                                    />
                                    <path
                                        d="M300 -20 L 380 640"
                                        strokeWidth="16"
                                    />
                                    <path
                                        d="M-20 120 L 520 180 L 820 90"
                                        strokeWidth="10"
                                    />
                                    <path
                                        d="M600 -20 L 560 640"
                                        strokeWidth="10"
                                    />
                                    <path
                                        d="M-20 520 L 380 470"
                                        strokeWidth="8"
                                    />
                                </g>
                                <rect
                                    x="420"
                                    y="380"
                                    width="120"
                                    height="160"
                                />
                                <rect x="40" y="170" width="200" height="130" />
                            </svg>
                            <span className="cl-pin">
                                <span>{name ? firstName(name) : "Here"}</span>
                                <span />
                                <span />
                            </span>
                            <span className="cl-maphint">
                                Tap to open the map
                            </span>
                        </span>
                    </a>
                ) : null}
                <div className="cl-vside">
                    <Eyebrow>{eyebrowOf(content)}</Eyebrow>
                    <h2 className="cl-h2">
                        <Words field="title">{title}</Words>
                    </h2>
                    {state.kind !== "ready" ? (
                        <p className="cl-addr mut" role="status">
                            {state.kind === "error"
                                ? "We couldn't load the address right now."
                                : state.kind === "idle"
                                  ? "Your address and opening hours show here on your live site."
                                  : "Loading the address…"}
                        </p>
                    ) : address || said(v.extraLine) ? (
                        <p className="cl-addr">
                            <Pin />
                            <span>
                                {[address, said(v.extraLine)]
                                    .filter(Boolean)
                                    .join(" ")}
                            </span>
                        </p>
                    ) : null}
                    {rows.length > 0 ? (
                        <ul className="cl-hours" aria-label="Opening hours">
                            {rows.map((r) => (
                                <li
                                    key={r.days}
                                    aria-current={r.today ? "date" : undefined}
                                >
                                    <span>
                                        {r.days}
                                        {r.today ? " · today" : ""}
                                    </span>
                                    <span>{r.hours}</span>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {map || reach?.whatsapp || phone ? (
                        <div className="cl-vgo">
                            {reach?.whatsapp ? (
                                <a
                                    href={reach.whatsapp}
                                    target="_blank"
                                    rel="noopener"
                                    className="cl-btn"
                                >
                                    <Chat />
                                    {said(v.whatsappLabel) ?? "WhatsApp"}
                                </a>
                            ) : null}
                            {phone ? (
                                <a href={`tel:${phone}`} className="cl-btn2">
                                    <Phone />
                                    {said(v.callLabel) ?? "Call"}
                                </a>
                            ) : null}
                            {map ? (
                                <a
                                    href={map}
                                    target="_blank"
                                    rel="noopener"
                                    className="cl-btn2"
                                >
                                    <Compass />
                                    {said(v.directionsLabel) ??
                                        "Get directions"}
                                </a>
                            ) : null}
                        </div>
                    ) : null}
                    {reachLine ? <p className="cl-reach">{reachLine}</p> : null}
                </div>
            </div>
        </section>
    );
}

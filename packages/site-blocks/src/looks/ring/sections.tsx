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

import { Lightbox } from "../../blocks/lightbox";
import type { PublicService } from "../../blocks/service-words";
import { EditableText } from "../../editable-text";
import type { OpeningHoursDay, Weekday } from "../../lib/opening-hours";
import { clockText, weekdayIn } from "../../lib/opening-hours";
import type { PublicVisit } from "../../lib/public-visit";
import { usePublicVisit } from "../../lib/use-public-visit";
import type { BusinessReach } from "../../reach-links";
import { SiteLink } from "../../site-link";
import { useServices } from "../ironworks/data";
import {
    Arrow,
    Chat,
    Phone,
    Pin,
    Tick,
    photoOf,
    said,
} from "../ironworks/parts";
import { coachesOf } from "../ironworks/sections";
import { Chevron, Face, RgImg, RgText, Round } from "./parts";

/* 2 — First round is free (Features, Steps) ---------------------------- */

export function RingFirstClass({ content }: { content: RenderedFeatures }) {
    const eyebrow = sectionFrameOf(content).eyebrow;
    return (
        <section className="rg rg-first" aria-label="First class">
            <div className="rg-first-in">
                <div className="rg-in rg-grid">
                    <div>
                        {eyebrow ? <span className="lb">{eyebrow}</span> : null}
                        {content.heading ? (
                            <h2 className="d">
                                <EditableText field="heading">
                                    {content.heading}
                                </EditableText>
                            </h2>
                        ) : null}
                    </div>
                    <div className="rg-side">
                        {content.intro ? (
                            <p>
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
                            <div>
                                <SiteLink
                                    href={content.button.href}
                                    className="rg-btn rg-bk rg-big"
                                >
                                    {content.button.label}
                                    <Arrow />
                                </SiteLink>
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>
        </section>
    );
}

/* 6 — In numbers (Features, Band) -------------------------------------- */

/** How wide a figure runs: two digits fill a column; words are set small. */
function figureLength(value: string): "s" | "m" | "l" {
    return value.length <= 2 ? "s" : value.length <= 4 ? "m" : "l";
}

export function RingNumbers({ content }: { content: RenderedFeatures }) {
    return (
        <section
            className="rg rg-numbers"
            aria-label={said(content.heading) ?? "In numbers"}
        >
            <ul className="rg-in rg-ngrid">
                {content.items.map((item, i) => {
                    const figure = item.value ?? item.title;
                    return (
                        <li key={i} className="rg-n">
                            <span
                                className="d ol"
                                data-len={figureLength(figure)}
                            >
                                {figure}
                            </span>
                            <span>
                                {item.value ? item.title : (item.body ?? "")}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

/* 3 — Four ways to fight (Services list, Photo cards) ------------------- */

export function RingClasses({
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
        <section className="rg rg-pad rg-classes" aria-label="Disciplines">
            <div className="rg-in">
                <Round content={content} />
                {heading ? (
                    <h2 className="d">
                        <EditableText field="heading">{heading}</EditableText>
                    </h2>
                ) : null}
                {intro ? (
                    <p className="mk rg-intro">
                        <EditableText field="intro">{intro}</EditableText>
                    </p>
                ) : null}
                {read.status === "ready" ? (
                    <div className="rg-tiles">
                        {read.data.map((s) => {
                            const photo = photos.get(s.id);
                            return (
                                <a
                                    key={s.id}
                                    href="#timetable"
                                    className="rg-pbox rg-tile"
                                >
                                    {photo ? (
                                        <RgImg
                                            image={photo}
                                            alt=""
                                            sizes="(max-width: 1023px) 100vw, 25vw"
                                        />
                                    ) : null}
                                    <span className="rg-scrim" />
                                    <span className="rg-tile-words">
                                        <span className="d">{s.name}</span>
                                        {s.description ? (
                                            <span className="rg-tile-line">
                                                {s.description}
                                            </span>
                                        ) : null}
                                        <span className="rg-go">
                                            {said(content.buttonLabel) ??
                                                "See classes"}
                                            <Arrow size={16} />
                                        </span>
                                    </span>
                                </a>
                            );
                        })}
                    </div>
                ) : read.status === "failed" ? (
                    <p className="rg-note" role="alert">
                        We couldn&apos;t load the classes right now.
                    </p>
                ) : read.status === "none" ? (
                    <p className="rg-note">
                        Your classes show here on your live site, each with its
                        photo.
                    </p>
                ) : (
                    <div
                        className="rg-tiles"
                        role="status"
                        aria-label="Loading"
                    >
                        {content.serviceIds.slice(0, 4).map((id) => (
                            <span key={id} className="rg-tile rg-sk" />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}

/* 8 — In your corner (Person) ------------------------------------------ */

export function RingCoaches({
    content,
    bookHref,
}: {
    content: RenderedPerson;
    bookHref?: string;
}) {
    const coaches = coachesOf(content);
    const [open, setOpen] = useState<number | null>(null);
    if (coaches.length === 0) return null;
    // The photos a coach's card opens, in the coaches' order.
    const shown = coaches.flatMap((c, i) =>
        c.image
            ? [
                  {
                      ...c.image,
                      alt: c.image.alt ?? `Coach ${c.name}`,
                      caption: [c.name, c.role, c.bio]
                          .filter(Boolean)
                          .join(" · "),
                      coach: i,
                  },
              ]
            : [],
    );
    const title = said(content.title);
    return (
        <section className="rg rg-pad rg-coaches" aria-label="Coaches">
            <div className="rg-in">
                <Round content={content} />
                {title ? (
                    <h2 className="d rg-h2">
                        <RgText field="title" text={title} />
                    </h2>
                ) : null}
                <ul className="rg-cgrid">
                    {coaches.map((c, i) => {
                        const at = shown.findIndex((p) => p.coach === i);
                        const card = (
                            <>
                                <span className="rg-pbox">
                                    {c.image ? (
                                        <RgImg
                                            image={c.image}
                                            sizes="(max-width: 1023px) 100vw, 33vw"
                                            alt={
                                                c.image.alt ?? `Coach ${c.name}`
                                            }
                                        />
                                    ) : null}
                                </span>
                                <span className="rg-slab">
                                    <span className="d">{c.name}</span>
                                    {c.role ? <span>{c.role}</span> : null}
                                </span>
                            </>
                        );
                        return (
                            <li key={i}>
                                {at >= 0 ? (
                                    <button
                                        type="button"
                                        className="rg-coach"
                                        onClick={() => setOpen(at)}
                                    >
                                        {card}
                                    </button>
                                ) : (
                                    <div className="rg-coach">{card}</div>
                                )}
                            </li>
                        );
                    })}
                </ul>
                {bookHref || shown.length > 0 ? (
                    <div className="rg-cgo">
                        {bookHref ? (
                            <SiteLink href={bookHref} className="rg-btn rg-br">
                                Book with a coach
                            </SiteLink>
                        ) : null}
                        {shown.length > 0 ? (
                            <button
                                type="button"
                                className="rg-btn rg-bo"
                                onClick={() => setOpen(0)}
                            >
                                Meet the coaches
                            </button>
                        ) : null}
                    </div>
                ) : null}
            </div>
            <Lightbox
                photos={shown}
                index={open}
                look="live"
                onIndex={setOpen}
                onClose={() => setOpen(null)}
            />
        </section>
    );
}

/* 9 — Inside the gym (Gallery) ----------------------------------------- */

export function RingRoom({ content }: { content: RenderedGallery }) {
    const photos = content.images.flatMap((img) => {
        const p = photoOf(img);
        return p ? [{ ...p, caption: img.caption ?? null }] : [];
    });
    const [open, setOpen] = useState<number | null>(null);
    if (photos.length === 0) return null;
    const title = said((content as { title?: string }).title);
    return (
        <section className="rg rg-bone rg-pad rg-room" aria-label="Gallery">
            <div className="rg-in">
                {title ? (
                    <h2 className="d rg-h2">
                        <RgText field="title" text={title} />
                    </h2>
                ) : null}
                <ul className="rg-collage">
                    {photos.slice(0, 5).map((p, i) => (
                        <li key={i}>
                            <button
                                type="button"
                                className="rg-pic rg-pbox"
                                onClick={() => setOpen(i)}
                                aria-label={`Open photo${p.alt ? `: ${p.alt}` : ""}`}
                            >
                                <RgImg
                                    image={p}
                                    sizes="(max-width: 1023px) 100vw, 50vw"
                                />
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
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

/* 10 — Members (Testimonials, Lead quote) ------------------------------ */

export function RingMembers({ content }: { content: RenderedTestimonials }) {
    if (content.items.length === 0) return null;
    const [lead, ...rest] = content.items;
    return (
        <section
            className="rg rg-pad rg-members"
            aria-label={said(content.heading) ?? "Members"}
        >
            <div className="rg-in rg-mgrid">
                <blockquote>
                    <span className="d rg-qmark" aria-hidden="true">
                        “
                    </span>
                    <p className="d rg-lead">{lead.quote}</p>
                    <footer className="rg-lead-by">
                        <Face name={lead.name} />
                        <span>
                            {lead.name}
                            {lead.role ? (
                                <>
                                    <br />
                                    <span
                                        className="mk"
                                        style={{ fontWeight: 500 }}
                                    >
                                        {lead.role}
                                    </span>
                                </>
                            ) : null}
                        </span>
                    </footer>
                </blockquote>
                {rest.length > 0 ? (
                    <div className="rg-side">
                        {rest.slice(0, 2).map((q, i) => (
                            <blockquote key={i}>
                                <p>{`“${q.quote}”`}</p>
                                <footer>
                                    {q.name}{" "}
                                    {q.role ? (
                                        <span
                                            className="mk"
                                            style={{ fontWeight: 500 }}
                                        >
                                            · {q.role}
                                        </span>
                                    ) : null}
                                </footer>
                            </blockquote>
                        ))}
                    </div>
                ) : null}
            </div>
        </section>
    );
}

/* 12 — Before round one (FAQ) ------------------------------------------ */

export function RingFaq({
    content,
    askHref,
}: {
    content: RenderedFaq;
    askHref?: string | null;
}) {
    return (
        <section className="rg rg-pad rg-faq" aria-label="Questions">
            <div className="rg-in rg-fgrid">
                {content.heading ? (
                    <h2 className="d rg-h2">
                        <EditableText field="heading">
                            {content.heading}
                        </EditableText>
                    </h2>
                ) : (
                    <span />
                )}
                <div>
                    <div className="rg-flist">
                        {content.items.map((item, i) => (
                            // One answer open at a time, as the board's.
                            <details key={i} name="rg-faq" open={i === 0}>
                                <summary>
                                    {item.question}
                                    <span className="rg-knob">
                                        <Chevron />
                                    </span>
                                </summary>
                                <p>{item.answer}</p>
                            </details>
                        ))}
                    </div>
                    {content.showAsk && askHref ? (
                        <p className="rg-ask">
                            {said(content.askLine) ?? "Still wondering?"}{" "}
                            <SiteLink href={askHref} className="rg-ul">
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

/* 13 — Step in (CTA, Photo) -------------------------------------------- */

export function RingClosing({
    content,
    reach,
}: {
    content: RenderedCtaSection;
    reach?: BusinessReach | null;
}) {
    const image = photoOf(content.image);
    const heading = said(content.heading);
    return (
        <section className="rg rg-pbox rg-close" aria-label="Book">
            {image ? (
                <RgImg image={image} sizes="100vw" className="rg-close-img" />
            ) : null}
            <div className="rg-wash" aria-hidden="true" />
            <span className="rg-close-shape" aria-hidden="true" />
            <div className="rg-close-body">
                {heading ? (
                    <h2 className="d">
                        <EditableText field="heading">{heading}</EditableText>
                    </h2>
                ) : null}
                <div className="rg-close-go">
                    {content.href.trim() ? (
                        <SiteLink href={content.href} className="rg-btn rg-bk">
                            {content.label}
                            <Arrow />
                        </SiteLink>
                    ) : null}
                    {reach?.whatsapp ? (
                        <a
                            href={reach.whatsapp}
                            target="_blank"
                            rel="noopener"
                            className="rg-btn rg-bo"
                        >
                            <Chat />
                            Ask us on WhatsApp
                        </a>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

/* 11 — Find the ring (Visit us, Map; or Hours) -------------------------- */

const DAY_NAMES: Record<Weekday, string> = {
    MON: "Monday",
    TUE: "Tuesday",
    WED: "Wednesday",
    THU: "Thursday",
    FRI: "Friday",
    SAT: "Saturday",
    SUN: "Sunday",
};

/** "6 am – 10 pm", as the board's table says it. */
function hoursWords(d: OpeningHoursDay): string {
    if (d.closed) return "Closed";
    const t = (c: string) => clockText(c).replace(/(am|pm)$/, " $1");
    return `${t(d.open)} – ${t(d.close)}`;
}

export function RingVisit({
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
    return (
        <section
            className="rg rg-bone rg-pad rg-visit"
            aria-label="Location and hours"
        >
            <div className="rg-in rg-vgrid">
                <div className="rg-vside">
                    <Round content={content} />
                    <h2 className="d rg-h2">
                        <RgText field="title" text={title} />
                    </h2>
                    {state.kind !== "ready" ? (
                        <p className="rg-addr mk" role="status">
                            {state.kind === "error"
                                ? "We couldn't load the address right now."
                                : state.kind === "idle"
                                  ? "Your address and opening hours show here on your live site."
                                  : "Loading the address…"}
                        </p>
                    ) : (
                        <p className="rg-addr">
                            {address}
                            {said(v.extraLine) ? (
                                <>
                                    <br />
                                    <span className="mk">{v.extraLine}</span>
                                </>
                            ) : null}
                        </p>
                    )}
                    {hours && hours.length > 0 ? (
                        <table>
                            <caption className="lb">Opening hours</caption>
                            <tbody>
                                {hours.map((d) => (
                                    <tr
                                        key={d.day}
                                        aria-current={
                                            d.day === today ? "date" : undefined
                                        }
                                    >
                                        <td>
                                            {DAY_NAMES[d.day]}
                                            {d.day === today ? " · Today" : ""}
                                        </td>
                                        <td>{hoursWords(d)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : null}
                    {map || reach?.whatsapp || phone ? (
                        <div className="rg-vgo">
                            {map ? (
                                <a
                                    href={map}
                                    target="_blank"
                                    rel="noopener"
                                    className="rg-btn rg-bo"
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
                                    className="rg-btn rg-bo"
                                >
                                    <Chat />
                                    {said(v.whatsappLabel) ?? "WhatsApp us"}
                                </a>
                            ) : null}
                            {phone ? (
                                <a
                                    href={`tel:${phone}`}
                                    className="rg-btn rg-bo"
                                >
                                    <Phone />
                                    {said(v.callLabel) ?? `Call ${phone}`}
                                </a>
                            ) : null}
                        </div>
                    ) : null}
                </div>
                {v.showMap !== false && map ? (
                    <a
                        href={map}
                        target="_blank"
                        rel="noopener"
                        aria-label={`Open the map for ${address}`}
                        className="rg-map rg-card"
                    >
                        <span className="rg-road1" />
                        <span className="rg-road2" />
                        <span className="rg-pin">
                            <span>
                                <Pin size={30} width={2.4} />
                            </span>
                            {name ? <span className="lb">{name}</span> : null}
                        </span>
                        <span className="rg-map-go">Tap to open the map</span>
                    </a>
                ) : null}
            </div>
        </section>
    );
}

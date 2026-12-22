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
import { useServices } from "./data";
import {
    Arrow,
    Chat,
    Chevron,
    IwImg,
    Phone,
    Pin,
    Tick,
    photoOf,
    said,
} from "./parts";

const eyebrowOf = (content: unknown) => sectionFrameOf(content).eyebrow;

/** A section head: the heading left, its line right (desk). */
function Head({
    heading,
    headingField,
    intro,
    introField = "intro",
}: {
    heading: string | null;
    headingField: string;
    intro: string | null;
    introField?: string;
}) {
    if (!heading && !intro) return null;
    return (
        <div className="iw-head">
            {heading ? (
                <h2 className="d iw-h2">
                    <EditableText field={headingField}>{heading}</EditableText>
                </h2>
            ) : (
                <span />
            )}
            {intro ? (
                <p className="mk">
                    <EditableText field={introField}>{intro}</EditableText>
                </p>
            ) : null}
        </div>
    );
}

/* 2 — First class free (Features, Steps) ------------------------------ */

export function IronworksFirstClass({
    content,
}: {
    content: RenderedFeatures;
}) {
    const eyebrow = eyebrowOf(content);
    return (
        <section className="iw iw-pad iw-first" aria-label="First class">
            <div className="iw-in">
                <div className="iw-grid">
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
                    <div className="iw-side">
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
                                    className="iw-btn iw-bv"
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

/* 8 — In numbers (Features, Band) -------------------------------------- */

export function IronworksNumbers({ content }: { content: RenderedFeatures }) {
    return (
        <section
            className="iw iw-pad iw-numbers"
            aria-label={said(content.heading) ?? "In numbers"}
        >
            <ul className="iw-in iw-ngrid">
                {content.items.map((item, i) => (
                    <li key={i} className="iw-n">
                        <span className="d">{item.value ?? item.title}</span>
                        <span>
                            {item.value ? item.title : (item.body ?? "")}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/* 3 — Four ways to get strong (Services list, Photo cards) ------------- */

export function IronworksClasses({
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
        <section className="iw iw-pad iw-classes" aria-label="Disciplines">
            <div className="iw-in">
                <Head
                    heading={said(content.heading)}
                    headingField="heading"
                    intro={said(content.intro)}
                />
                {read.status === "ready" ? (
                    <div className="iw-tiles">
                        {read.data.map((s) => {
                            const photo = photos.get(s.id);
                            return (
                                <a
                                    key={s.id}
                                    href="#timetable"
                                    className="iw-tile"
                                >
                                    {photo ? (
                                        <IwImg
                                            image={photo}
                                            alt=""
                                            sizes="(max-width: 1023px) 100vw, 25vw"
                                        />
                                    ) : (
                                        <span className="iw-tile-blank" />
                                    )}
                                    <span className="iw-scrim" />
                                    <span className="iw-tile-words">
                                        <span className="d">{s.name}</span>
                                        {s.description ? (
                                            <span className="iw-tile-line">
                                                {s.description}
                                            </span>
                                        ) : null}
                                        <span className="iw-go">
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
                    <p className="iw-note" role="alert">
                        We couldn&apos;t load the classes right now.
                    </p>
                ) : read.status === "none" ? (
                    <p className="iw-note">
                        Your classes show here on your live site, each with its
                        photo.
                    </p>
                ) : (
                    <div
                        className="iw-tiles"
                        role="status"
                        aria-label="Loading"
                    >
                        {content.serviceIds.slice(0, 4).map((id) => (
                            <span key={id} className="iw-tile iw-sk" />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}

/* 7 — The coaches (Person, Roster) ------------------------------------- */

interface Coach {
    name: string;
    role?: string;
    bio?: string;
    image: ReturnType<typeof photoOf>;
}

export function coachesOf(content: RenderedPerson): Coach[] {
    const first: Coach[] = said(content.name)
        ? [
              {
                  name: content.name,
                  role: content.role,
                  bio: content.bio,
                  image: photoOf(content.image),
              },
          ]
        : [];
    return [
        ...first,
        ...(content.people ?? []).map((p) => ({
            name: p.name,
            role: p.role,
            bio: p.bio,
            image: photoOf(p.image),
        })),
    ];
}

export function IronworksCoaches({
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
    const first = coaches[0];
    return (
        <section className="iw iw-pad iw-coaches" aria-label="Coaches">
            <div className="iw-in">
                <div className="iw-lbhead">
                    <h2 className="iw-lbh">
                        <span className="lb">
                            <EditableText field="title">
                                {said(content.title) ?? "The coaches"}
                            </EditableText>
                        </span>
                    </h2>
                </div>
                <div className="iw-phone-pic">
                    {first.image ? (
                        <IwImg
                            image={first.image}
                            sizes="100vw"
                            alt={first.image.alt ?? `Coach ${first.name}`}
                        />
                    ) : null}
                    <span className="iw-scrim" />
                    {first.role ? (
                        <span className="lb">{first.role}</span>
                    ) : null}
                </div>
                <div className="iw-cgrid">
                    <div>
                        {coaches.map((c, i) => (
                            <button
                                key={i}
                                type="button"
                                className="iw-cn"
                                aria-current={i === shown}
                                onMouseEnter={() => setShown(i)}
                                onFocus={() => setShown(i)}
                                onClick={() => setShown(i)}
                            >
                                {c.image ? (
                                    <IwImg
                                        image={c.image}
                                        alt=""
                                        sizes="88px"
                                        className="iw-cn-img"
                                    />
                                ) : (
                                    <span className="iw-cn-blank" />
                                )}
                                <span className="iw-cn-words">
                                    <span className="d nm">{c.name}</span>
                                    {c.role ? <span>{c.role}</span> : null}
                                </span>
                            </button>
                        ))}
                    </div>
                    <div className="iw-panel">
                        <div className="iw-panel-pic">
                            {on.image ? (
                                <IwImg
                                    image={on.image}
                                    sizes="40vw"
                                    alt={on.image.alt ?? `Coach ${on.name}`}
                                />
                            ) : null}
                        </div>
                        {on.bio ? <p>{on.bio}</p> : null}
                        {bookHref ? (
                            <div className="iw-panel-go">
                                <SiteLink
                                    href={bookHref}
                                    className="iw-btn iw-bv"
                                >
                                    Book a class
                                </SiteLink>
                                <a href="#timetable" className="iw-btn iw-bo">
                                    See their classes
                                </a>
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>
        </section>
    );
}

/* 9 — The room (Gallery, Lookbook) ------------------------------------- */

export function IronworksRoom({ content }: { content: RenderedGallery }) {
    const photos = content.images.flatMap((img) => {
        const p = photoOf(img);
        return p ? [{ ...p, caption: img.caption ?? null }] : [];
    });
    const [open, setOpen] = useState<number | null>(null);
    if (photos.length === 0) return null;
    const title = said((content as { title?: string }).title);
    const intro = said((content as { intro?: string }).intro);
    return (
        <section className="iw iw-pad iw-room" aria-label="Gallery">
            <div className="iw-in">
                <Head heading={title} headingField="title" intro={intro} />
                <ul className="iw-rgrid">
                    {photos.slice(0, 5).map((p, i) => (
                        <li key={i}>
                            <button
                                type="button"
                                className="iw-pic"
                                onClick={() => setOpen(i)}
                                aria-label={`Open photo${p.alt ? `: ${p.alt}` : ""}`}
                            >
                                <IwImg
                                    image={p}
                                    sizes={
                                        i === 0
                                            ? "(max-width: 1023px) 100vw, 50vw"
                                            : "(max-width: 1023px) 50vw, 25vw"
                                    }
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

export function IronworksMembers({
    content,
}: {
    content: RenderedTestimonials;
}) {
    if (content.items.length === 0) return null;
    const [lead, ...rest] = content.items;
    return (
        <section className="iw iw-pad iw-members" aria-label="Members">
            <div className="iw-in">
                {content.heading ? (
                    <h2 className="iw-lbh">
                        <span className="lb">
                            <EditableText field="heading">
                                {content.heading}
                            </EditableText>
                        </span>
                    </h2>
                ) : null}
                <blockquote>
                    <p className="d iw-lead">{`“${lead.quote}”`}</p>
                    <footer>
                        <span className="iw-mono" aria-hidden="true">
                            {lead.name.trim().charAt(0)}
                        </span>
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
                    <div className="iw-mgrid">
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

/* 12 — Before you come (FAQ, Split) ------------------------------------ */

export function IronworksFaq({
    content,
    askHref,
}: {
    content: RenderedFaq;
    askHref?: string | null;
}) {
    return (
        <section className="iw iw-pad iw-faq" aria-label="Questions">
            <div className="iw-in">
                <div className="iw-fgrid">
                    {content.heading ? (
                        <h2 className="d iw-h2">
                            <EditableText field="heading">
                                {content.heading}
                            </EditableText>
                        </h2>
                    ) : (
                        <span />
                    )}
                    <div>
                        <div className="iw-flist">
                            {content.items.map((item, i) => (
                                <details key={i} open={i === 0}>
                                    <summary>
                                        {item.question}
                                        <Chevron />
                                    </summary>
                                    <p>{item.answer}</p>
                                </details>
                            ))}
                        </div>
                        {content.showAsk && askHref ? (
                            <p className="iw-ask">
                                {said(content.askLine) ?? "Still wondering?"}{" "}
                                <SiteLink href={askHref} className="iw-ul">
                                    {said(
                                        (content as { askLabel?: string })
                                            .askLabel,
                                    ) ?? "Ask us"}
                                </SiteLink>
                            </p>
                        ) : null}
                    </div>
                </div>
            </div>
        </section>
    );
}

/* 13 — Your first session is on us (CTA, Photo) ------------------------ */

export function IronworksClosing({
    content,
    reach,
}: {
    content: RenderedCtaSection;
    reach?: BusinessReach | null;
}) {
    const image = photoOf(content.image);
    const heading = said(content.heading);
    return (
        <section className="iw iw-close" aria-label="Book">
            {image ? (
                <IwImg image={image} sizes="100vw" className="iw-close-img" />
            ) : null}
            <div className="iw-wash" aria-hidden="true" />
            <div className="iw-close-body">
                {heading ? (
                    <h2 className="d">
                        <EditableText field="heading">{heading}</EditableText>
                    </h2>
                ) : null}
                <div className="iw-close-go">
                    {content.href.trim() ? (
                        <SiteLink href={content.href} className="iw-btn iw-bv">
                            {content.label}
                            <Arrow />
                        </SiteLink>
                    ) : null}
                    {reach?.whatsapp ? (
                        <a
                            href={reach.whatsapp}
                            target="_blank"
                            rel="noopener"
                            className="iw-btn iw-bo"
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

/* 11 — Find us (Visit us, Map; or Hours) ------------------------------- */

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

export function IronworksVisit({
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
        <section className="iw iw-pad iw-visit" aria-label="Location and hours">
            <div className="iw-in">
                <div className="iw-vgrid">
                    <div className="iw-vside">
                        <h2 className="d iw-h2">
                            <EditableText field="title">{title}</EditableText>
                        </h2>
                        {state.kind !== "ready" ? (
                            <p className="iw-addr mk" role="status">
                                {state.kind === "error"
                                    ? "We couldn't load the address right now."
                                    : state.kind === "idle"
                                      ? "Your address and opening hours show here on your live site."
                                      : "Loading the address…"}
                            </p>
                        ) : (
                            <p className="iw-addr">
                                {address}
                                {said(v.extraLine) ? (
                                    <>
                                        <br />
                                        <span className="mk">
                                            {v.extraLine}
                                        </span>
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
                                                d.day === today
                                                    ? "date"
                                                    : undefined
                                            }
                                        >
                                            <td>
                                                {DAY_NAMES[d.day]}
                                                {d.day === today
                                                    ? " · Today"
                                                    : ""}
                                            </td>
                                            <td>{hoursWords(d)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : null}
                        {map || reach?.whatsapp || phone ? (
                            <div className="iw-vgo">
                                {map ? (
                                    <a
                                        href={map}
                                        target="_blank"
                                        rel="noopener"
                                        className="iw-btn iw-bo"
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
                                        className="iw-btn iw-bo"
                                    >
                                        <Chat />
                                        {said(v.whatsappLabel) ?? "WhatsApp us"}
                                    </a>
                                ) : null}
                                {phone ? (
                                    <a
                                        href={`tel:${phone}`}
                                        className="iw-btn iw-bo"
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
                            className="iw-tile iw-map"
                        >
                            <span className="iw-road1" />
                            <span className="iw-road2" />
                            <span className="iw-pin">
                                <span>
                                    <Pin size={28} width={2.4} />
                                </span>
                                {name ? (
                                    <span className="lb">{name}</span>
                                ) : null}
                            </span>
                            <span className="iw-go">Tap to open the map</span>
                        </a>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

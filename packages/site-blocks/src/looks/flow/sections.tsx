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
import { Emphasised } from "../../lib/emphasis";
import type { OpeningHoursDay, Weekday } from "../../lib/opening-hours";
import { weekdayIn } from "../../lib/opening-hours";
import type { PublicVisit } from "../../lib/public-visit";
import type { PublicTimetable } from "../../lib/timetable-read";
import { isPublicTimetable } from "../../lib/timetable-read";
import { usePublicVisit } from "../../lib/use-public-visit";
import { cn } from "../../lib/utils";
import { useLiveRead } from "../../live/use-live-read";
import type { BusinessReach } from "../../reach-links";
import { SiteLink } from "../../site-link";
import { clockWords, useServices } from "../ironworks/data";
import { coachesOf } from "../ironworks/sections";
import {
    Arrow,
    Chat,
    Chevron,
    Directions,
    FlImg,
    Head,
    Phone,
    Pin,
    Words,
    cols,
    photoOf,
    said,
} from "./parts";

const eyebrowOf = (content: unknown) => sectionFrameOf(content).eyebrow;

/* 2 — Your first class (Features, Steps) ------------------------------- */

export function FlowFirstClass({ content }: { content: RenderedFeatures }) {
    // A photo beside the steps, where the section has one.
    const image = photoOf((content as { image?: unknown }).image);
    return (
        <section className="fl fl-s fl-first" aria-label="First class">
            <div className={cn("fl-fgrid", !image && "fl-nopic")}>
                {image ? (
                    <FlImg
                        image={image}
                        sizes="(max-width: 1023px) 100vw, 45vw"
                        className="fl-arch"
                    />
                ) : null}
                <div className="fl-fside">
                    {eyebrowOf(content) ? (
                        <span className="lb">{eyebrowOf(content)}</span>
                    ) : null}
                    {content.heading ? (
                        <h2 className="fl-h2">
                            <EditableText field="heading">
                                {content.heading}
                            </EditableText>
                        </h2>
                    ) : null}
                    {content.intro ? (
                        <p className="fl-lede mut">
                            <EditableText field="intro">
                                {content.intro}
                            </EditableText>
                        </p>
                    ) : null}
                    <ol>
                        {content.items.map((item, i) => (
                            <li key={i}>
                                <span className="fr" aria-hidden="true">
                                    {i + 1}
                                </span>
                                <div>
                                    <p className="fl-st">{item.title}</p>
                                    {item.body ? (
                                        <p className="mut">{item.body}</p>
                                    ) : null}
                                </div>
                            </li>
                        ))}
                    </ol>
                    {content.button?.href.trim() || said(content.note) ? (
                        <div className="fl-fgo">
                            {content.button?.href.trim() ? (
                                <SiteLink
                                    href={content.button.href}
                                    className="fl-btn"
                                >
                                    {content.button.label}
                                    <Arrow />
                                </SiteLink>
                            ) : null}
                            {said(content.note) ? (
                                <span className="mut">{content.note}</span>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

/* 8 — In numbers (Features, Band) -------------------------------------- */

export function FlowNumbers({ content }: { content: RenderedFeatures }) {
    return (
        <section
            className="fl fl-s fl-clay fl-numbers"
            aria-label={said(content.heading) ?? "In numbers"}
        >
            <ul style={cols(content.items.length, 4)}>
                {content.items.map((item, i) => (
                    <li key={i}>
                        <p className="fr">{item.value ?? item.title}</p>
                        <p className="fr fl-i">
                            {item.value ? item.title : (item.body ?? "")}
                        </p>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/* 3 — Four ways in (Services list, Photo cards) ------------------------ */

function parseWeek(body: unknown): PublicTimetable | undefined {
    return isPublicTimetable(body) ? body : undefined;
}

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** "Today 7:45 am", "Tomorrow 6:30 am", "Sat 8:00 am": a class's next. */
export function nextWords(
    week: PublicTimetable | undefined,
    serviceId: string,
    now: Date = new Date(),
): string | null {
    if (!week) return null;
    const at = now.toISOString();
    const next = week.sessions
        .filter((s) => s.serviceId === serviceId && s.startAt > at)
        .sort((a, b) => a.startAt.localeCompare(b.startAt))
        .at(0);
    if (!next) return null;
    const dayIn = (d: Date) =>
        new Intl.DateTimeFormat("en-CA", { timeZone: week.timezone }).format(d);
    const day =
        next.date === dayIn(now)
            ? "Today"
            : next.date === dayIn(new Date(now.getTime() + 86_400_000))
              ? "Tomorrow"
              : DAY[new Date(`${next.date}T12:00:00Z`).getUTCDay()];
    return `${day} ${clockWords(next.time)}`;
}

export function FlowClasses({
    content,
    services,
    timetable,
    siteId,
    apiUrl,
    now,
}: {
    content: RenderedServicesList;
    services?: PublicService[];
    timetable?: PublicTimetable;
    siteId?: string | null;
    apiUrl: string;
    now?: Date;
}) {
    const read = useServices({
        ids: content.serviceIds,
        given: services,
        siteId,
        apiUrl,
    });
    // Each class's next time, from the week the timetable reads (one read
    // for both: a live read is shared by its address).
    const week = useLiveRead(
        !timetable && typeof siteId === "string"
            ? `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/timetable`
            : null,
        parseWeek,
    );
    if (read.status === "ready" && read.data.length === 0) return null;
    const photos = new Map(
        (content.photos ?? []).map((p) => [p.serviceId, photoOf(p.image)]),
    );
    const go = said(content.buttonLabel) ?? "See classes";
    return (
        <section className="fl fl-s fl-sand fl-classes" aria-label="Classes">
            <div className="fl-head">
                <Head
                    eyebrow={eyebrowOf(content)}
                    field="heading"
                    heading={said(content.heading)}
                />
                <a href="#timetable" className="fl-ul fl-more">
                    See every class
                    <Arrow size={16} />
                </a>
            </div>
            {read.status === "ready" ? (
                <div className="fl-tiles" style={cols(read.data.length, 4)}>
                    {read.data.map((s) => {
                        const photo = photos.get(s.id);
                        const next = nextWords(
                            timetable ?? week.data,
                            s.id,
                            now,
                        );
                        return (
                            <a
                                key={s.id}
                                href="#timetable"
                                className="fl-tile fl-lift"
                            >
                                <div className="fl-zm">
                                    {photo ? (
                                        <FlImg
                                            image={photo}
                                            alt=""
                                            sizes="(max-width: 1023px) 50vw, 25vw"
                                            className="fl-arch"
                                        />
                                    ) : (
                                        <span className="fl-arch fl-blank" />
                                    )}
                                    <span className="fl-rvl" aria-hidden="true">
                                        <span>
                                            {go}
                                            <Arrow size={14} />
                                        </span>
                                    </span>
                                </div>
                                <div>
                                    <h3 className="fr">{s.name}</h3>
                                    {s.description ? (
                                        <p className="mut">{s.description}</p>
                                    ) : null}
                                    {next ? (
                                        <p className="fl-nx">{`Next: ${next}`}</p>
                                    ) : null}
                                </div>
                            </a>
                        );
                    })}
                </div>
            ) : read.status === "failed" ? (
                <p className="fl-note" role="alert">
                    We couldn&apos;t load the classes right now.
                </p>
            ) : read.status === "none" ? (
                <p className="fl-note">
                    Your classes show here on your live site, each with its
                    photo and its next time.
                </p>
            ) : (
                <div
                    className="fl-tiles"
                    role="status"
                    aria-label="Loading"
                    style={cols(content.serviceIds.length, 4)}
                >
                    {content.serviceIds.slice(0, 4).map((id) => (
                        <span key={id} className="fl-arch fl-blank" />
                    ))}
                </div>
            )}
        </section>
    );
}

/* 7 — The people in the room (Person) ---------------------------------- */

export function FlowTeachers({ content }: { content: RenderedPerson }) {
    const teachers = coachesOf(content);
    const [open, setOpen] = useState<number | null>(null);
    if (teachers.length === 0) return null;
    // The photos a visitor can open, each under its teacher's own words.
    const shots = teachers.flatMap((t) =>
        t.image
            ? [
                  {
                      ...t.image,
                      caption: [t.name, t.role, t.bio]
                          .filter(Boolean)
                          .join(". ")
                          .replace(/\.\./g, "."),
                  },
              ]
            : [],
    );
    let shot = 0;
    return (
        <section className="fl fl-s fl-teachers" aria-label="Teachers">
            <div className="fl-head">
                <Head
                    eyebrow={eyebrowOf(content)}
                    field="title"
                    heading={said(content.title)}
                />
            </div>
            {/* Not a ul: the house's "#coaches li" rules dress its own roster. */}
            <div
                role="list"
                className="fl-tgrid"
                style={cols(teachers.length, 3)}
            >
                {teachers.map((t, i) => {
                    const first = t.name.trim().split(/\s+/)[0] ?? t.name;
                    const at = t.image ? shot++ : null;
                    const line = [said(t.role), said(t.bio)]
                        .filter(Boolean)
                        .join(" ");
                    return (
                        <div key={i} role="listitem">
                            {t.image && at !== null ? (
                                <button
                                    type="button"
                                    className="fl-tile"
                                    onClick={() => setOpen(at)}
                                    aria-label={`About ${t.name}`}
                                >
                                    <div className="fl-zm">
                                        <FlImg
                                            image={t.image}
                                            sizes="(max-width: 1023px) 100vw, 33vw"
                                            className="fl-arch"
                                            alt={t.image.alt ?? t.name}
                                        />
                                        <span
                                            className="fl-rvl"
                                            aria-hidden="true"
                                        >
                                            <span>{`About ${first}`}</span>
                                        </span>
                                    </div>
                                </button>
                            ) : null}
                            <div>
                                <h3 className="fr">{t.name}</h3>
                                {line ? <p className="mut">{line}</p> : null}
                                <a href="#timetable" className="fl-ul fl-with">
                                    {`Classes with ${first}`}
                                    <Arrow size={16} />
                                </a>
                            </div>
                        </div>
                    );
                })}
            </div>
            <Lightbox
                photos={shots}
                index={open}
                look="quiet"
                onIndex={setOpen}
                onClose={() => setOpen(null)}
            />
        </section>
    );
}

/* 9 — The studio (Gallery) --------------------------------------------- */

export function FlowStudio({ content }: { content: RenderedGallery }) {
    const photos = content.images.flatMap((img) => {
        const p = photoOf(img);
        return p ? [{ ...p, caption: img.caption ?? null }] : [];
    });
    const [open, setOpen] = useState<number | null>(null);
    if (photos.length === 0) return null;
    const title = said(content.title);
    const line = said(content.intro);
    const shown = photos.slice(0, 3);
    const pic = (i: number, sizes: string) => {
        const p = shown.at(i);
        return p ? (
            <button
                type="button"
                className={`fl-tile fl-g${i + 1}`}
                onClick={() => setOpen(i)}
                aria-label={`Open photo${p.alt ? `: ${p.alt}` : ""}`}
            >
                <div className="fl-zm">
                    <FlImg image={p} sizes={sizes} className="fl-cover" />
                    <span className="fl-rvl" aria-hidden="true">
                        <span>View</span>
                    </span>
                </div>
            </button>
        ) : null;
    };
    return (
        <section className="fl fl-s fl-studio" aria-label="Gallery">
            <div className="fl-shead">
                <h2 className="lb">
                    <Words field="title">{title ?? "Gallery"}</Words>
                </h2>
                <button
                    type="button"
                    className="fl-ul"
                    onClick={() => setOpen(0)}
                >
                    All photos
                </button>
            </div>
            <div
                className={cn(
                    "fl-ggrid",
                    `fl-gn${shown.length}`,
                    !line && "fl-nocap",
                )}
            >
                {pic(0, "(max-width: 1023px) 100vw, 55vw")}
                {pic(1, "(max-width: 1023px) 50vw, 25vw")}
                {shown[2] || line ? (
                    <div className="fl-gside">
                        {pic(2, "(max-width: 1023px) 50vw, 16vw")}
                        {line ? (
                            <div className="fl-gcap">
                                <p className="fr fl-i">
                                    <EditableText field="intro">
                                        {line}
                                    </EditableText>
                                </p>
                            </div>
                        ) : null}
                    </div>
                ) : null}
            </div>
            <Lightbox
                photos={photos}
                index={open}
                look="quiet"
                onIndex={setOpen}
                onClose={() => setOpen(null)}
            />
        </section>
    );
}

/* 10 — From the mat (Testimonials, Lead quote) ------------------------- */

export function FlowMembers({ content }: { content: RenderedTestimonials }) {
    if (content.items.length === 0) return null;
    const [lead, ...rest] = content.items;
    return (
        <section className="fl fl-s fl-sand fl-members" aria-label="Members">
            <div className="fl-mgrid">
                <figure>
                    {content.heading ? (
                        <h2>
                            <span className="lb">
                                <EditableText field="heading">
                                    {content.heading}
                                </EditableText>
                            </span>
                        </h2>
                    ) : null}
                    <blockquote className="fr fl-lead">
                        “<Emphasised text={lead.quote} />”
                    </blockquote>
                    <figcaption className="fl-by">
                        <span className="fl-mono" aria-hidden="true">
                            {lead.name.trim().charAt(0)}
                        </span>
                        <span>
                            <b>{lead.name}</b>
                            {lead.role ? (
                                <>
                                    <br />
                                    <span className="mut">{lead.role}</span>
                                </>
                            ) : null}
                        </span>
                    </figcaption>
                </figure>
                {rest.length > 0 ? (
                    <div className="fl-mside">
                        {rest.slice(0, 2).map((q, i) => (
                            <figure key={i}>
                                <blockquote className="fr">{`“${q.quote}”`}</blockquote>
                                <figcaption>
                                    {q.name}
                                    {q.role ? (
                                        <>
                                            {" "}
                                            <span className="mut">{`· ${q.role}`}</span>
                                        </>
                                    ) : null}
                                </figcaption>
                            </figure>
                        ))}
                    </div>
                ) : null}
            </div>
        </section>
    );
}

/* 12 — Before you come (FAQ, Split) ------------------------------------ */

export function FlowFaq({
    content,
    askHref,
}: {
    content: RenderedFaq;
    askHref?: string | null;
}) {
    return (
        <section className="fl fl-s fl-sand fl-faq" aria-label="Questions">
            <div className="fl-qgrid">
                <Head
                    eyebrow={eyebrowOf(content)}
                    field="heading"
                    heading={said(content.heading)}
                />
                <div>
                    <div className="fl-qlist">
                        {content.items.map((item, i) => (
                            <details key={i} open={i === 0}>
                                <summary>
                                    <span className="fr">{item.question}</span>
                                    <span className="fl-chev">
                                        <Chevron />
                                    </span>
                                </summary>
                                <p className="mut">{item.answer}</p>
                            </details>
                        ))}
                    </div>
                    {content.showAsk && askHref ? (
                        <p className="fl-ask">
                            {said(content.askLine) ?? "Still wondering?"}{" "}
                            <SiteLink href={askHref} className="fl-ul">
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

/* 13 — Roll out a mat with us (CTA, Photo) ----------------------------- */

export function FlowClosing({ content }: { content: RenderedCtaSection }) {
    const image = photoOf(content.image);
    const heading = said(content.heading);
    const text = said(content.text);
    return (
        <section className="fl fl-close" aria-label="Book">
            {image ? (
                <FlImg image={image} sizes="100vw" className="fl-cover" />
            ) : null}
            <div className="fl-wash" aria-hidden="true" />
            <div className="fl-close-body">
                {heading ? (
                    <h2 className="fr">
                        <EditableText field="heading">{heading}</EditableText>
                    </h2>
                ) : null}
                {text ? (
                    <p>
                        <EditableText field="text">{text}</EditableText>
                    </p>
                ) : null}
                {content.href.trim() ? (
                    <SiteLink href={content.href} className="fl-btn">
                        {content.label}
                        <Arrow />
                    </SiteLink>
                ) : null}
            </div>
        </section>
    );
}

/* 11 — Visit (Visit us, Map; or Hours) --------------------------------- */

const SHORT: Record<Weekday, string> = {
    MON: "Mon",
    TUE: "Tue",
    WED: "Wed",
    THU: "Thu",
    FRI: "Fri",
    SAT: "Sat",
    SUN: "Sun",
};

/** "06:00" as the board's table says it: "6:00 am". */
const hourWords = (clock: string) => clockWords(clock);

export interface HoursRun {
    days: string;
    hours: string;
    today: boolean;
}

/** The week with neighbouring days that keep the same hours said once. */
export function hoursRuns(
    week: readonly OpeningHoursDay[],
    today?: Weekday,
): HoursRun[] {
    const runs: (HoursRun & { from: Weekday; to: Weekday })[] = [];
    for (const d of week) {
        const hours = d.closed
            ? "Closed"
            : `${hourWords(d.open)} to ${hourWords(d.close)}`;
        const last = runs.at(-1);
        if (last?.hours === hours) {
            last.to = d.day;
            last.days = `${SHORT[last.from]} to ${SHORT[d.day]}`;
            last.today ||= d.day === today;
        } else {
            runs.push({
                from: d.day,
                to: d.day,
                days: SHORT[d.day],
                hours,
                today: d.day === today,
            });
        }
    }
    return runs.map(({ days, hours, today: t }) => ({ days, hours, today: t }));
}

export function FlowVisit({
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
    const today = place
        ? weekdayIn(now ?? new Date(), place.timezone)
        : undefined;
    const address = place?.address ?? null;
    const map = address
        ? `https://maps.google.com/?q=${encodeURIComponent(address)}`
        : null;
    const phone = reach?.phone ?? place?.phone ?? null;
    const hours = v.showHours === false ? null : (place?.hours ?? null);
    const contact = [phone, reach?.email].filter(Boolean).join(" · ");
    const mapped = v.showMap !== false && map;
    return (
        <section className="fl fl-s fl-visit" aria-label="Location and hours">
            <div className={cn("fl-vgrid", !mapped && "fl-nomap")}>
                {mapped ? (
                    <a
                        href={map}
                        target="_blank"
                        rel="noopener"
                        aria-label={`Open the map for ${address}`}
                        className="fl-tile fl-lift fl-map"
                    >
                        <span className="fl-mapin">
                            <svg
                                viewBox="0 0 600 600"
                                preserveAspectRatio="xMidYMid slice"
                                aria-hidden="true"
                            >
                                <g
                                    fill="none"
                                    stroke="var(--fl-paper)"
                                    strokeLinecap="round"
                                >
                                    <path
                                        d="M-20 420 C 160 380 300 460 640 360"
                                        strokeWidth="22"
                                    />
                                    <path
                                        d="M180 -20 L 260 640"
                                        strokeWidth="16"
                                    />
                                    <path
                                        d="M-20 180 L 640 240"
                                        strokeWidth="12"
                                    />
                                    <path
                                        d="M420 -20 C 380 200 470 360 430 640"
                                        strokeWidth="10"
                                    />
                                    <path
                                        d="M60 640 L 300 300"
                                        strokeWidth="8"
                                    />
                                </g>
                                <path
                                    d="M470 60 C 520 90 560 70 640 110 L 640 0 L 470 0 Z"
                                    fill="var(--fl-park)"
                                />
                                <circle
                                    cx="90"
                                    cy="520"
                                    r="70"
                                    fill="var(--fl-park)"
                                />
                            </svg>
                            <span className="fl-pin">
                                {name ? <span>{name}</span> : null}
                                <i />
                            </span>
                            <span className="fl-maptap">
                                <span>Tap to open the map</span>
                            </span>
                        </span>
                    </a>
                ) : null}
                <div className="fl-vside">
                    <Head
                        eyebrow={eyebrowOf(content)}
                        field="title"
                        heading={said(v.title) ?? "Visit"}
                    />
                    {state.kind !== "ready" ? (
                        <p className="fl-addr mut" role="status">
                            {state.kind === "error"
                                ? "We couldn't load the address right now."
                                : state.kind === "idle"
                                  ? "Your address and opening hours show here on your live site."
                                  : "Loading the address…"}
                        </p>
                    ) : address ? (
                        <p className="fl-addr">
                            <Pin />
                            <span>
                                {address}
                                {said(v.extraLine) ? (
                                    <>
                                        <br />
                                        <span className="mut">
                                            {v.extraLine}
                                        </span>
                                    </>
                                ) : null}
                            </span>
                        </p>
                    ) : null}
                    {hours && hours.length > 0 ? (
                        <ul className="fl-hours" aria-label="Opening hours">
                            {hoursRuns(hours, today).map((r) => (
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
                        <div className="fl-vgo">
                            {reach?.whatsapp ? (
                                <a
                                    href={reach.whatsapp}
                                    target="_blank"
                                    rel="noopener"
                                    className="fl-btn"
                                >
                                    <Chat />
                                    {said(v.whatsappLabel) ?? "WhatsApp us"}
                                </a>
                            ) : null}
                            {phone ? (
                                <a href={`tel:${phone}`} className="fl-btn2">
                                    <Phone />
                                    {said(v.callLabel) ?? "Call"}
                                </a>
                            ) : null}
                            {map ? (
                                <a
                                    href={map}
                                    target="_blank"
                                    rel="noopener"
                                    className="fl-btn2"
                                >
                                    <Directions />
                                    {said(v.directionsLabel) ??
                                        "Get directions"}
                                </a>
                            ) : null}
                        </div>
                    ) : null}
                    {contact ? (
                        <p className="fl-contact mut">{contact}</p>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

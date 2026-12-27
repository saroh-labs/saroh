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
import { Emphasised, withoutStars } from "../../lib/emphasis";
import type { OpeningHoursDay } from "../../lib/opening-hours";
import { clockText, LONG_DAY, weekdayIn } from "../../lib/opening-hours";
import type { PublicVisit } from "../../lib/public-visit";
import { usePublicVisit } from "../../lib/use-public-visit";
import type { BusinessReach } from "../../reach-links";
import { SiteLink } from "../../site-link";
import { ClassesTile, useClassesHrefs } from "../classes-link";
import { cx } from "../kit";
import { Round, useKit } from "../kit-scope";
import type { LookWords } from "../words";
import { galleryPhotos, useClassCards } from "./data";
import {
    Arrow,
    Chat,
    Chevron,
    IwImg,
    Phone,
    photoOf,
    Pin,
    said,
    SectionHead,
    StarText,
    Tick,
} from "./parts";

const eyebrowOf = (content: unknown) => sectionFrameOf(content).eyebrow;

/* 2 — First class free (Features, Steps) ------------------------------ */

export function IronworksFirstClass({
    content,
}: {
    content: RenderedFeatures;
}) {
    const kit = useKit();
    const eyebrow = eyebrowOf(content);
    return (
        <section
            className={cx(kit, "iw iw-pad iw-first")}
            aria-label="First class"
        >
            <div className={cx(kit, "iw-in")}>
                <div className={cx(kit, "iw-grid")}>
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
                    <div className={cx(kit, "iw-side")}>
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
                                    className={cx(kit, "iw-btn iw-bv")}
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

/** How wide a figure runs: a look may set a long one smaller. */
function figureLength(value: string): "s" | "m" | "l" {
    return value.length <= 2 ? "s" : value.length <= 4 ? "m" : "l";
}

export function IronworksNumbers({ content }: { content: RenderedFeatures }) {
    const kit = useKit();
    return (
        <section
            className={cx(kit, "iw iw-pad iw-numbers")}
            aria-label={withoutStars(said(content.heading) ?? "In numbers")}
        >
            <ul className={cx(kit, "iw-in iw-ngrid")}>
                {content.items.map((item, i) => (
                    <li key={i} className={cx(kit, "iw-n")}>
                        <span
                            className="d"
                            data-len={figureLength(item.value ?? item.title)}
                        >
                            {item.value ?? item.title}
                        </span>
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

/** What a look's classes are drawn from. */
export interface LookClassesProps {
    content: RenderedServicesList;
    services?: PublicService[];
    siteId?: string | null;
    apiUrl: string;
}

export function IronworksClasses({
    content,
    services,
    siteId,
    apiUrl,
}: LookClassesProps) {
    const kit = useKit();
    const { classes } = useClassesHrefs();
    const { read, photos } = useClassCards({
        content,
        services,
        siteId,
        apiUrl,
    });
    if (read.status === "ready" && read.data.length === 0) return null;
    return (
        <section
            className={cx(kit, "iw iw-pad iw-classes")}
            aria-label="Disciplines"
        >
            <div className={cx(kit, "iw-in")}>
                <Round content={content} />
                <SectionHead
                    heading={said(content.heading)}
                    headingField="heading"
                    intro={said(content.intro)}
                />
                {read.status === "ready" ? (
                    <div className={cx(kit, "iw-tiles")}>
                        {read.data.map((s) => {
                            const photo = photos.get(s.id);
                            return (
                                <ClassesTile
                                    key={s.id}
                                    className={cx(kit, "iw-tile")}
                                >
                                    {photo ? (
                                        <IwImg
                                            image={photo}
                                            alt=""
                                            sizes="(max-width: 1023px) 100vw, 25vw"
                                        />
                                    ) : (
                                        <span
                                            className={cx(kit, "iw-tile-blank")}
                                        />
                                    )}
                                    <span className={cx(kit, "iw-scrim")} />
                                    <span className={cx(kit, "iw-tile-words")}>
                                        <span className="d">{s.name}</span>
                                        {s.description ? (
                                            <span
                                                className={cx(
                                                    kit,
                                                    "iw-tile-line",
                                                )}
                                            >
                                                {s.description}
                                            </span>
                                        ) : null}
                                        {classes ? (
                                            <span className={cx(kit, "iw-go")}>
                                                {said(content.buttonLabel) ??
                                                    kit.words.seeClasses}
                                                <Arrow size={16} />
                                            </span>
                                        ) : null}
                                    </span>
                                </ClassesTile>
                            );
                        })}
                    </div>
                ) : read.status === "failed" ? (
                    <p className={cx(kit, "iw-note")} role="alert">
                        We couldn&apos;t load the classes right now.
                    </p>
                ) : read.status === "none" ? (
                    <p className={cx(kit, "iw-note")}>
                        Your classes show here on your live site, each with its
                        photo.
                    </p>
                ) : (
                    <div
                        className={cx(kit, "iw-tiles")}
                        role="status"
                        aria-label="Loading"
                    >
                        {content.serviceIds.slice(0, 4).map((id) => (
                            <span
                                key={id}
                                className={cx(kit, "iw-tile iw-sk")}
                            />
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

/** What a look's coaches are drawn from. */
export interface LookCoachesProps {
    content: RenderedPerson;
    bookHref?: string;
}

export function IronworksCoaches({ content, bookHref }: LookCoachesProps) {
    const kit = useKit();
    const { classes } = useClassesHrefs();
    const coaches = coachesOf(content);
    const [shown, setShown] = useState(0);
    if (coaches.length === 0) return null;
    const on = coaches[Math.min(shown, coaches.length - 1)];
    const first = coaches[0];
    return (
        <section
            className={cx(kit, "iw iw-pad iw-coaches")}
            aria-label="Coaches"
        >
            <div className={cx(kit, "iw-in")}>
                <div className={cx(kit, "iw-lbhead")}>
                    <h2 className={cx(kit, "iw-lbh")}>
                        <span className="lb">
                            <StarText
                                field="title"
                                text={said(content.title) ?? "The coaches"}
                            />
                        </span>
                    </h2>
                </div>
                <div className={cx(kit, "iw-phone-pic")}>
                    {first.image ? (
                        <IwImg
                            image={first.image}
                            sizes="100vw"
                            alt={first.image.alt ?? `Coach ${first.name}`}
                        />
                    ) : null}
                    <span className={cx(kit, "iw-scrim")} />
                    {first.role ? (
                        <span className="lb">{first.role}</span>
                    ) : null}
                </div>
                <div className={cx(kit, "iw-cgrid")}>
                    <div>
                        {coaches.map((c, i) => (
                            <button
                                key={i}
                                type="button"
                                className={cx(kit, "iw-cn")}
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
                                        className={cx(kit, "iw-cn-img")}
                                    />
                                ) : (
                                    <span className={cx(kit, "iw-cn-blank")} />
                                )}
                                <span className={cx(kit, "iw-cn-words")}>
                                    <span className="d nm">{c.name}</span>
                                    {c.role ? <span>{c.role}</span> : null}
                                </span>
                            </button>
                        ))}
                    </div>
                    <div className={cx(kit, "iw-panel")}>
                        <div className={cx(kit, "iw-panel-pic")}>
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
                            <div className={cx(kit, "iw-panel-go")}>
                                <SiteLink
                                    href={bookHref}
                                    className={cx(kit, "iw-btn iw-bv")}
                                >
                                    {kit.words.coachesBook}
                                </SiteLink>
                                {/* Not a second button to the same page. */}
                                {classes && classes !== bookHref ? (
                                    <SiteLink
                                        href={classes}
                                        className={cx(kit, "iw-btn iw-bo")}
                                    >
                                        {kit.words.coachesSee}
                                    </SiteLink>
                                ) : null}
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
    const kit = useKit();
    const photos = galleryPhotos(content);
    const [open, setOpen] = useState<number | null>(null);
    if (photos.length === 0) return null;
    const title = said((content as { title?: string }).title);
    const intro = said((content as { intro?: string }).intro);
    return (
        <section className={cx(kit, "iw iw-pad iw-room")} aria-label="Gallery">
            <div className={cx(kit, "iw-in")}>
                <SectionHead
                    heading={title}
                    headingField="title"
                    intro={intro}
                />
                <ul className={cx(kit, "iw-rgrid")}>
                    {photos.slice(0, 5).map((p, i) => (
                        <li key={i}>
                            <button
                                type="button"
                                className={cx(kit, "iw-pic")}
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
    const kit = useKit();
    if (content.items.length === 0) return null;
    const [lead, ...rest] = content.items;
    return (
        <section
            className={cx(kit, "iw iw-pad iw-members")}
            aria-label="Members"
        >
            <div className={cx(kit, "iw-in")}>
                {content.heading ? (
                    <h2 className={cx(kit, "iw-lbh")}>
                        <span className="lb">
                            <EditableText field="heading">
                                {content.heading}
                            </EditableText>
                        </span>
                    </h2>
                ) : null}
                <blockquote>
                    <p className={cx(kit, "d iw-lead")}>
                        <span>“</span>
                        <Emphasised text={lead.quote} />
                        <span>”</span>
                    </p>
                    <footer>
                        <span className={cx(kit, "iw-mono")} aria-hidden="true">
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
                    <div className={cx(kit, "iw-mgrid")}>
                        {rest.slice(0, 2).map((q, i) => (
                            <blockquote key={i}>
                                <p>
                                    <Emphasised text={`“${q.quote}”`} />
                                </p>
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

export interface LookFaqProps {
    content: RenderedFaq;
    askHref?: string | null;
}

export function IronworksFaq({ content, askHref }: LookFaqProps) {
    const kit = useKit();
    return (
        <section className={cx(kit, "iw iw-pad iw-faq")} aria-label="Questions">
            <div className={cx(kit, "iw-in")}>
                {kit.labels ? <Round content={content} /> : null}
                {kit.words.questionsLabel ? (
                    <span className="lb">{kit.words.questionsLabel}</span>
                ) : null}
                <div className={cx(kit, "iw-fgrid")}>
                    {content.heading ? (
                        <h2 className={cx(kit, "d iw-h2")}>
                            <EditableText field="heading">
                                {content.heading}
                            </EditableText>
                        </h2>
                    ) : (
                        <span />
                    )}
                    <div>
                        <div className={cx(kit, "iw-flist")}>
                            {content.items.map((item, i) => (
                                // One answer open at a time.
                                <details
                                    key={i}
                                    name={`${kit.p}-faq`}
                                    open={i === 0}
                                >
                                    <summary>
                                        {item.question}
                                        <Chevron />
                                    </summary>
                                    <p>{item.answer}</p>
                                </details>
                            ))}
                        </div>
                        {content.showAsk && askHref ? (
                            <p className={cx(kit, "iw-ask")}>
                                {said(content.askLine) ??
                                    kit.words.stillWondering}{" "}
                                <SiteLink
                                    href={askHref}
                                    className={cx(kit, "iw-ul")}
                                >
                                    {said(
                                        (content as { askLabel?: string })
                                            .askLabel,
                                    ) ?? kit.words.askUs}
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

export interface LookClosingProps {
    content: RenderedCtaSection;
    reach?: BusinessReach | null;
}

export function IronworksClosing({ content, reach }: LookClosingProps) {
    const kit = useKit();
    const image = photoOf(content.image);
    const heading = said(content.heading);
    return (
        <section className={cx(kit, "iw iw-close")} aria-label="Book">
            {image ? (
                <IwImg
                    image={image}
                    sizes="100vw"
                    className={cx(kit, "iw-close-img")}
                />
            ) : null}
            <div className={cx(kit, "iw-wash")} aria-hidden="true" />
            <div className={cx(kit, "iw-close-body")}>
                {heading ? (
                    <h2 className="d">
                        <EditableText field="heading">{heading}</EditableText>
                    </h2>
                ) : null}
                <div className={cx(kit, "iw-close-go")}>
                    {content.href.trim() ? (
                        <SiteLink
                            href={content.href}
                            className={cx(kit, "iw-btn iw-bv")}
                        >
                            {content.label}
                            <Arrow />
                        </SiteLink>
                    ) : null}
                    {reach?.whatsapp ? (
                        <a
                            href={reach.whatsapp}
                            target="_blank"
                            rel="noopener"
                            className={cx(kit, "iw-btn iw-bo")}
                        >
                            <Chat />
                            {kit.words.askWhatsapp}
                        </a>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

/* 11 — Find us (Visit us, Map; or Hours) ------------------------------- */

/** "6 am – 10 pm", as the board's table says it. */
function hoursWords(d: OpeningHoursDay): string {
    if (d.closed) return "Closed";
    const t = (c: string) => clockText(c).replace(/(am|pm)$/, " $1");
    return `${t(d.open)} – ${t(d.close)}`;
}

/** What a look's Visit draws with. */
export interface LookVisitProps {
    content: RenderedVisitUs | RenderedHours;
    siteId?: string | null;
    apiUrl: string;
    visit?: PublicVisit;
    now?: Date;
    reach?: BusinessReach | null;
    name?: string | null;
}

/** What Visit says in place of the address while its read is not ready. */
export function visitWaitWords(kind: "error" | "idle" | "loading"): string {
    return kind === "error"
        ? "We couldn't load the address right now."
        : kind === "idle"
          ? "Your address and opening hours show here on your live site."
          : "Loading the address…";
}

/**
 * Visit's ways to reach the place, in the boards' order: directions, a
 * WhatsApp message, a call, each with the merchant's words or the look's.
 * A look draws each as its board does.
 */
export function visitActions(
    v: RenderedVisitUs,
    to: { map: string | null; whatsapp?: string | null; phone: string | null },
    words: Pick<LookWords, "directions" | "whatsapp" | "call">,
): { kind: "map" | "whatsapp" | "call"; href: string; label: string }[] {
    return [
        ...(to.map
            ? [
                  {
                      kind: "map" as const,
                      href: to.map,
                      label: said(v.directionsLabel) ?? words.directions,
                  },
              ]
            : []),
        ...(to.whatsapp
            ? [
                  {
                      kind: "whatsapp" as const,
                      href: to.whatsapp,
                      label: said(v.whatsappLabel) ?? words.whatsapp,
                  },
              ]
            : []),
        ...(to.phone
            ? [
                  {
                      kind: "call" as const,
                      href: `tel:${to.phone}`,
                      label: said(v.callLabel) ?? words.call(to.phone),
                  },
              ]
            : []),
    ];
}

/**
 * The place a Visit section draws: the read's state, and from it the
 * address, its map link, today's weekday, the hours and a phone. One for
 * every look that draws its own Visit.
 */
export function useVisitPlace({
    content,
    siteId,
    apiUrl,
    visit,
    now,
    reach,
}: LookVisitProps) {
    const v = content as RenderedVisitUs;
    const { state } = usePublicVisit({
        siteId,
        storeId: v.storeId ?? null,
        apiUrl,
        given: visit,
    });
    const place = state.kind === "ready" ? state.visit : null;
    const today = place
        ? weekdayIn(now ?? new Date(), place.timezone)
        : undefined;
    const address = place?.address ?? null;
    const map = address
        ? `https://maps.google.com/?q=${encodeURIComponent(address)}`
        : null;
    const phone = reach?.phone ?? place?.phone ?? null;
    const hours = v.showHours === false ? null : (place?.hours ?? null);
    return { v, state, place, today, address, map, phone, hours };
}

export function IronworksVisit(props: LookVisitProps) {
    const { content, reach, name } = props;
    const kit = useKit();
    const { v, state, place, today, address, map, phone, hours } =
        useVisitPlace(props);
    if (state.kind === "ready" && !place) return null;
    const title = said(v.title) ?? "Find us";
    return (
        <section
            className={cx(kit, "iw iw-pad iw-visit")}
            aria-label="Location and hours"
        >
            <div className={cx(kit, "iw-in")}>
                <div className={cx(kit, "iw-vgrid")}>
                    <div className={cx(kit, "iw-vside")}>
                        <Round content={content} />
                        <h2 className={cx(kit, "d iw-h2")}>
                            <StarText field="title" text={title} />
                        </h2>
                        {state.kind !== "ready" ? (
                            <p className={cx(kit, "iw-addr mk")} role="status">
                                {state.kind === "error"
                                    ? "We couldn't load the address right now."
                                    : state.kind === "idle"
                                      ? "Your address and opening hours show here on your live site."
                                      : "Loading the address…"}
                            </p>
                        ) : (
                            <p className={cx(kit, "iw-addr")}>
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
                                <caption className="lb">
                                    {kit.words.hoursCaption}
                                </caption>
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
                                                {LONG_DAY[d.day]}
                                                {d.day === today
                                                    ? kit.words.todayMark
                                                    : ""}
                                            </td>
                                            <td>{hoursWords(d)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : null}
                        {map || reach?.whatsapp || phone ? (
                            <div className={cx(kit, "iw-vgo")}>
                                {map ? (
                                    <a
                                        href={map}
                                        target="_blank"
                                        rel="noopener"
                                        className={cx(kit, "iw-btn iw-bo")}
                                    >
                                        <Pin />
                                        {said(v.directionsLabel) ??
                                            kit.words.directions}
                                    </a>
                                ) : null}
                                {reach?.whatsapp ? (
                                    <a
                                        href={reach.whatsapp}
                                        target="_blank"
                                        rel="noopener"
                                        className={cx(kit, "iw-btn iw-bo")}
                                    >
                                        <Chat />
                                        {said(v.whatsappLabel) ??
                                            kit.words.whatsapp}
                                    </a>
                                ) : null}
                                {phone ? (
                                    <a
                                        href={`tel:${phone}`}
                                        className={cx(kit, "iw-btn iw-bo")}
                                    >
                                        <Phone />
                                        {said(v.callLabel) ??
                                            kit.words.call(phone)}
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
                            className={cx(kit, "iw-tile iw-map")}
                        >
                            <span className={cx(kit, "iw-road1")} />
                            <span className={cx(kit, "iw-road2")} />
                            <span className={cx(kit, "iw-pin")}>
                                <span>
                                    <Pin size={28} width={2.4} />
                                </span>
                                {name ? (
                                    <span className="lb">
                                        {kit.words.mapName(name)}
                                    </span>
                                ) : null}
                            </span>
                            <span className={cx(kit, "iw-go")}>
                                {kit.words.openMap}
                            </span>
                        </a>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

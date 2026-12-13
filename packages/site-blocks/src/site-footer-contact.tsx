import type { ChromeWords, LookId, SocialNetwork } from "@saroh/block-contract";
import { mapLinkOrNull } from "@saroh/block-contract";
import type { ReactNode } from "react";

import { OpenLine } from "./blocks/visit-us-map";
import type { OpeningHoursDay } from "./lib/opening-hours";
import { FALLBACK_TIME_ZONE, weekSummary } from "./lib/opening-hours";
import { phoneText } from "./lib/phone";
import { isSocialLink } from "./lib/public-contact";
import { CHROME_WORD_DEFAULTS } from "./look-chrome";
import { LookIcon } from "./look-icons";
import { reachOf } from "./reach-links";
import { FooterHours } from "./site-footer-hours";
import { SocialLinkRow } from "./social-icons";

/**
 * How to reach the business, at the foot of every page (UX-038, DEC-101,
 * DEC-128): its public phone, its contact email, where customers come and
 * its social links. Every value is the business's own, set in Settings and
 * read live, so a change shows without a publish.
 */
export interface SiteContact {
    phone: string | null;
    /**
     * One address line, from before the site could list places. Drawn only
     * while `places` isn't given.
     */
    address: string | null;
    email?: string | null;
    /** Where customers come (DEC-128): one place, or each by name. */
    places?: readonly SiteContactPlace[];
    /** The business's social links, each a network's own address. */
    social?: readonly { network: SocialNetwork; url: string }[];
    /**
     * The business's zone (DEC-033), for marking today in each place's
     * week. Absent reads as India, as everywhere a day is worked out.
     */
    timeZone?: string | null;
}

export interface SiteContactPlace {
    /** The location's name; said only when there is more than one place. */
    name: string | null;
    /** Lines joined by "\n". */
    address: string;
    hours?: readonly OpeningHoursDay[] | null;
    /**
     * The place on Google Maps, which "Get directions" opens. Without one
     * directions are a search for the address.
     */
    mapUrl?: string | null;
}

/**
 * A link in the footer, in the footer's own colours. Underlined, so it
 * reads as a link without leaning on a colour; the line thickens under the
 * pointer and the ring is the footer's own text colour, which the palette
 * holds to 4.5:1 on the footer.
 */
export const FOOTER_LINK =
    "focus-visible:ring-site-footer-fg rounded-sm underline decoration-1 underline-offset-[3px] transition-[text-decoration-color,opacity] duration-150 [transition-timing-function:cubic-bezier(0.2,0.8,0.2,1)] hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-site-footer-bg active:opacity-70";

/**
 * A link someone taps: a full 44px target on a touch pointer, and on any
 * pointer at phone width (U8: the critique measured 17-21px rows).
 */
const TAP_LINK = `${FOOTER_LINK} coarse:min-h-11 max-[699px]:min-h-11 inline-flex items-center`;

/**
 * A column's heading: sentence case in the body face, 16px, 600, in the
 * footer's own text colour; never tracked capitals (DEC-295, Q14).
 */
const COLUMN_HEADING =
    "font-site-body m-0 mb-3 text-[16px] font-semibold leading-snug";

/**
 * The same parts under a look (DEC-172, U5): every link a 44px row on
 * every pointer, not only a touch one, and the headings in the footer's
 * quieter colour (`--site-footer-muted`, held to 4.5:1 by the publisher),
 * as the fixed boards draw them.
 */
export const LOOK_FOOTER_LINK = `${FOOTER_LINK} inline-flex min-h-11 min-w-11 items-center`;
const LOOK_MENU_LINK =
    "focus-visible:ring-site-footer-fg inline-flex min-h-11 min-w-11 items-center rounded-sm underline decoration-transparent decoration-1 underline-offset-[3px] transition-[text-decoration-color,opacity] duration-150 [transition-timing-function:cubic-bezier(0.2,0.8,0.2,1)] hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-site-footer-bg active:opacity-70 aria-[current=page]:font-bold aria-[current=page]:decoration-current";
/**
 * Each look's column heading: sentence case, 16px, in the footer's own
 * text colour (DEC-295, Q14); Live's bold.
 */
const LOOK_COLUMN_HEADING: Record<LookId, string> = {
    quiet: "font-site-body text-site-footer-fg m-0 pb-1.5 text-[16px] font-semibold leading-snug",
    folio: "font-site-body text-site-footer-fg m-0 mb-1.5 text-[16px] font-semibold leading-snug",
    live: "font-site-body text-site-footer-fg m-0 mb-1.5 text-[16px] font-bold leading-snug",
};

/** Live's links are bold and always underlined (board VB `.lnk`). */
const LIVE_LINK = "font-bold decoration-[1.5px]";

/**
 * Each look's facts as columns: Quiet three-up, centred, at most 1000px;
 * Folio the name block first at 2fr beside 1fr columns, two-up on a phone;
 * Live 760px beside its name. Columns past the board's flow on in a row.
 */
const LOOK_COLUMNS: Record<LookId, string> = {
    quiet: "mx-auto grid max-w-[1000px] grid-cols-1 justify-items-center gap-9 text-center text-[15px] leading-[1.55] min-[700px]:auto-cols-fr min-[700px]:grid-flow-col min-[700px]:gap-12 [&_dl]:mx-auto [&_dl]:text-left [&_ul]:justify-items-center",
    folio: "grid grid-cols-2 gap-x-5 gap-y-8 text-left text-[14.5px] leading-normal min-[700px]:auto-cols-fr min-[700px]:grid-flow-col min-[700px]:grid-cols-[2fr] min-[700px]:gap-12",
    live: "grid grid-cols-1 gap-8 text-left text-[14.5px] leading-normal min-[700px]:w-[760px] min-[700px]:max-w-full min-[700px]:auto-cols-fr min-[700px]:grid-flow-col min-[700px]:gap-5",
};

/** A look's footer link and heading classes, for a column of its own. */
export function lookFooterClasses(look: LookId) {
    return {
        heading: LOOK_COLUMN_HEADING[look],
        link:
            look === "live"
                ? `${LOOK_MENU_LINK} ${LIVE_LINK} decoration-current`
                : LOOK_MENU_LINK,
    };
}

/**
 * A chosen footer layout's column heading (`band`, `line`, `address`; the
 * FTT chrome boards): sentence case in the body face, 16px, 600. No
 * tracked capitals (hallmark floor).
 */
export const CHOSEN_FOOTER_HEADING =
    "font-site-body text-site-footer-fg m-0 mb-2 text-[16px] font-semibold leading-snug";

/**
 * The `columns` footer's links (board FTT-Chrome F): the footer's text,
 * 600, underlined, a 44px row, a mark before the words where it has one.
 */
const BOARD_LINK = `${FOOTER_LINK} inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-[5px]`;

/**
 * The `columns` footer's grid (board FTT-Chrome F): the name block, then
 * Today, Visit, Talk and Your account, five across on a desk (1.4 to 1),
 * two on a tablet, stacked on a phone.
 */
export const BOARD_COLUMNS =
    "grid grid-cols-1 gap-x-10 gap-y-7 text-left text-[15px] leading-normal sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))]";

/**
 * The week as one line in the footer (the FTT chrome boards' "Open until
 * 8 pm", then the days): open now read in the browser, the week's summary
 * drawn on the server. In the footer's own colours.
 */
export function FooterTodayLine({
    week,
    timeZone,
    now,
}: {
    week: readonly OpeningHoursDay[];
    timeZone?: string | null;
    now?: Date;
}) {
    const summary = weekSummary(week);
    return (
        <div
            data-site-hours=""
            className="grid gap-1 [--site-fg:var(--site-footer-fg)]"
        >
            <OpenLine
                week={[...week]}
                timeZone={
                    timeZone?.trim() ? timeZone.trim() : FALLBACK_TIME_ZONE
                }
                now={now}
                closedDates={[]}
                todayHours={null}
            />
            {summary ? (
                <p className="text-site-footer-muted m-0 text-[15px]">
                    {summary}
                </p>
            ) : null}
        </div>
    );
}

/** The label over a place's week, one step quieter than a column heading. */
const HOURS_LABEL =
    "font-site-body m-0 mb-1.5 text-[15px] font-semibold leading-snug";

/** A trimmed string, or null when there is nothing in it. */
function nonBlank(value: string | null | undefined): string | null {
    const trimmed = value?.trim() ?? "";
    return trimmed === "" ? null : trimmed;
}

/** An address's lines, trimmed, with the empty ones gone. */
function addressLines(address: string): string[] {
    return address
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
}

/** An address on one line: its lines trimmed and joined with commas. */
function oneLine(address: string): string {
    return addressLines(address).join(", ");
}

/** A maps search for an address: where "Get directions" opens. */
export function addressDirectionsHref(address: string): string {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        oneLine(address),
    )}`;
}

/** The parts of a contact that have something in them. */
export function shownContact(contact: SiteContact | null | undefined) {
    const places = (contact?.places ?? []).flatMap((place) => {
        const address = nonBlank(place.address);
        return address ? [{ ...place, address }] : [];
    });
    return {
        phone: nonBlank(contact?.phone),
        email: nonBlank(contact?.email),
        places,
        // The one line from before places, only where no place is listed.
        address: contact?.places ? null : nonBlank(contact?.address),
        // Re-checked here: a link that isn't a network's own address is
        // never drawn, whoever passed it.
        social: (contact?.social ?? []).filter(isSocialLink),
    };
}

/** Whether the footer has any fact to lay out in columns. */
export function hasFooterFacts(
    contact: SiteContact | null | undefined,
): boolean {
    const { phone, email, places, address, social } = shownContact(contact);
    return (
        phone !== null ||
        email !== null ||
        address !== null ||
        places.length > 0 ||
        social.length > 0
    );
}

/**
 * The footer's facts, in columns: the answers someone scrolls to the
 * bottom for (U8, the 17 Nov critique and board TPSystem): the hours, with
 * today marked in the browser; where to visit, with directions; and how to
 * talk (phone, WhatsApp, email, social links). Never the header's menu
 * again: the header and its menu already list every page.
 *
 * Draws nothing at all when nothing is set, and never a heading with
 * nothing under it: a column exists only for facts the business has given.
 * On a phone the columns stack, in the order someone looks for them.
 *
 * - One place: "Hours" (its week) and "Visit" (its address and
 *   directions). Several are each a column under their own name, with
 *   their week inside.
 * - The address is an `<address>`, its lines kept. Directions open the
 *   place's own Google Maps link when the merchant gave it one, else a
 *   search for the address.
 * - The phone is a `tel:` link in E.164, written the way it is read; the
 *   email a `mailto:`; WhatsApp the business's own `wa.me` link, said in
 *   words, so it is not repeated among the icons.
 * - Social links are icons in the footer's own colour.
 * - The column says "Hours", never "Today": a page may be kept and served
 *   tomorrow, so the cached HTML carries the week and the browser marks
 *   today (R18).
 */
export function FooterContact({
    contact,
    now,
    look,
    leading = null,
    trailing = null,
    words,
    headingClassName,
    oneLineHours = false,
    board = false,
}: {
    /**
     * The `columns` footer (board FTT-Chrome F, DEC-295): sentence-case
     * headings, today as one line, the address muted, and Directions,
     * Call, WhatsApp and Email us as words with their marks. The leading
     * column (the name block) comes first, in one grid with the rest.
     */
    board?: boolean;
    /** A chosen layout's column headings (`CHOSEN_FOOTER_HEADING`). */
    headingClassName?: string;
    /** The week as one line (`FooterTodayLine`), not a table. */
    oneLineHours?: boolean;
    contact: SiteContact | null | undefined;
    /**
     * The merchant's words for the headings and links (`chrome.words`:
     * `hours`, `visit`, `talk`, `directions`, `call`, `whatsapp`); absent,
     * today's.
     */
    words?: ChromeWords;
    /** The moment today is marked for. Fixtures and tests pin it. */
    now?: Date;
    /**
     * A look's footer (U5): 44px rows on every pointer, quieter headings,
     * and Quiet's centred columns. Absent is Classic, unchanged.
     */
    look?: LookId;
    /** A first column before the places (Folio's name block); it orders
     * itself first. */
    leading?: ReactNode;
    /** One more column after the ways to talk (a look's "Your account"). */
    trailing?: ReactNode;
}) {
    const { phone, email, places, address, social } = shownContact(contact);
    if (!hasFooterFacts(contact)) return null;
    const heading = board
        ? `${CHOSEN_FOOTER_HEADING} mb-3`
        : (headingClassName ??
          (look ? LOOK_COLUMN_HEADING[look] : COLUMN_HEADING));
    const tap = board
        ? BOARD_LINK
        : look
          ? look === "live"
              ? `${LOOK_FOOTER_LINK} ${LIVE_LINK}`
              : LOOK_FOOTER_LINK
          : TAP_LINK;
    const oneLine_ = oneLineHours || board;
    const centred = look === "quiet" && !board;
    const hoursLabel =
        (board ? CHOSEN_FOOTER_HEADING : headingClassName) ??
        (look ? `${HOURS_LABEL} text-site-footer-muted` : HOURS_LABEL);

    const whatsapp = reachOf({ phone, email, social }).whatsapp;
    // Said in words under "Talk", so not again as an icon.
    const icons = whatsapp
        ? social.filter((link) => link.network !== "whatsapp")
        : social;
    const several = places.length > 1;
    // A way to reach the business in words, as against the icons.
    const direct = phone ?? whatsapp ?? email;
    const inTouch = direct !== null || icons.length > 0;
    // One place: its week is a column of its own, ahead of the address.
    const only = several ? null : (places[0] ?? null);
    // As `hoursRows`: a week with no open day is no week.
    const week = only?.hours?.some((day) => !day.closed) ? only.hours : null;

    const directions = (place: (typeof places)[number]) => (
        <a
            href={
                // Re-checked: only Google's own map pages are ever a link.
                mapLinkOrNull(place.mapUrl) ??
                addressDirectionsHref(place.address)
            }
            target="_blank"
            rel="noopener noreferrer"
            className={board ? tap : `${tap} mt-1.5`}
        >
            {board ? <LookIcon name="pin" size={18} /> : null}
            {words?.directions ??
                (board ? "Directions" : CHROME_WORD_DEFAULTS.directions)}
        </a>
    );

    return (
        <div
            data-site-contact=""
            className={
                board
                    ? BOARD_COLUMNS
                    : look
                      ? LOOK_COLUMNS[look]
                      : "grid grid-cols-1 gap-x-10 gap-y-9 text-left text-[14.5px] leading-relaxed sm:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]"
            }
        >
            {week && oneLine_ ? (
                <section data-site-footer-hours="">
                    <h2 className={heading}>
                        {words?.hours ?? CHROME_WORD_DEFAULTS.hours}
                    </h2>
                    <FooterTodayLine
                        week={week}
                        timeZone={contact?.timeZone}
                        now={now}
                    />
                </section>
            ) : week ? (
                <section data-site-footer-hours="">
                    <FooterHours
                        hours={week}
                        timeZone={contact?.timeZone}
                        now={now}
                        label={words?.hours ?? CHROME_WORD_DEFAULTS.hours}
                        labelAs="h2"
                        labelClassName={heading}
                        flush
                    />
                </section>
            ) : null}
            {only ? (
                <section>
                    <h2 className={heading}>
                        {words?.visit ?? CHROME_WORD_DEFAULTS.visit}
                    </h2>
                    <address
                        className={
                            board
                                ? "text-site-footer-muted not-italic"
                                : "whitespace-pre-line not-italic"
                        }
                    >
                        {board
                            ? oneLine(only.address)
                            : addressLines(only.address).join("\n")}
                    </address>
                    {directions(only)}
                </section>
            ) : null}
            {several
                ? places.map((place, i) => (
                      <section
                          key={`${place.name ?? ""}|${place.address}|${i}`}
                      >
                          <h2 className={heading}>
                              {nonBlank(place.name) ??
                                  words?.visit ??
                                  CHROME_WORD_DEFAULTS.visit}
                          </h2>
                          <address className="whitespace-pre-line not-italic">
                              {addressLines(place.address).join("\n")}
                          </address>
                          {directions(place)}
                          <FooterHours
                              hours={place.hours ?? null}
                              timeZone={contact?.timeZone}
                              now={now}
                              labelClassName={hoursLabel}
                          />
                      </section>
                  ))
                : null}
            {address ? (
                <section>
                    <h2 className={heading}>
                        {words?.visit ?? CHROME_WORD_DEFAULTS.visit}
                    </h2>
                    <address className="not-italic">{address}</address>
                </section>
            ) : null}
            {inTouch ? (
                <section>
                    <h2 className={heading}>
                        {words?.talk ?? CHROME_WORD_DEFAULTS.talk}
                    </h2>
                    {direct ? (
                        <ul
                            className={
                                board
                                    ? "m-0 -mt-2.5 grid list-none justify-items-start p-0"
                                    : "m-0 grid list-none justify-items-start gap-1 p-0"
                            }
                        >
                            {phone ? (
                                <li>
                                    <a
                                        href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                                        className={tap}
                                    >
                                        {board ? (
                                            // "Call" as a word (board F); the
                                            // number for a screen reader.
                                            <>
                                                <LookIcon
                                                    name="call"
                                                    size={18}
                                                />
                                                {words?.call ??
                                                    CHROME_WORD_DEFAULTS.call}
                                                <span className="sr-only">
                                                    {` ${phoneText(phone)}`}
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                {/* "+91 98450 12345", as Visit us
                                            writes it (DEC-053, #874). */}
                                                {`${words?.call ?? CHROME_WORD_DEFAULTS.call} `}
                                                {phoneText(phone)}
                                            </>
                                        )}
                                    </a>
                                </li>
                            ) : null}
                            {whatsapp ? (
                                <li>
                                    <a
                                        href={whatsapp}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={tap}
                                    >
                                        {board ? (
                                            <LookIcon name="chat" size={18} />
                                        ) : null}
                                        {words?.whatsapp ??
                                            (board
                                                ? CHROME_WORD_DEFAULTS.whatsapp
                                                : "Message on WhatsApp")}
                                    </a>
                                </li>
                            ) : null}
                            {email ? (
                                <li>
                                    <a
                                        href={`mailto:${email}`}
                                        className={`${tap} [overflow-wrap:anywhere]`}
                                    >
                                        {board ? (
                                            <>
                                                <LookIcon
                                                    name="mail"
                                                    size={18}
                                                />
                                                {words?.email ??
                                                    CHROME_WORD_DEFAULTS.email}
                                                <span className="sr-only">
                                                    {` ${email}`}
                                                </span>
                                            </>
                                        ) : (
                                            email
                                        )}
                                    </a>
                                </li>
                            ) : null}
                        </ul>
                    ) : null}
                    <SocialLinkRow
                        links={icons}
                        ring="focus-visible:ring-site-footer-fg"
                        // The icons' own 44px boxes line up with the text
                        // above by their marks, not their edges.
                        className={`${centred ? "justify-center" : "-ml-3 justify-start"} ${direct ? "mt-2" : ""}`}
                    />
                </section>
            ) : null}
            {trailing}
            {/* Last in the tree, so Classic's ids don't move; first on screen. */}
            {leading && board ? (
                <div className="order-first sm:col-span-2 lg:col-span-1">
                    {leading}
                </div>
            ) : (
                leading
            )}
        </div>
    );
}

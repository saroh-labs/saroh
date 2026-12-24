import type {
    ChromeAnnouncement,
    ChromeHeader,
    ChromeWords,
    GymLookId,
    LookId,
} from "@saroh/block-contract";
import Link from "next/link";
import type { ReactNode } from "react";

import { siteImage } from "./lib/site-image";
import type { SiteSession } from "./look-chrome";
import { withVisitUs } from "./look-chrome";
import { LookActionLink, LookNavRow } from "./look-header-parts";
import type { LookMenuFacts } from "./look-menu";
import { LookMenu } from "./look-menu";
import { LOOK_RING } from "./look-ring";
import { Wordmark, wordmarkTown } from "./look-wordmark";
import { LOOK_CHROME } from "./looks/chrome";
import { reachOf } from "./reach-links";
import type { SiteContact } from "./site-footer-contact";
import { hasFooterFacts, shownContact } from "./site-footer-contact";
import type { SiteHeaderAction, SiteNavItem } from "./site-header-menu";
import { PhonePageRow } from "./site-header-menu";
import { underBasePath } from "./site-menu";

/**
 * The site's header under a look (DEC-172, plan U5, #1092), as the fixed
 * boards draw it (VAHeader, VDHeader, VBHeader and the 01 Home boards,
 * desk and phone):
 *
 * - **Folio**: the name on the left in the display face, the menu centred,
 *   Sign in and an outline Book on the right, an ink hairline under it all.
 *   On a phone, the name and the menu button, and under them the first
 *   three pages (U8).
 * - **Quiet**: the menu on the left, the name centred, Sign in and an
 *   outline Book (a pill) on the right, no rule. On a phone, the menu
 *   button first, the name centred, Book on the right.
 * - **Live**: the name, the menu as pills in a white band, Sign in and Book
 *   as outline pills. On a phone, the name, Sign in and the menu button;
 *   the dock carries Book.
 *
 * Every look's header holds the bag (with its count) wherever the site
 * takes orders, "Visit us" in its menu, and a main button that is an
 * outline until the page's own has scrolled away (`look-header-parts`).
 * On a phone it scrolls away with the page, so the Book bar or the dock is
 * the one fixed bar; from 700px up it stays at the top.
 *
 * Every control is at least 44px on every pointer: the bag and the account
 * entry are the site's own (`ShopBag`, `AccountEntry`), held to it here.
 */

/** The bag's and the account's own controls, held to 44px under a look. */
const SLOT =
    "contents [&_a]:min-h-11 [&_a]:min-w-11 [&_button]:min-h-11 [&_button]:min-w-11";

const HEADER: Record<
    LookId,
    { header: string; row: string; name: string; actions: string }
> = {
    folio: {
        header: "border-site-border border-b",
        row: "grid-cols-[minmax(0,1fr)_auto] gap-2 py-2.5 pl-5 pr-3 min-[700px]:grid-cols-[auto_minmax(0,1fr)_auto] min-[700px]:gap-8 min-[700px]:px-[var(--site-page-margin)] min-[700px]:py-5",
        name: "text-[22px] font-light tracking-[-0.015em] min-[700px]:text-[26px]",
        actions: "gap-1 min-[700px]:gap-[18px]",
    },
    quiet: {
        // On a phone the name takes the room between the menu and the
        // button and cuts with "…", so a long name never runs under Book.
        header: "",
        row: "grid-cols-[auto_minmax(0,1fr)_auto] gap-1 py-2.5 pl-3 pr-4 min-[700px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[700px]:gap-8 min-[700px]:px-[var(--site-page-margin)] min-[700px]:py-[22px]",
        name: "justify-center text-2xl font-medium tracking-[0.01em] min-[700px]:text-[30px]",
        actions: "gap-0.5 min-[700px]:gap-[22px]",
    },
    live: {
        header: "",
        row: "grid-cols-[minmax(0,1fr)_auto] gap-2.5 px-4 py-2.5 min-[700px]:min-h-[84px] min-[700px]:grid-cols-[auto_minmax(0,1fr)_auto] min-[700px]:gap-6 min-[700px]:px-[var(--site-page-margin)]",
        name: "text-2xl font-extrabold leading-none tracking-[-0.035em] [font-stretch:80%] min-[700px]:text-[28px]",
        actions: "gap-1.5 min-[700px]:gap-3",
    },
};

/**
 * The row per header layout (KTD-6, the FTT chrome boards), when the owner
 * picked one: `split` is Folio's row, `centred` Quiet's, `minimal` the name
 * and the menu button on the left with the actions on the right at every
 * width. The name keeps the look's own type. No layout: the look's row.
 */
const LAYOUT_ROW: Record<"split" | "centred" | "minimal", string> = {
    split: HEADER.folio.row,
    centred: HEADER.quiet.row,
    minimal:
        "grid-cols-[minmax(0,1fr)_auto] gap-2 py-2.5 pl-3 pr-3 min-[700px]:gap-8 min-[700px]:px-[var(--site-page-margin)] min-[700px]:py-5",
};

/**
 * `overPhoto` (KTD-6): over a page that opens with a full-bleed hero
 * (`data-site-first-hero`, `section-renderer.tsx`) the header lies on the
 * photo, taking no room (the hero leaves it), on a band of the page's ink
 * fading down; over any other page none of this applies and it is `split`.
 * The page's ink is kept as `--site-photo-ink` before the row swaps its
 * ink for the paper, so the words read on any photo. Literal strings, so
 * Tailwind finds them; joined, not merged (see `site-chrome.tsx`).
 */
const OVER_PHOTO_HEADER = [
    "[--site-photo-ink:var(--site-fg)]",
    "[body:has([data-site-first-hero])_&]:absolute",
    "[body:has([data-site-first-hero])_&]:inset-x-0",
    "[body:has([data-site-first-hero])_&]:top-0",
    "[body:has([data-site-first-hero])_&]:border-transparent",
    "[body:has([data-site-first-hero])_&]:bg-transparent",
    "[body:has([data-site-first-hero])_&]:bg-gradient-to-b",
    "[body:has([data-site-first-hero])_&]:from-site-fg/75",
    "[body:has([data-site-first-hero])_&]:to-transparent",
].join(" ");
const OVER_PHOTO_ROW = [
    "[body:has([data-site-first-hero])_&]:[--site-fg:var(--site-bg)]",
    "[body:has([data-site-first-hero])_&]:[--site-body:var(--site-bg)]",
    "[body:has([data-site-first-hero])_&]:[--site-border:var(--site-bg)]",
    "[body:has([data-site-first-hero])_&]:[--site-rule:var(--site-bg)]",
    "[body:has([data-site-first-hero])_&]:[--site-surface:var(--site-photo-ink)]",
    "[body:has([data-site-first-hero])_&]:[--site-accent-soft:var(--site-photo-ink)]",
].join(" ");

/**
 * The owner's one line over the header (`announcement`, KTD-6): their
 * words as plain text in the accent's band, and their link after it. No
 * words, no strip.
 */
function AnnouncementStrip({
    note,
    basePath,
}: {
    note: ChromeAnnouncement;
    basePath: string;
}) {
    const text = note.text.trim();
    if (text === "") return null;
    return (
        <div
            data-site-announcement=""
            className="bg-site-accent text-site-accent-fg font-site-body px-5 py-1.5 text-center text-[15px] font-medium leading-snug min-[700px]:px-10"
        >
            <p className="max-w-site-content mx-auto my-0 flex flex-wrap items-center justify-center gap-x-2">
                <span className="py-2">{text}</span>
                {note.link ? (
                    <Link
                        href={underBasePath(basePath, note.link.href)}
                        className="focus-visible:ring-site-accent-fg inline-flex min-h-11 cursor-pointer items-center rounded-sm underline decoration-1 underline-offset-[3px] hover:decoration-2 focus-visible:outline-none focus-visible:ring-2"
                    >
                        {note.link.label}
                    </Link>
                ) : null}
            </p>
        </div>
    );
}

/** The facts the phone menu says, from the footer's contact. */
export function lookMenuFacts(
    contact: SiteContact | null | undefined,
): LookMenuFacts | null {
    if (!contact) return null;
    const shown = shownContact(contact);
    const place = shown.places.at(0) ?? null;
    const address = place
        ? place.address
              .split("\n")
              .map((line) => line.trim())
              .filter(Boolean)
              .join(", ")
        : shown.address;
    const whatsapp = reachOf({
        phone: shown.phone,
        email: shown.email,
        social: shown.social,
    }).whatsapp;
    if (!address && !shown.phone && !whatsapp) return null;
    return {
        address: address ?? null,
        hours: place?.hours ?? null,
        timeZone: contact.timeZone ?? null,
        phone: shown.phone,
        whatsapp,
    };
}

export function LookHeader({
    look,
    name,
    items,
    homeHref,
    action,
    logo,
    bag,
    account,
    contact,
    session,
    basePath,
    layout,
    announcement,
    words,
    dress,
}: {
    look: LookId;
    /**
     * The gym look the site is dressed in (DEC-317): its name as the
     * board's mark, and its main button filled from the first paint.
     */
    dress?: GymLookId;
    /** The merchant's words for the chrome (`chrome.words`); absent, today's. */
    words?: ChromeWords;
    /**
     * The owner's header layout (KTD-6); absent is the look's own header,
     * unchanged. With one, a phone shows the name, the bag and the menu
     * only: the main action is the one sticky bar's (`sticky-actions`).
     */
    layout?: ChromeHeader;
    /** The strip's words, drawn when `layout` is `announcement`. */
    announcement?: ChromeAnnouncement;
    name: string;
    /** The menu less the main action's page, each address prefixed. */
    items: SiteNavItem[];
    homeHref: string;
    action: SiteHeaderAction | null;
    logo: string | null;
    bag?: ReactNode;
    account?: ReactNode;
    contact?: SiteContact | null;
    session?: SiteSession | null;
    basePath: string;
}) {
    const style = HEADER[look];
    // The name in the middle and the menu first: Quiet's, or `centred`.
    const centred = layout ? layout === "centred" : look === "quiet";
    const minimal = layout === "minimal";
    const over = layout === "overPhoto";
    const row = layout
        ? LAYOUT_ROW[centred ? "centred" : minimal ? "minimal" : "split"]
        : style.row;
    const rule = layout
        ? centred
            ? ""
            : "border-site-border border-b"
        : style.header;
    // "Visit us" opens the footer's facts, on every page that has some.
    const withVisit = withVisitUs(
        items,
        hasFooterFacts(contact),
        words?.visitUs,
    );
    const facts = lookMenuFacts(contact);
    // The town after the name's line, where the look's board has it.
    const town = wordmarkTown(dress, contact);
    const menu = (
        <LookMenu
            look={look}
            name={name}
            homeHref={homeHref}
            items={withVisit}
            action={action}
            facts={facts}
            session={session ?? null}
            basePath={basePath}
            side={centred || minimal ? "start" : "end"}
            desk={minimal}
            words={words}
            dress={dress}
            town={town}
        />
    );
    const nameLink = (
        <Link
            href={homeHref}
            aria-label={`${name}, home`}
            title={name}
            className={`font-site-heading text-site-fg flex min-h-11 min-w-0 cursor-pointer items-center gap-2.5 [font-variant-numeric:lining-nums] ${style.name} ${LOOK_RING}`}
        >
            {logo ? (
                // The name beside it says whose it is. Remote media from any
                // tenant origin: a plain <img>, as every block's.
                <img
                    src={logo}
                    alt=""
                    width={32}
                    height={32}
                    {...siteImage("above", { src: logo, sizes: "120px" })}
                    data-site-logo=""
                    className="rounded-site-s h-8 w-auto max-w-[7.5rem] shrink-0 object-contain"
                />
            ) : null}
            <span className="truncate">
                <Wordmark name={name} dress={dress} town={town} />
            </span>
        </Link>
    );
    // A gym look's own header, as its board draws it (DEC-317).
    const OwnHeader = dress ? LOOK_CHROME[dress]?.Header : undefined;
    if (OwnHeader) {
        return (
            <OwnHeader
                name={name}
                homeHref={homeHref}
                items={withVisit}
                action={action}
                logo={logo}
                bag={bag}
                account={account}
                menu={menu}
                basePath={basePath}
                words={words}
                town={town}
            />
        );
    }
    const actions = (
        <div
            className={`flex min-w-0 items-center justify-end ${style.actions}`}
        >
            {bag ? <span className={SLOT}>{bag}</span> : null}
            {account && !minimal ? (
                <span
                    {...(dress ? { "data-site-header-account": "" } : {})}
                    // Folio and Quiet keep Sign in in the phone menu, as
                    // their boards draw it; Live keeps it in the row.
                    className={`${SLOT} ${look === "live" ? "" : "max-[699px]:[&>*]:hidden"}`}
                >
                    {account}
                </span>
            ) : null}
            {action ? (
                <LookActionLink
                    action={action}
                    look={look}
                    basePath={basePath}
                    phone={!layout}
                    // The announcement and minimal layouts' one main
                    // button is filled (FTT-Chrome C, D).
                    filled={
                        layout === "announcement" ||
                        minimal ||
                        dress !== undefined
                    }
                />
            ) : null}
            {centred || minimal ? null : menu}
        </div>
    );

    const header = (
        <header
            data-site-header=""
            data-site-look-header={look}
            data-site-header-layout={layout}
            className={`bg-site-bg font-site-body relative z-30 min-[700px]:sticky min-[700px]:top-0 ${rule}${over ? ` ${OVER_PHOTO_HEADER}` : ""}`}
        >
            <div
                className={`max-w-site-content mx-auto grid items-center ${row}${over ? ` ${OVER_PHOTO_ROW}` : ""}`}
            >
                {minimal ? (
                    <>
                        <div className="flex min-w-0 items-center gap-1">
                            {menu}
                            {nameLink}
                        </div>
                        {actions}
                    </>
                ) : centred ? (
                    <>
                        <div className="flex min-w-0 items-center">
                            {menu}
                            <LookNavRow
                                items={withVisit}
                                look={look}
                                start={layout === "centred"}
                                big={layout !== undefined}
                            />
                        </div>
                        {nameLink}
                        {actions}
                    </>
                ) : (
                    <>
                        {nameLink}
                        <LookNavRow
                            items={withVisit}
                            look={look}
                            big={layout !== undefined}
                        />
                        {actions}
                    </>
                )}
            </div>
            {/* Live's dock carries its pages on a phone; a chosen layout
                keeps them in the menu (the boards' one-row phone header). */}
            {look === "live" || layout ? null : (
                <PhonePageRow
                    items={withVisit}
                    className="-mt-1 px-5 pb-1 min-[700px]:hidden"
                />
            )}
        </header>
    );
    if (layout !== "announcement" || !announcement) return header;
    return (
        <>
            <AnnouncementStrip note={announcement} basePath={basePath} />
            {header}
        </>
    );
}

import type {
    ChromeFooter,
    ChromeWords,
    GymLookId,
    LookId,
} from "@saroh/block-contract";
import { mapLinkOrNull } from "@saroh/block-contract";
import Link from "next/link";
import type { ReactNode } from "react";

import { CookieChoicesButton } from "./consent-banner";
import { FooterSessionLinks } from "./footer-session-links";
import { phoneText } from "./lib/phone";
import type { SiteSession } from "./look-chrome";
import { CHROME_WORD_DEFAULTS, VISIT_US_ID } from "./look-chrome";
import { Wordmark } from "./look-wordmark";
import { reachOf } from "./reach-links";
import type { SiteContact } from "./site-footer-contact";
import {
    addressDirectionsHref,
    BOARD_COLUMNS,
    CHOSEN_FOOTER_HEADING,
    FOOTER_LINK,
    FooterContact,
    FooterTodayLine,
    hasFooterFacts,
    LOOK_FOOTER_LINK,
    lookFooterClasses,
    shownContact,
} from "./site-footer-contact";
import { SocialLinkRow } from "./social-icons";

/**
 * The foot of every page under a look (DEC-172, plan U5, #1092), as the
 * fixed 01 Home boards draw it, desk and phone:
 *
 * - **Folio**: the name large in the display face with the business's own
 *   line under it and an outline Book; then the facts in columns (Find us
 *   the hours, Visit with directions, Talk, Your account); then
 *   the closing row on a hairline.
 * - **Quiet**: the same, centred, in the warm footer band.
 * - **Live**: the name heavy and huge, the columns beside it on a desk.
 *
 * Every capability of Classic's footer stays: the places with directions
 * and their weeks, Call, the business's own WhatsApp chat link (DEC-172),
 * email and social links, the merchant's own words, "Sold by"
 * with the registered address, Cookie choices, and on Free "Made with
 * Saroh" with Report. What a look adds: the main action as an OUTLINE (the view's
 * filled button is the page's own, or the bar's), "Your account" read in
 * the browser so a cached page names no one (`footer-session-links.tsx`),
 * and every link a 44px row.
 *
 * The footer's facts carry `id="site-visit"`: the header's "Visit us"
 * lands here on every page.
 */

const LOOK: Record<
    LookId,
    {
        footer: string;
        lead: string;
        name: string;
        closing: string;
        rule: string;
        button: string;
    }
> = {
    // VA: the name block is the first of the columns (2fr), spanning both
    // columns on a phone.
    folio: {
        footer: "pt-14 pb-8 min-[700px]:pt-24 min-[700px]:pb-10",
        lead: "order-first col-span-full grid content-start justify-items-start gap-3 min-[700px]:col-span-1",
        name: "text-[44px] font-light leading-[0.95] tracking-[-0.035em] min-[700px]:text-[72px]",
        closing: "mt-10 min-[700px]:mt-[72px] justify-between",
        rule: "border-site-footer-fg/20",
        button: "px-[26px] font-semibold",
    },
    // VD: centred; the columns 72px under the name, the closing rule the
    // page's own hairline.
    quiet: {
        footer: "pt-[72px] pb-8 min-[700px]:pt-[120px] min-[700px]:pb-10",
        lead: "grid justify-items-center gap-5 pb-12 text-center min-[700px]:pb-[72px]",
        name: "text-[42px] font-normal leading-none min-[700px]:text-[64px] min-[700px]:font-light",
        closing:
            "mt-14 min-[700px]:mt-24 justify-center text-center min-[700px]:justify-between",
        rule: "border-site-border",
        button: "px-[30px] font-medium",
    },
    // VB: the name and its line on the left, the columns beside it; no
    // Book (the dock and the page carry it); room under for the dock.
    live: {
        footer: "mt-14 pt-10 pb-[120px] min-[700px]:mt-[88px] min-[700px]:pt-14 min-[700px]:pb-10",
        lead: "grid content-start justify-items-start gap-4 pb-10 min-[700px]:pb-0",
        name: "text-[64px] font-extrabold leading-[0.85] tracking-[-0.05em] [font-stretch:80%] min-[700px]:text-[96px]",
        closing: "mt-10 min-[700px]:mt-14 justify-between",
        rule: "border-site-footer-fg/15",
        button: "",
    },
};

/** The closing row's links and buttons, held to 44px rows. */
const CLOSING_TARGETS =
    "[&_a]:inline-flex [&_a]:min-h-11 [&_a]:min-w-11 [&_a]:items-center [&_button]:min-h-11 [&_button]:min-w-11";

export function LookFooter({
    look,
    name,
    line,
    block,
    contact,
    session,
    basePath,
    closing,
    cookieChoices,
    owner,
    layout,
    words,
    now,
    navigation = [],
    policies = [],
    action = null,
    dress,
}: {
    look: LookId;
    /** The gym look the site is dressed in (DEC-317): the name as its mark. */
    dress?: GymLookId;
    /** The site's main action in today's footer (`SiteFooter`). */
    action?: { label: string; href: string } | null;
    /** The site's policy pages, linked in the closing row (`footerPolicies`). */
    policies?: readonly { label: string; href: string }[];
    /**
     * The site's menu, each address prefixed: the `band`, `line` and
     * `address` footers list it (the FTT chrome boards). Absent, none.
     */
    navigation?: readonly { label: string; href: string }[];
    /** The merchant's words for the footer (`chrome.words`); absent, today's. */
    words?: ChromeWords;
    /**
     * The owner's footer layout (KTD-6, the FTT boards); absent and
     * `columns` are the look's own footer, unchanged. `address` with no
     * place to set large is `columns`.
     */
    layout?: ChromeFooter;
    /** The moment today is marked for. Fixtures and tests pin it. */
    now?: Date;
    name: string;
    /** The merchant's own line under the name, already as markup or text. */
    line: ReactNode;
    /** The merchant's own words when they are more than a line. */
    block: ReactNode;
    contact: SiteContact | null;
    session: SiteSession | null;
    basePath: string;
    /** "Made with Saroh" and Report on Free, as Classic's footer draws them. */
    closing: ReactNode;
    cookieChoices: boolean;
    /** "Sold by ‹legal name›" (DEC-121); null draws none. */
    owner: ReactNode;
}) {
    const style = LOOK[look];
    const classes = lookFooterClasses(look);
    const account = (
        <FooterSessionLinks
            session={session}
            basePath={basePath}
            headingClassName={
                layout && layout !== "columns"
                    ? CHOSEN_FOOTER_HEADING
                    : classes.heading
            }
            linkClassName={classes.link}
            {...(layout === "line" || layout === "address"
                ? {
                      listClassName: "m-0 flex list-none flex-wrap gap-x-5 p-0",
                  }
                : {})}
        />
    );
    const closingRow = (
        <>
            <div
                className={`${style.rule} text-site-footer-muted flex flex-wrap items-center gap-x-6 gap-y-1 border-t pt-5 text-[13px] ${style.closing} ${CLOSING_TARGETS}`}
            >
                <span className="flex flex-wrap items-center gap-x-5">
                    {closing}
                </span>
                {cookieChoices ? (
                    <CookieChoicesButton className="text-site-footer-fg" />
                ) : null}
            </div>
            {owner ? (
                <div
                    className={`text-site-footer-fg text-[13px] ${look === "quiet" ? "text-center" : ""} ${CLOSING_TARGETS}`}
                >
                    {owner}
                </div>
            ) : null}
        </>
    );
    const shown = shownContact(contact);
    const place = shown.places.at(0) ?? null;
    const chosen =
        layout === "address" && !place
            ? null
            : layout === "columns"
              ? null
              : (layout ?? null);
    if (chosen) {
        return (
            <footer
                data-site-footer=""
                data-site-look-footer={look}
                data-site-footer-layout={chosen}
                className={`bg-site-footer-bg text-site-footer-fg font-site-body w-full ${chosen === "line" ? "pb-8 pt-8 min-[700px]:pt-10" : style.footer}`}
            >
                <div className="max-w-site-content mx-auto px-5 min-[700px]:px-[var(--site-page-margin)]">
                    <ChosenFooter
                        layout={chosen}
                        look={look}
                        name={name}
                        line={line}
                        block={block}
                        contact={contact}
                        account={account}
                        now={now}
                        words={words}
                        navigation={navigation}
                    />
                    {closingRow}
                </div>
            </footer>
        );
    }
    // Absent and `columns` are today's footer, as board FTT-Chrome F draws
    // it for every look and Classic alike (DEC-295).
    return (
        <BoardFooter
            name={name}
            line={line}
            block={block}
            contact={contact}
            session={session}
            basePath={basePath}
            words={words}
            now={now}
            closing={closing}
            cookieChoices={cookieChoices}
            owner={owner}
            policies={policies}
            look={look}
            action={action}
            dress={dress}
        />
    );
}

/** An outline button in the footer's own colours: never a second filled one. */
const OUTLINE =
    "border-site-footer-fg text-site-footer-fg rounded-site focus-visible:ring-site-footer-fg focus-visible:ring-offset-site-footer-bg inline-flex min-h-11 cursor-pointer items-center justify-center whitespace-nowrap border bg-transparent px-5 text-[15px] font-medium transition-opacity duration-[var(--site-motion-base,140ms)] hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:opacity-70";

/** The address footer's one filled button: the footer's text colour. */
const FILLED =
    "bg-site-footer-fg text-site-footer-bg rounded-site focus-visible:ring-site-footer-fg focus-visible:ring-offset-site-footer-bg inline-flex min-h-11 cursor-pointer items-center justify-center whitespace-nowrap px-5 text-[15px] font-semibold transition-opacity duration-[var(--site-motion-base,140ms)] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:opacity-80";

/**
 * Directions to the first place, Call and the business's own WhatsApp
 * chat: what each chosen footer offers, each only when the business has
 * it. Every link is a 44px target.
 */
function ReachLinks({
    contact,
    className,
    directionsClassName = className,
    whatsapp: withWhatsapp = true,
    words,
}: {
    contact: SiteContact | null;
    className: string;
    /** Directions' own classes (the address footer's filled button). */
    directionsClassName?: string;
    /** WhatsApp in words; false where it is an icon instead. */
    whatsapp?: boolean;
    words?: ChromeWords;
}) {
    const shown = shownContact(contact);
    const place = shown.places.at(0) ?? null;
    const whatsappRead = reachOf({
        phone: shown.phone,
        email: shown.email,
        social: shown.social,
    }).whatsapp;
    const whatsapp = withWhatsapp ? whatsappRead : null;
    const directions = place
        ? (mapLinkOrNull(place.mapUrl) ?? addressDirectionsHref(place.address))
        : shown.address
          ? addressDirectionsHref(shown.address)
          : null;
    if (!directions && !shown.phone && !whatsapp) return null;
    return (
        <>
            {directions ? (
                <a
                    href={directions}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={directionsClassName}
                >
                    {words?.directions ?? CHROME_WORD_DEFAULTS.directions}
                </a>
            ) : null}
            {shown.phone ? (
                <a
                    href={`tel:${shown.phone.replace(/[^\d+]/g, "")}`}
                    className={className}
                    aria-label={
                        words?.call
                            ? `${words.call}: ${phoneText(shown.phone)}`
                            : `Call ${phoneText(shown.phone)}`
                    }
                >
                    {words?.call ?? CHROME_WORD_DEFAULTS.call}
                </a>
            ) : null}
            {whatsapp ? (
                <a
                    href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={className}
                >
                    {words?.whatsapp ?? CHROME_WORD_DEFAULTS.whatsapp}
                </a>
            ) : null}
        </>
    );
}

/**
 * The footer layouts an owner picks (KTD-6, FTT boards G, H and I). Each
 * keeps what every footer has: the merchant's own words, the ways to
 * reach the business, Your account, and (in `LookFooter`) the closing row
 * with the credit, Cookie choices and Sold by. The facts carry
 * `id="site-visit"`, where the header's "Visit us" lands.
 */
function ChosenFooter({
    layout,
    look,
    name,
    line,
    block,
    contact,
    account,
    now,
    words: said,
    navigation,
}: {
    layout: Exclude<ChromeFooter, "columns">;
    words?: ChromeWords;
    look: LookId;
    name: string;
    line: ReactNode;
    block: ReactNode;
    contact: SiteContact | null;
    account: ReactNode;
    now?: Date;
    navigation: readonly { label: string; href: string }[];
}) {
    const shown = shownContact(contact);
    const whatsappSaid = reachOf({
        phone: shown.phone,
        email: shown.email,
        social: shown.social,
    }).whatsapp;
    // The address footer says WhatsApp as an icon, not a third button.
    const icons =
        whatsappSaid && layout !== "address"
            ? shown.social.filter((link) => link.network !== "whatsapp")
            : shown.social;
    const social = (
        <SocialLinkRow
            links={icons}
            ring="focus-visible:ring-site-footer-fg"
            className="m-0 -ml-3 justify-start"
        />
    );
    // The merchant's own words, under the facts, as the boards' last line.
    const words =
        line || block ? (
            <div className="grid gap-2">
                {line ? (
                    <p className="text-site-footer-muted m-0 max-w-[60ch] text-[14px] leading-relaxed">
                        {line}
                    </p>
                ) : null}
                {block}
            </div>
        ) : null;
    const pages =
        navigation.length > 0 ? (
            <ul className="m-0 flex list-none flex-wrap gap-x-5 p-0">
                {navigation.map((item) => (
                    <li key={item.href}>
                        <Link href={item.href} className={LOOK_FOOTER_LINK}>
                            {item.label}
                        </Link>
                    </li>
                ))}
            </ul>
        ) : null;
    const nameLine = (
        <p
            data-site-footer-name=""
            className="font-site-heading m-0 text-[22px] font-semibold leading-tight tracking-[-0.02em]"
        >
            {name.trim()}
        </p>
    );

    if (layout === "line") {
        // One row: the name, the pages and Your account, then the ways
        // there (FTT-Chrome H); the merchant's words and the credit under.
        return (
            <div className="grid gap-4">
                <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
                    {nameLine}
                    {pages || account ? (
                        <div className="flex flex-wrap items-center gap-x-5 [&_[data-site-footer-account]_h2]:sr-only">
                            {pages}
                            {account}
                        </div>
                    ) : null}
                    <div
                        id={VISIT_US_ID}
                        className="flex scroll-mt-6 flex-wrap items-center gap-x-5"
                    >
                        <ReachLinks
                            contact={contact}
                            className={LOOK_FOOTER_LINK}
                            words={said}
                        />
                        {social}
                    </div>
                </div>
                {words}
            </div>
        );
    }

    if (layout === "band") {
        const trailing =
            pages || account ? (
                <section className="grid content-start gap-1 [&_[data-site-footer-account]_h2]:sr-only">
                    {pages ? (
                        <>
                            <h2 className={CHOSEN_FOOTER_HEADING}>
                                {said?.pages ?? CHROME_WORD_DEFAULTS.pages}
                            </h2>
                            <div className="[&_ul]:grid [&_ul]:gap-0">
                                {pages}
                            </div>
                        </>
                    ) : null}
                    {account}
                </section>
            ) : null;
        // The name large, then Today, Visit, Talk and the site's pages
        // with Your account under them (FTT-Chrome G). No button: the
        // header carries the main action.
        return (
            <div className="grid gap-4">
                <p
                    data-site-footer-name=""
                    className="font-site-heading m-0 text-balance text-[56px] font-normal leading-[0.95] tracking-[-0.02em] [font-variant-numeric:lining-nums] min-[700px]:text-[120px]"
                >
                    {name.trim()}
                </p>
                <div
                    id={VISIT_US_ID}
                    className="border-site-footer-fg/25 mt-10 scroll-mt-6 border-t pb-6 pt-8 min-[700px]:mt-14 min-[700px]:[&_[data-site-contact]]:grid-cols-none"
                >
                    {hasFooterFacts(contact) ? (
                        <FooterContact
                            contact={contact}
                            look={look}
                            trailing={trailing}
                            now={now}
                            words={said}
                            headingClassName={CHOSEN_FOOTER_HEADING}
                            oneLineHours
                        />
                    ) : (
                        trailing
                    )}
                </div>
                {words}
            </div>
        );
    }
    // `address`: the first place set large, open now and the week in a
    // line, Directions filled and Call (FTT-Chrome I); then the name, the
    // pages and the credit.
    const place = shown.places.at(0);
    if (!place) return null;
    const week = place.hours?.some((day) => !day.closed) ? place.hours : null;
    return (
        <div className="grid gap-6 pb-6">
            <div id={VISIT_US_ID} className="grid scroll-mt-6 gap-6">
                <p className="text-site-footer-muted m-0 text-[15px]">
                    {said?.visitUs ?? CHROME_WORD_DEFAULTS.visitUs}
                </p>
                <address className="font-site-heading -mt-3 whitespace-pre-line text-[clamp(2.5rem,13vw,3.25rem)] font-normal not-italic leading-[0.98] tracking-[-0.02em] min-[700px]:text-[104px]">
                    {place.address
                        .split("\n")
                        .map((part) => part.trim())
                        .filter(Boolean)
                        .join("\n")}
                </address>
                {week ? (
                    <FooterTodayLine
                        week={week}
                        timeZone={contact?.timeZone}
                        now={now}
                    />
                ) : null}
                <div className="flex flex-wrap items-center gap-3">
                    <ReachLinks
                        contact={contact}
                        className={OUTLINE}
                        directionsClassName={FILLED}
                        words={said}
                        whatsapp={false}
                    />
                </div>
                {social}
            </div>
            <div className="border-site-footer-fg/20 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t pt-6 [&_[data-site-footer-account]_h2]:sr-only">
                {nameLine}
                {pages}
                {account}
            </div>
            {words}
        </div>
    );
}

/**
 * Today's footer, `columns` (board FTT-Chrome F, DEC-295), for Classic and
 * every look: the name and the business's line, then Today (open now and
 * the week in a line), Visit (the address and Directions), Talk (Call,
 * WhatsApp, Email us as words, the social marks) and Your account (Sign
 * in and the account's tabs, read in the browser). Under a hairline the
 * credit, Report and Cookie choices on the left, the site's policy pages
 * on the right, and "Sold by" under them. Every heading is sentence case
 * and every word is the merchant's (`chrome.words`). The facts carry
 * `id="site-visit"`, where the header's "Visit us" lands.
 */
export function BoardFooter({
    name,
    line,
    block,
    contact,
    session,
    basePath,
    words,
    now,
    closing,
    cookieChoices,
    owner,
    policies = [],
    look,
    action = null,
    dress,
}: {
    /** The gym look the site is dressed in (DEC-317): the name as its mark. */
    dress?: GymLookId;
    /**
     * The site's main action, Book, Order or Contact us (`SiteFooter`): an
     * outline in the footer's colours, the page's filled button staying
     * the one ask.
     */
    action?: { label: string; href: string } | null;
    name: string;
    line: ReactNode;
    block: ReactNode;
    contact: SiteContact | null;
    session: SiteSession | null;
    basePath: string;
    words?: ChromeWords;
    now?: Date;
    closing: ReactNode;
    cookieChoices: boolean;
    owner: ReactNode;
    policies?: readonly { label: string; href: string }[];
    /** Absent is Classic; the footer is the same, marked for the look. */
    look?: LookId;
}) {
    const lead = (
        <div className="grid content-start justify-items-start gap-3">
            <p
                data-site-footer-name=""
                className="font-site-heading m-0 text-balance text-[calc(1.75rem*var(--site-heading-scale,1))] leading-none tracking-[-0.01em] md:text-[calc(2rem*var(--site-heading-scale,1))]"
            >
                <Wordmark name={name} dress={dress} />
            </p>
            {line ? (
                <p className="text-site-footer-muted m-0 max-w-[30ch] text-[15px] leading-relaxed md:text-[17px]">
                    {line}
                </p>
            ) : null}
            {block}
            {action ? (
                <Link
                    href={action.href}
                    data-site-footer-action=""
                    className={`${OUTLINE} mt-2`}
                >
                    {action.label}
                </Link>
            ) : null}
        </div>
    );
    const account = (
        <FooterSessionLinks
            session={session}
            basePath={basePath}
            heading={words?.account ?? CHROME_WORD_DEFAULTS.account}
            headingClassName={`${CHOSEN_FOOTER_HEADING} mb-3`}
            linkClassName="focus-visible:ring-site-footer-fg coarse:min-h-11 coarse:min-w-11 inline-flex min-h-9 items-center rounded-sm max-[699px]:min-h-11 max-[699px]:min-w-11 underline decoration-transparent decoration-1 underline-offset-[3px] hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-site-footer-bg"
            listClassName="m-0 -mt-1.5 grid list-none gap-0.5 p-0"
            everyTab
        />
    );
    return (
        <footer
            data-site-footer=""
            data-site-footer-layout="columns"
            {...(look ? { "data-site-look-footer": look } : {})}
            className="border-site-border bg-site-footer-bg text-site-footer-fg font-site-body w-full border-t pb-7 pt-10 md:pb-10 md:pt-[72px]"
        >
            <div className="max-w-site-content mx-auto px-5 sm:px-[var(--site-page-margin)]">
                <div id={VISIT_US_ID} className="scroll-mt-6">
                    {hasFooterFacts(contact) ? (
                        <FooterContact
                            contact={contact}
                            now={now}
                            words={words}
                            leading={lead}
                            trailing={account}
                            board
                        />
                    ) : (
                        <div className={BOARD_COLUMNS}>
                            {lead}
                            {account}
                        </div>
                    )}
                </div>
                <div
                    className={`border-site-footer-fg/20 text-site-footer-muted mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t pt-5 text-[15px] md:mt-14 md:pt-6 ${CLOSING_TARGETS}`}
                >
                    <span className="flex flex-wrap items-center gap-x-5">
                        {closing}
                        {cookieChoices ? (
                            <CookieChoicesButton className="text-site-footer-fg" />
                        ) : null}
                    </span>
                    {policies.length > 0 ? (
                        <nav
                            aria-label="Policies"
                            className="flex flex-wrap gap-x-5"
                        >
                            {policies.map((p) => (
                                <Link
                                    key={p.href}
                                    href={p.href}
                                    className={FOOTER_LINK}
                                >
                                    {p.label}
                                </Link>
                            ))}
                        </nav>
                    ) : null}
                </div>
                {owner ? (
                    <div
                        className={`text-site-footer-fg text-[13px] ${CLOSING_TARGETS}`}
                    >
                        {owner}
                    </div>
                ) : null}
            </div>
        </footer>
    );
}

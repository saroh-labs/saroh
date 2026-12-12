import { isSafeHref } from "./section-contract";

/**
 * Header and footer layouts (KTD-6 of the layout-library plan): site style,
 * not sections, so one choice dresses every page. Stored as
 * `SiteStyle.chrome`, ABSENT until the owner picks something, for the
 * reason `look` is: every style saved before it has no such key, and a site
 * that chose nothing must not report a change. Absent draws exactly today's
 * chrome, Classic's or the look's.
 *
 * Free on every plan (KTD-6b): `paidStyleParts` never reads it.
 */

/**
 * The header's layouts, as the FTT chrome boards draw them:
 * - `split`: the name left, the menu centred, the bag and account right
 *   (today's Folio header).
 * - `centred`: the menu left, the name centred (today's Quiet header).
 * - `announcement`: `split` under a one-line strip the owner writes. No
 *   words, no strip.
 * - `minimal`: the name and the menu button, the bag and the main action;
 *   the pages live in the menu, on a desk too.
 * - `overPhoto`: `split`, laid over the page's first section when that is
 *   a full-bleed hero; over anything else it is `split`.
 */
export const CHROME_HEADERS = [
    "split",
    "centred",
    "announcement",
    "minimal",
    "overPhoto",
] as const;
export type ChromeHeader = (typeof CHROME_HEADERS)[number];

/**
 * The footer's layouts:
 * - `columns`: today, visit, talk and your account in columns (today's
 *   look footer; the recommended one).
 * - `band`: the name set large on the footer's colour, the same columns
 *   under it.
 * - `line`: one row, for a one-page site.
 * - `address`: the address set large, for a business people visit; with no
 *   place to show it is `columns`.
 */
export const CHROME_FOOTERS = ["columns", "band", "line", "address"] as const;
export type ChromeFooter = (typeof CHROME_FOOTERS)[number];

/**
 * The header's main action (KTD-12 of the shop and booking pages plan):
 * which of the site's asks leads in the header, the dock and the hero.
 * - `auto`: today's rule, Book, else Order, else Contact us
 *   (`sitePrimaryAction`). Never stored: it is the key's absence.
 * - `book`, `shop`, `contact`: that one, while the site offers it; one it
 *   doesn't offer now falls back to the rule, never a dead button.
 */
export const CHROME_ACTIONS = ["auto", "book", "shop", "contact"] as const;
export type ChromeAction = (typeof CHROME_ACTIONS)[number];
/** A stored choice: `auto` is no key. */
export type ChromeMainAction = Exclude<ChromeAction, "auto">;

/** The strip's words: one line, plain text. */
export const ANNOUNCEMENT_MAX = 120;
/** The strip's link words. */
export const ANNOUNCEMENT_LINK_MAX = 40;
const HREF_MAX = 2048;

export interface ChromeAnnouncement {
    /** One line of plain text, drawn as text, never as markup. */
    text: string;
    link?: { label: string; href: string };
}

/**
 * The chrome's own words (owner rule, 5 Dec: every word a site shows is
 * the merchant's to change; a layout has defaults, never fixed words).
 * Each ABSENT means today's word, so a style that sets none is unchanged:
 * - `action`: the main button's words in the header, the footer, the
 *   phone menu, the Book bar and the dock ("Book", "Order", "Contact us");
 * - `visitUs`: the header's "Visit us" entry, the phone menu's heading over
 *   the address, and the `address` footer's heading;
 * - `hours`, `visit`, `talk`: the footer's column headings ("Hours",
 *   "Visit", "Talk");
 * - `directions`, `call`, `whatsapp`: the footer's and the phone menu's
 *   links ("Get directions", "Call", "WhatsApp" / "Message on WhatsApp");
 * - `pages`: the heading over the menu's links in the `band` footer
 *   ("Pages");
 * - `email`, `account`: the `columns` footer's "Email us" link and its
 *   "Your account" heading (DEC-295, board FTT-Chrome F).
 * Plain text on one line, `CHROME_WORD_MAX` at most.
 */
export const CHROME_WORDS = [
    "action",
    "visitUs",
    "hours",
    "visit",
    "talk",
    "directions",
    "call",
    "whatsapp",
    "pages",
    "email",
    "account",
] as const;
export type ChromeWord = (typeof CHROME_WORDS)[number];
export type ChromeWords = Partial<Record<ChromeWord, string>>;
/** A heading or a button's words. */
export const CHROME_WORD_MAX = 40;

export interface SiteChrome {
    header?: ChromeHeader;
    footer?: ChromeFooter;
    action?: ChromeMainAction;
    /**
     * The main action in the footer (owner, 10 Dec): `false` turns it off.
     * Shown is the key's absence, so `true` is never stored.
     */
    footerAction?: false;
    announcement?: ChromeAnnouncement;
    words?: ChromeWords;
}

export type ParsedChrome =
    | { ok: true; chrome: SiteChrome | undefined }
    | { ok: false; field: string; message: string };

/** Plain text on one line: control characters and runs of space go. */
function oneLine(value: string): string {
    return Array.from(value)
        .map((ch) => {
            const code = ch.charCodeAt(0);
            return code < 0x20 || code === 0x7f ? " " : ch;
        })
        .join("")
        .replace(/\s+/g, " ")
        .trim();
}

const refuse = (field: string, message: string): ParsedChrome => ({
    ok: false,
    field,
    message,
});

/**
 * A stored or sent `chrome`, checked: closed lists for the layouts, the
 * strip's words one line of plain text within its length, its link a safe
 * href (`isSafeHref`). Null or absent, an empty object, or nothing left
 * once blanks are dropped, is no chrome (`undefined`), so it is never
 * written out. Keys it doesn't know are dropped.
 */
export function parseChrome(input: unknown): ParsedChrome {
    if (input === undefined || input === null) {
        return { ok: true, chrome: undefined };
    }
    if (typeof input !== "object" || Array.isArray(input)) {
        return refuse("chrome", "style.chrome must be an object");
    }
    const raw = input as Record<string, unknown>;
    const chrome: SiteChrome = {};

    if (raw.header !== undefined && raw.header !== null) {
        if (!(CHROME_HEADERS as readonly unknown[]).includes(raw.header)) {
            return refuse(
                "chrome.header",
                "Choose one of the header layouts offered",
            );
        }
        chrome.header = raw.header as ChromeHeader;
    }
    if (raw.footer !== undefined && raw.footer !== null) {
        if (!(CHROME_FOOTERS as readonly unknown[]).includes(raw.footer)) {
            return refuse(
                "chrome.footer",
                "Choose one of the footer layouts offered",
            );
        }
        chrome.footer = raw.footer as ChromeFooter;
    }

    if (raw.action !== undefined && raw.action !== null) {
        if (!(CHROME_ACTIONS as readonly unknown[]).includes(raw.action)) {
            return refuse(
                "chrome.action",
                "Choose one of the main buttons offered",
            );
        }
        if (raw.action !== "auto") {
            chrome.action = raw.action as ChromeMainAction;
        }
    }

    if (raw.footerAction !== undefined && raw.footerAction !== null) {
        if (typeof raw.footerAction !== "boolean") {
            return refuse(
                "chrome.footerAction",
                "Say whether the footer shows the main button",
            );
        }
        if (!raw.footerAction) chrome.footerAction = false;
    }

    const note = raw.announcement;
    if (note !== undefined && note !== null) {
        if (typeof note !== "object" || Array.isArray(note)) {
            return refuse(
                "chrome.announcement",
                "The announcement must be words and an optional link",
            );
        }
        const { text, link } = note as Record<string, unknown>;
        if (typeof text !== "string") {
            return refuse(
                "chrome.announcement.text",
                "The announcement's words must be text",
            );
        }
        const words = oneLine(text);
        if (words.length > ANNOUNCEMENT_MAX) {
            return refuse(
                "chrome.announcement.text",
                `Keep the announcement to ${ANNOUNCEMENT_MAX} characters`,
            );
        }
        const parsedLink = parseLink(link);
        if (!parsedLink.ok) return parsedLink;
        if (words !== "") {
            chrome.announcement = parsedLink.link
                ? { text: words, link: parsedLink.link }
                : { text: words };
        }
    }

    const words = parseWords(raw.words);
    if (!words.ok) return words;
    if (words.words) chrome.words = words.words;

    return {
        ok: true,
        chrome: Object.keys(chrome).length > 0 ? chrome : undefined,
    };
}

/**
 * A stored `chrome` read back (a snapshot or a saved style): as
 * `parseChrome`, except that a main action this build doesn't know is
 * today's rule, so a newer value never takes the owner's header and footer
 * layouts with it.
 */
export function readChrome(input: unknown): SiteChrome | undefined {
    const parsed = parseChrome(input);
    if (parsed.ok) return parsed.chrome;
    if (parsed.field !== "chrome.action") return undefined;
    const { action: _unknown, ...rest } = input as Record<string, unknown>;
    const again = parseChrome(rest);
    return again.ok ? again.chrome : undefined;
}

/** The chrome's words: known keys only, each one line within its length. */
function parseWords(
    input: unknown,
):
    | { ok: true; words: ChromeWords | undefined }
    | { ok: false; field: string; message: string } {
    if (input === undefined || input === null) {
        return { ok: true, words: undefined };
    }
    if (typeof input !== "object" || Array.isArray(input)) {
        return {
            ok: false,
            field: "chrome.words",
            message: "The header and footer words must be a set of words",
        };
    }
    const raw = input as Record<string, unknown>;
    const words: ChromeWords = {};
    for (const key of CHROME_WORDS) {
        const value = raw[key];
        if (value === undefined || value === null) continue;
        const field = `chrome.words.${key}`;
        if (typeof value !== "string") {
            return { ok: false, field, message: "These words must be text" };
        }
        const said = oneLine(value);
        if (said.length > CHROME_WORD_MAX) {
            return {
                ok: false,
                field,
                message: `Keep these words to ${CHROME_WORD_MAX} characters`,
            };
        }
        // Blank is today's word.
        if (said !== "") words[key] = said;
    }
    return {
        ok: true,
        words: Object.keys(words).length > 0 ? words : undefined,
    };
}

function parseLink(
    input: unknown,
):
    | { ok: true; link: { label: string; href: string } | undefined }
    | { ok: false; field: string; message: string } {
    if (input === undefined || input === null) {
        return { ok: true, link: undefined };
    }
    const field = "chrome.announcement.link";
    if (typeof input !== "object" || Array.isArray(input)) {
        return {
            ok: false,
            field,
            message: "The link must be words and an address",
        };
    }
    const { label, href } = input as Record<string, unknown>;
    if (typeof label !== "string" || typeof href !== "string") {
        return {
            ok: false,
            field,
            message: "The link must be words and an address",
        };
    }
    const words = oneLine(label);
    const to = href.trim();
    // A link with no words or no address is no link.
    if (words === "" || to === "") return { ok: true, link: undefined };
    if (words.length > ANNOUNCEMENT_LINK_MAX) {
        return {
            ok: false,
            field: `${field}.label`,
            message: `Keep the link's words to ${ANNOUNCEMENT_LINK_MAX} characters`,
        };
    }
    if (to.length > HREF_MAX || !isSafeHref(to)) {
        return {
            ok: false,
            field: `${field}.href`,
            message:
                "A link must be a web address, an email or phone link, or a path on this site",
        };
    }
    return { ok: true, link: { label: words, href: to } };
}

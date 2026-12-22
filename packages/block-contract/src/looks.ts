import type { ComponentDefaults } from "./component-styles";
import { CLASSIC_COMPONENTS } from "./component-styles";
import type { FontPairKey } from "./fonts";
import type { SectionType } from "./section-contract";
import type { SiteTypeScale } from "./type-scale";

/**
 * A site's look (DEC-172, KD1): Folio, Quiet or Live, chosen per site in
 * Website › Style and stored as `Site.style.look`. ABSENT means Classic,
 * the sites as they were before looks, and is never written out: a style
 * with no look is byte for byte the style it always was, so no live site
 * reports a change nobody made.
 *
 * A look is data (KD3): the tokens the renderer writes under the business's
 * own colours, a font pair, a type scale, the layout each block takes when
 * a section has not chosen one (KD2), how booking is framed (KD8) and how
 * long anything may move (KD5). Colours are never a look's: they come from
 * the business, made safe by `safe-colours.ts`.
 *
 * Pure: no React, no Nest. The API validates a saved look with
 * {@link parseLook}, site creation and the editor's "Suggested for" read
 * {@link defaultLookForTemplate}, and the renderer reads the rest.
 */

/**
 * The three looks the blocks are drawn for (DEC-172): every block's own
 * layouts and rules name one of these, and only these. A gym look is
 * drawn on one of them, its frame.
 */
export const LOOK_IDS = ["folio", "quiet", "live"] as const;
export type LookId = (typeof LOOK_IDS)[number];

/**
 * The five gym looks (DEC-317): each is drawn on one of the three frames
 * above, so every block keeps the layouts it has, and adds its own
 * tokens, faces, display type, hover states and entrance motion. Each is
 * named after the template it dresses (`ironworks` the Ironworks template).
 */
export const GYM_LOOK_IDS = [
    "ironworks",
    "ring",
    "flow",
    "pulse",
    "club",
] as const;
export type GymLookId = (typeof GYM_LOOK_IDS)[number];

/** Every look a site may be in: the three frames and the gym looks. */
export const SITE_LOOK_IDS = [...LOOK_IDS, ...GYM_LOOK_IDS] as const;
export type SiteLookId = (typeof SITE_LOOK_IDS)[number];

/**
 * The font pair each look sets: its own `FONT_PAIRS` entry, with only the
 * weights its type uses (U3; `fonts.test.ts` checks every look's pair).
 */
export type LookFontPair = Extract<FontPairKey, SiteLookId>;

/** How the booking steps are framed (KD8): one engine, three frames. */
export type BookingPresentation = "panel" | "page" | "sheets";

/** A length that differs on a phone and a desk, in px. */
export interface LookLength {
    phone: number;
    desk: number;
}

/** The look's tokens (KD3), each a new or existing `--site-*` role. */
export interface LookTokens {
    /** Buttons and inputs (`--site-radius`); 999 is a pill. */
    radius: number;
    /** Small things: chips, tags, a time slot (`--site-radius-s`). */
    radiusSmall: number;
    /** Photos (`--site-radius-photo`). */
    radiusPhoto: number;
    pageMargin: LookLength;
    sectionPadding: LookLength;
    /** The longest reading line, in characters. */
    measure: number;
}

/**
 * Motion (KD5, R5): the existing scale only, fade or rise of 8px or less,
 * ease-out, no bounce, no loops. `ceiling` is what nothing may exceed.
 */
export interface LookMotion {
    fast: number;
    base: number;
    slow: number;
    ceiling: number;
    /** The furthest anything rises, in px. */
    rise: number;
}

/** What a look adds to the colours it is given (`safe-colours.ts`). */
export interface LookColour {
    /**
     * How far the page sits from its cards, toward the text (0: the page
     * itself): the page is tinted and the cards keep the palette's ground.
     * Used only when the palette has no surface of its own.
     */
    surfaceTint: number;
    /**
     * What the accent as a fill must reach against the page and a card:
     * a graphic's 3:1, or (Live, board VB) 1, because Live only fills
     * what carries its own text (a button, a tag, a pill), which reads
     * at 4.5:1 on it; links and the like read `accentText`.
     */
    accentFillContrast: number;
}

/**
 * How a look answers the pointer (DEC-317): what a card, a filled button,
 * a photo and a text link do on hover. Only the gym looks have one; the
 * three frames keep DEC-172's colour changes alone.
 */
export interface LookHover {
    /** `offset`: a hard shadow in the words' colour; `lift`: a soft rise. */
    card: "offset" | "lift" | "none";
    /** `invert`: the fill and its words swap; `lift`: it rises a little. */
    button: "invert" | "lift";
    /** A photo eases in by 4% under the pointer. */
    imageZoom: boolean;
    /** A text link's underline draws in from the left. */
    underlineGrow: boolean;
}

/**
 * A gym look's display type (DEC-317): the face's width, weight, leading
 * and tracking for headings, and the first hero's size, which the boards
 * set larger than the type scale's 72px bound.
 */
export interface LookDisplay {
    /** `font-stretch` in %, for a face with a width axis. */
    stretch?: number;
    weight: number;
    leading: number;
    /** In em. */
    tracking: number;
    /** The first hero's heading on a desk, in px (a phone scales it down). */
    heroSize: number;
    /** The first hero's heading on a 390px phone, in px, as its board draws it. */
    heroPhone: number;
    /** A section's heading on a desk, in px, as its board draws it. */
    sectionSize: number;
    /** A section's heading on a 390px phone, in px. */
    sectionPhone: number;
    /** The first-class and closing headlines, larger than a section's, as the board sets them. */
    first: LookLength;
    closing: LookLength;
    /** The numbers band's figures. */
    numbers: LookLength;
    /**
     * How the business's name is set as a mark (header and footer):
     * `split`, the first word as the mark and the rest a small spaced line
     * under it; `style`, the mark in the display face, in wide-tracked
     * capitals, or in the face's italic.
     */
    /**
     * `split`: the name's first word as the mark and the rest as its small
     * line; `"last"` (Flow's board, "Still Water / YOGA"): all but the last
     * word as the mark, the last as the line.
     */
    wordmark: {
        split: boolean | "last";
        style: "display" | "spaced" | "italic";
        /** The line ends on the business's town, where its address has one. */
        town?: boolean;
    };
    /** The first class free's points as ticks (else numbered, Flow's board). */
    ticks: boolean;
    /**
     * The board's alternating section grounds: after the hero, every
     * second section on this band (`inverse` the ink, `surface` the card),
     * from the second section (`even`) or the third (`odd`). A section that
     * names its own band keeps it. Absent, every section on the page's own.
     */
    grounds?: { band: "inverse" | "surface"; from: "even" | "odd" };
    /**
     * How a heading's starred words (`*then decide*`) are set: in the
     * face's italic, in it and the accent's text colour, or outlined, the
     * second tone of Ring's two-tone headings.
     */
    emphasis: "italic" | "accent" | "outline";
    /** The numbers band's figures drawn as outlines (Ring's board). */
    outlineNumbers?: boolean;
}

export interface SiteLook {
    id: SiteLookId;
    /**
     * The look whose block layouts it is drawn in: itself for the three,
     * the closest of them for a gym look (DEC-317).
     */
    frame: LookId;
    hover?: LookHover;
    display?: LookDisplay;
    name: string;
    /** What it is and what it suits, in full: the Preview dialog (U16). */
    suits: string;
    /** A few words for the Look list's card, where `suits` is too long. */
    short: string;
    tokens: LookTokens;
    /**
     * Its component styles (DEC-237, KD3; BRIEF Wave 2): what each option
     * row in Customise starts on. Each is how the look draws today, so a
     * site that changed nothing renders as it always has.
     */
    components: ComponentDefaults;
    fontPair: LookFontPair;
    type: SiteTypeScale;
    /**
     * The layout each block takes where its section names none (KD2). Only
     * ids `BLOCK_META` has today (the tests hold that); U6 and U7 add their
     * new variants and switch these.
     */
    defaultVariants: Partial<Record<SectionType, string>>;
    booking: BookingPresentation;
    motion: LookMotion;
    colour: LookColour;
}

/** KD5's scale, the same for every look. */
const MOTION: LookMotion = {
    fast: 100,
    base: 140,
    slow: 200,
    ceiling: 200,
    rise: 8,
};

/**
 * The gym looks' scale (DEC-317 amends KD5 for them): longer and further,
 * for the hero's entrance and a section's rise into view, still ease-out
 * with no bounce or loop, and none of it under reduced motion.
 */
const GYM_MOTION: LookMotion = {
    fast: 120,
    base: 180,
    slow: 320,
    ceiling: 480,
    rise: 24,
};

export const LOOKS: Readonly<Record<SiteLookId, SiteLook>> = {
    folio: {
        id: "folio",
        frame: "folio",
        name: "Folio",
        short: "Like a printed magazine",
        suits: "Like a printed magazine: a tinted page, square corners and a serif. Suits classes and yoga.",
        tokens: {
            radius: 0,
            radiusSmall: 0,
            radiusPhoto: 0,
            pageMargin: { phone: 20, desk: 64 },
            // Board VA: 136 a section, 72 on a phone.
            sectionPadding: { phone: 72, desk: 136 },
            measure: 64,
        },
        components: {
            buttons: "square",
            secondButton: "text",
            buttonStyle: "filled",
            buttonSize: "m",
            buttonColour: "accent",
            cards: "flat",
            cardCorners: "soft",
            images: "square",
            headings: "display",
            spacing: "standard",
            tags: "tag",
            links: "arrow",
        },
        fontPair: "folio",
        type: {
            displaySize: 64,
            bodySize: 17,
            measure: 64,
            // No eyebrow label style: VA01 sets a section's small label
            // (its `eyebrow`) over a large heading, never one for the other.
        },
        defaultVariants: {
            hero: "split",
            journal: "archive",
            timetable: "list",
            productGrid: "lead",
        },
        booking: "panel",
        motion: MOTION,
        colour: { surfaceTint: 0, accentFillContrast: 3 },
    },
    quiet: {
        id: "quiet",
        frame: "quiet",
        name: "Quiet",
        short: "Warm, airy, rounded",
        suits: "Warm white and airy, with rounded buttons and one question at a time. Suits salons, clinics, studios, bakeries, shops and makers.",
        tokens: {
            radius: 999,
            // Board VD: fields 14, photos 4.
            radiusSmall: 14,
            radiusPhoto: 4,
            pageMargin: { phone: 20, desk: 48 },
            sectionPadding: { phone: 72, desk: 120 },
            measure: 60,
        },
        components: {
            buttons: "pill",
            secondButton: "text",
            buttonStyle: "filled",
            buttonSize: "m",
            buttonColour: "accent",
            cards: "flat",
            cardCorners: "soft",
            images: "arch",
            headings: "normal",
            spacing: "airy",
            tags: "tag",
            links: "underlined",
        },
        fontPair: "quiet",
        type: { displaySize: 56, bodySize: 17, measure: 60 },
        defaultVariants: {
            hero: "centered",
            journal: "lead",
            timetable: "list",
            productGrid: "default",
        },
        booking: "page",
        motion: MOTION,
        colour: { surfaceTint: 0, accentFillContrast: 3 },
    },
    live: {
        id: "live",
        frame: "live",
        name: "Live",
        short: "Bold, like an app",
        suits: "Like an app, with cards and what's on now. Suits gyms and classes that fill up.",
        tokens: {
            // Board VB: pill buttons, 24 cards (drawn in the photo radius),
            // 16 chips.
            radius: 999,
            radiusSmall: 16,
            radiusPhoto: 24,
            pageMargin: { phone: 16, desk: 40 },
            // Board VB's `.sec`: 72 above and 8 below, about 80 between
            // sections (48 + 8 on a phone); split evenly here.
            sectionPadding: { phone: 28, desk: 40 },
            measure: 68,
        },
        components: {
            buttons: "pill",
            secondButton: "outline",
            buttonStyle: "filled",
            buttonSize: "m",
            buttonColour: "accent",
            cards: "raised",
            cardCorners: "soft",
            images: "soft",
            headings: "caps",
            spacing: "compact",
            tags: "pill",
            links: "arrow",
        },
        fontPair: "live",
        type: { displaySize: 48, bodySize: 16, measure: 68 },
        defaultVariants: {
            timetable: "grid",
            productGrid: "default",
        },
        booking: "sheets",
        motion: MOTION,
        colour: { surfaceTint: 0.05, accentFillContrast: 1 },
    },
    ironworks: {
        id: "ironworks",
        frame: "live",
        name: "Ironworks",
        short: "Raw, square, condensed",
        suits: "Raw and loud: square corners, condensed capitals and hard shadows under the pointer. Suits strength gyms and lifting clubs.",
        tokens: {
            radius: 0,
            radiusSmall: 0,
            radiusPhoto: 0,
            pageMargin: { phone: 20, desk: 40 },
            sectionPadding: { phone: 40, desk: 56 },
            measure: 64,
        },
        components: {
            buttons: "square",
            secondButton: "outline",
            buttonStyle: "filled",
            buttonSize: "l",
            buttonColour: "accent",
            cards: "bordered",
            cardCorners: "square",
            images: "square",
            headings: "caps",
            spacing: "standard",
            tags: "tag",
            links: "arrow",
        },
        fontPair: "ironworks",
        type: { displaySize: 72, bodySize: 17, measure: 64 },
        display: {
            stretch: 62,
            weight: 900,
            leading: 0.86,
            tracking: -0.005,
            heroSize: 196,
            heroPhone: 112,
            sectionSize: 116,
            sectionPhone: 64,
            first: { desk: 200, phone: 96 },
            closing: { desk: 200, phone: 92 },
            numbers: { desk: 180, phone: 96 },
            wordmark: { split: true, style: "display", town: true },
            ticks: true,
            grounds: { band: "inverse", from: "even" },
            emphasis: "accent",
        },
        hover: {
            card: "offset",
            button: "invert",
            imageZoom: true,
            underlineGrow: true,
        },
        defaultVariants: { timetable: "list", productGrid: "default" },
        booking: "sheets",
        motion: GYM_MOTION,
        colour: { surfaceTint: 0, accentFillContrast: 1 },
    },
    ring: {
        id: "ring",
        frame: "live",
        name: "Ring",
        short: "Fight-night red, round",
        suits: "A fight card: condensed capitals, round buttons and cards that lift. Suits boxing, kickboxing and martial arts.",
        tokens: {
            radius: 999,
            radiusSmall: 16,
            radiusPhoto: 16,
            pageMargin: { phone: 20, desk: 40 },
            sectionPadding: { phone: 40, desk: 56 },
            measure: 64,
        },
        components: {
            buttons: "pill",
            secondButton: "outline",
            buttonStyle: "filled",
            buttonSize: "m",
            buttonColour: "accent",
            cards: "raised",
            cardCorners: "rounded",
            images: "soft",
            headings: "caps",
            spacing: "standard",
            tags: "pill",
            links: "arrow",
        },
        fontPair: "ring",
        type: { displaySize: 72, bodySize: 17, measure: 64 },
        display: {
            stretch: 75,
            weight: 800,
            leading: 0.88,
            tracking: -0.02,
            heroSize: 200,
            heroPhone: 96,
            sectionSize: 128,
            sectionPhone: 64,
            first: { desk: 176, phone: 104 },
            closing: { desk: 216, phone: 84 },
            numbers: { desk: 200, phone: 104 },
            wordmark: { split: true, style: "display", town: true },
            ticks: true,
            grounds: { band: "inverse", from: "even" },
            emphasis: "outline",
            outlineNumbers: true,
        },
        hover: {
            card: "lift",
            button: "lift",
            imageZoom: true,
            underlineGrow: true,
        },
        defaultVariants: { timetable: "list", productGrid: "default" },
        booking: "sheets",
        motion: GYM_MOTION,
        colour: { surfaceTint: 0.04, accentFillContrast: 1 },
    },
    flow: {
        id: "flow",
        frame: "quiet",
        name: "Flow",
        short: "Calm, warm, a light serif",
        suits: "Calm and warm: a light serif, round buttons and soft photos. Suits yoga, pilates and breathwork studios.",
        tokens: {
            radius: 999,
            radiusSmall: 16,
            radiusPhoto: 20,
            pageMargin: { phone: 20, desk: 48 },
            sectionPadding: { phone: 64, desk: 104 },
            measure: 60,
        },
        components: {
            buttons: "pill",
            secondButton: "outline",
            buttonStyle: "filled",
            buttonSize: "m",
            buttonColour: "accent",
            cards: "flat",
            cardCorners: "rounded",
            images: "soft",
            headings: "normal",
            spacing: "airy",
            tags: "tag",
            links: "arrow",
        },
        fontPair: "flow",
        type: { displaySize: 72, bodySize: 17, measure: 60 },
        display: {
            weight: 300,
            leading: 1,
            tracking: -0.03,
            heroSize: 176,
            heroPhone: 66,
            sectionSize: 96,
            sectionPhone: 48,
            first: { desk: 72, phone: 44 },
            closing: { desk: 140, phone: 58 },
            numbers: { desk: 150, phone: 72 },
            wordmark: { split: "last", style: "italic", town: true },
            ticks: false,
            grounds: { band: "surface", from: "odd" },
            emphasis: "accent",
        },
        hover: {
            card: "lift",
            button: "lift",
            imageZoom: true,
            underlineGrow: true,
        },
        defaultVariants: { timetable: "list", productGrid: "default" },
        booking: "page",
        motion: GYM_MOTION,
        colour: { surfaceTint: 0, accentFillContrast: 3 },
    },
    pulse: {
        id: "pulse",
        frame: "live",
        name: "Pulse",
        short: "Loud colour, bold, round",
        suits: "Loud colour and heavy capitals, with round buttons and cards that lift. Suits dance, Zumba and HIIT studios.",
        tokens: {
            radius: 999,
            radiusSmall: 20,
            radiusPhoto: 20,
            pageMargin: { phone: 20, desk: 40 },
            sectionPadding: { phone: 40, desk: 56 },
            measure: 64,
        },
        components: {
            buttons: "pill",
            secondButton: "outline",
            buttonStyle: "filled",
            buttonSize: "m",
            buttonColour: "accent",
            cards: "raised",
            cardCorners: "rounded",
            images: "soft",
            headings: "caps",
            spacing: "standard",
            tags: "pill",
            links: "arrow",
        },
        fontPair: "pulse",
        type: { displaySize: 72, bodySize: 17, measure: 64 },
        display: {
            stretch: 100,
            weight: 800,
            leading: 0.9,
            tracking: -0.035,
            heroSize: 176,
            heroPhone: 78,
            sectionSize: 96,
            sectionPhone: 58,
            first: { desk: 128, phone: 68 },
            closing: { desk: 120, phone: 58 },
            numbers: { desk: 112, phone: 58 },
            wordmark: { split: false, style: "display" },
            ticks: true,
            emphasis: "accent",
        },
        hover: {
            card: "lift",
            button: "lift",
            imageZoom: true,
            underlineGrow: true,
        },
        defaultVariants: { timetable: "list", productGrid: "default" },
        booking: "sheets",
        motion: GYM_MOTION,
        colour: { surfaceTint: 0.04, accentFillContrast: 1 },
    },
    club: {
        id: "club",
        frame: "folio",
        name: "Club",
        short: "Quiet luxury, a fine serif",
        suits: "Quiet luxury: a fine serif, square corners, hairlines and plenty of room. Suits premium clubs, recovery and personal training.",
        tokens: {
            radius: 0,
            radiusSmall: 0,
            radiusPhoto: 0,
            pageMargin: { phone: 20, desk: 48 },
            sectionPadding: { phone: 64, desk: 112 },
            measure: 62,
        },
        components: {
            buttons: "square",
            secondButton: "outline",
            buttonStyle: "filled",
            buttonSize: "m",
            buttonColour: "accent",
            cards: "flat",
            cardCorners: "square",
            images: "square",
            headings: "normal",
            spacing: "airy",
            tags: "tag",
            links: "arrow",
        },
        fontPair: "club",
        type: { displaySize: 72, bodySize: 16, measure: 62 },
        display: {
            weight: 400,
            leading: 0.98,
            tracking: -0.025,
            heroSize: 200,
            heroPhone: 72,
            sectionSize: 104,
            sectionPhone: 50,
            first: { desk: 64, phone: 40 },
            closing: { desk: 152, phone: 64 },
            numbers: { desk: 168, phone: 72 },
            wordmark: { split: true, style: "spaced", town: true },
            ticks: true,
            grounds: { band: "surface", from: "even" },
            emphasis: "italic",
        },
        hover: {
            card: "none",
            button: "invert",
            imageZoom: true,
            underlineGrow: true,
        },
        defaultVariants: { timetable: "list", productGrid: "default" },
        booking: "panel",
        motion: GYM_MOTION,
        colour: { surfaceTint: 0, accentFillContrast: 3 },
    },
};

/** Whether `id` is one of the gym looks (DEC-317). */
export function isGymLook(id: unknown): id is GymLookId {
    return (
        typeof id === "string" &&
        (GYM_LOOK_IDS as readonly string[]).includes(id)
    );
}

/** The frame a look's blocks are drawn in (absent: Classic). */
export function lookFrame(look: SiteLookId): LookId;
export function lookFrame(
    look: SiteLookId | null | undefined,
): LookId | undefined;
export function lookFrame(
    look: SiteLookId | null | undefined,
): LookId | undefined {
    return look ? LOOKS[look].frame : undefined;
}

/** A choice in a Look row: one of the looks, or Classic (no look). */
export type LookChoice = SiteLookId | "classic";

/**
 * Looks hidden from every picker (DEC-295, owner 10 Dec): Quiet, the
 * Complete template's look, and the five gym looks (DEC-317) are the
 * ones offered. Hidden, never
 * removed: a site already on one keeps it, and every look still renders.
 * Taking a choice out of this list offers it again, the only place the
 * rule is written, like the templates' `HIDDEN_FOR_NEW_SITES`.
 */
export const HIDDEN_LOOKS: readonly LookChoice[] = ["classic", "folio", "live"];

/** Whether a site may switch to `choice` (DEC-295). */
export function isLookOffered(choice: LookChoice): boolean {
    return !HIDDEN_LOOKS.includes(choice);
}

/** Said when a save asks for a hidden look the site doesn't have (DEC-295). */
export const LOOK_NOT_OFFERED = "That look isn't offered any more.";

/** Whether `value` is a look this build has, a gym look included. */
export function isLookId(value: unknown): value is SiteLookId {
    return (
        typeof value === "string" &&
        (SITE_LOOK_IDS as readonly string[]).includes(value)
    );
}

export type LookResult =
    { ok: true; look: SiteLookId | undefined } | { ok: false; message: string };

/**
 * Validate a saved look. Absent and null are Classic (`look: undefined`);
 * a listed id is itself; anything else, "classic" included, is refused
 * rather than coerced, like a colour key: only a listed look reaches a
 * page.
 */
export function parseLook(input: unknown): LookResult {
    if (input === undefined || input === null) {
        return { ok: true, look: undefined };
    }
    if (isLookId(input)) return { ok: true, look: input };
    return { ok: false, message: "Choose one of the looks offered" };
}

/**
 * The look a new site starts in, by the template it is made from (R10,
 * DEC-172): the template id is the industry signal, because the business's
 * kind (BUSINESS, SOLO, WORK) says nothing about its trade. Quiet for
 * salons, clinics, studios, bakeries, shops and makers; Folio for classes
 * and yoga (no such template yet, so it is keyed for one); Live for gyms.
 * Any other template, the starter included, starts Quiet.
 *
 * One mapping, read by site creation (API) and the picker's "Suggested
 * for" (editor, U16).
 */
export const TEMPLATE_LOOKS: Readonly<Record<string, SiteLookId>> = {
    gym: "live",
    // The gym looks' own templates (DEC-317), each named after its look.
    ironworks: "ironworks",
    ring: "ring",
    flow: "flow",
    pulse: "pulse",
    club: "club",
    yoga: "folio",
    classes: "folio",
    salon: "quiet",
    clinic: "quiet",
    dietician: "quiet",
    studio: "quiet",
    bakery: "quiet",
    ceramics: "quiet",
    starter: "quiet",
    // The Complete template's profiles (KTD-7): keyed under the template,
    // never bare, since yoga, salon and clinic are template ids too.
    "complete:florist": "quiet",
    "complete:cafe": "live",
    "complete:pottery": "folio",
    "complete:yoga": "folio",
    "complete:salon": "quiet",
    "complete:clinic": "quiet",
};

/** The look a site made from `templateId` starts in. */
export function defaultLookForTemplate(
    templateId: string | null | undefined,
): SiteLookId {
    return templateId &&
        Object.prototype.hasOwnProperty.call(TEMPLATE_LOOKS, templateId)
        ? TEMPLATE_LOOKS[templateId]
        : "quiet";
}

/**
 * Who a template is for, in the words "Suggested for {industry}" ends
 * with in the editor's Look row (U16). Only templates with a trade: the
 * starter and the personal, writing and portfolio templates name none,
 * and their suggestion says only "Suggested".
 */
export const TEMPLATE_INDUSTRIES: Readonly<Record<string, string>> = {
    gym: "gyms",
    ironworks: "gyms",
    ring: "gyms",
    flow: "gyms",
    pulse: "gyms",
    club: "gyms",
    yoga: "yoga",
    classes: "classes",
    salon: "salons",
    clinic: "clinics",
    dietician: "dieticians",
    studio: "studios",
    bakery: "bakeries",
    ceramics: "makers",
};

/**
 * The look the editor suggests for a site made from `templateId`, and who
 * it is suggested for ("salons"), or null when the template names no
 * trade. The same look a new site starts in ({@link defaultLookForTemplate}).
 */
export function lookSuggestion(templateId: string | null | undefined): {
    look: SiteLookId;
    industry: string | null;
} {
    const industry =
        templateId &&
        Object.prototype.hasOwnProperty.call(TEMPLATE_INDUSTRIES, templateId)
            ? TEMPLATE_INDUSTRIES[templateId]
            : null;
    return { look: defaultLookForTemplate(templateId), industry };
}

/** The defaults a site in `look` starts from (absent: Classic). */
export function componentDefaults(
    look: SiteLookId | null | undefined,
): ComponentDefaults {
    return look ? LOOKS[look].components : CLASSIC_COMPONENTS;
}

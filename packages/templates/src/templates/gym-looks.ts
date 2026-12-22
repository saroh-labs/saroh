import type { GymLookId } from "@saroh/block-contract";

import type {
    TemplateContext,
    TemplateManifest,
    TemplatePage,
    TemplateSection,
    TemplateStyle,
} from "../manifest";
import { isContentBuilder } from "../manifest";
import type { GymLookPhoto } from "./gym-look-photos";
import { GYM_LOOK_PHOTOS } from "./gym-look-photos";
import { starterBooks, starterLine, starterServiceIds } from "./starter-v4";

/**
 * The five gym templates (DEC-317): Ironworks, Ring, Flow, Pulse and Club.
 * One structure, the boards' (`FD-VT-*`), on the blocks every site has and
 * the APIs they already read: the hero, the first class free, the classes
 * (the business's own services), this week's timetable, memberships with
 * class packs under them, the coaches, a band of numbers, the room, what
 * members say, where to find it, questions, and a closing call. Each is
 * dressed by its own look (`LOOKS.<id>` in `@saroh/block-contract`): its
 * faces, corners, hover and motion, and by its own colourway here.
 *
 * Every word is the merchant's to change in the editor. What only the
 * business can say (its coaches, its numbers, what members said, the
 * answers to its questions) starts as a placeholder that says what to
 * write, so nothing invented reaches a live site (KTD-6); the boards'
 * sample words are drawn only in the gallery (`GYM_LOOK_GALLERY_SAMPLES`).
 * Every photo slot starts with a free-licence Unsplash photo
 * (`gym-look-photos.ts`, credited there), its brief kept beside it as the
 * editor's hint for the owner's own picture.
 *
 * Parts that read a module appear only while it is on: classes and the
 * timetable with Appointments, memberships with Payments, packs with Class
 * packs. A button goes only to a page that is on: Book a free class while
 * the business takes bookings, else Get in touch.
 *
 * The boards' batches ("Same time, same crew") are the timetable's
 * `batches` look (DEC-315): the business's weekly batches, joined once, and
 * nothing at all until it makes one. Not drawn: the hero's scrolling
 * marquee of disciplines, a loop DEC-172 keeps off a merchant's site.
 */

const APPOINTMENTS = "APPOINTMENTS";
const PAYMENTS = "PAYMENTS";
const CLASS_PACKS = "CLASS_PACKS";

function modulesOn(ctx: TemplateContext): string[] {
    const { modules } = ctx as { modules?: unknown };
    return Array.isArray(modules)
        ? modules.filter((m): m is string => typeof m === "string")
        : [];
}

const on = (key: string) => (ctx: TemplateContext) =>
    modulesOn(ctx).includes(key);
const classesOn = on(APPOINTMENTS);
const plansOn = on(PAYMENTS);
const packsOn = on(CLASS_PACKS);

/** Book while the business takes bookings, else the Contact page. */
function action(ctx: TemplateContext): { label: string; href: string } {
    return starterBooks(ctx)
        ? { label: "Book a free class", href: "/book" }
        : { label: "Get in touch", href: "/contact" };
}

/** One look's words, where the boards differ. */
export interface GymLookWords {
    /** `eyebrow`: the small label over the headline, where the board has one. */
    hero: { heading: string; line: string; brief: string; eyebrow?: string };
    firstClass: {
        heading: string;
        intro: string;
        steps: readonly string[];
        eyebrow?: string;
    };
    /** The batches' heading and line, where the board words them. */
    batches?: { heading: string; intro: string };
    classes: { heading: string; intro: string };
    timetable: { heading: string; intro: string };
    /** `nav`: the menu's word for them, where the board says its own. */
    memberships: { heading: string; intro: string; nav?: string };
    coaches: string;
    numbers: string;
    room: string;
    members: string;
    visit: string;
    questions: string;
    closing: { heading: string; text: string };
    briefs: { coach: string; room: string; closing: string; classes: string };
}

/** A look's template: its id is its look's (`TEMPLATE_LOOKS`). */
interface GymLookSpec {
    id: GymLookId;
    name: string;
    description: string;
    sample: { name: string; host: string };
    /** The band behind the first class free, as its board draws it. */
    firstClassBand?: "inverse" | "accent";
    /** The coaches as names beside one big photo, where the board draws it. */
    coachesRoster?: boolean;
    /** The header over the opening photo, as the board draws it. */
    headerOverPhoto?: boolean;
    /** The timetable's link to its own page, where the board has one. */
    weekLink?: string;
    /** Places left said from this many down, where the board says more. */
    placesFrom?: number;
    /** The small label over a section's heading, where the board has one (Pulse). */
    eyebrows?: Readonly<Partial<Record<string, string>>>;
    /** The header's main button in the board's words ("Book a free class"). */
    actionWord?: string;
    /** The numbers before the memberships, where the board counts them there (Ring). */
    numbersBeforePlans?: boolean;
    /** How many coaches the board draws, where it is fewer than four (Ring's three). */
    coachCount?: number;
    words: GymLookWords;
    style: TemplateStyle;
}

/** A template photo as a block's image, on the deployment's media host;
 * none where the context has no host (the slot keeps its brief). */
const image = (ctx: TemplateContext, p: GymLookPhoto) =>
    ctx.mediaBase
        ? {
              src: `${ctx.mediaBase.replace(/\/+$/, "")}/${p.key}`,
              alt: p.alt,
              width: p.width,
              height: p.height,
              ...(p.focus ? { focus: p.focus } : {}),
          }
        : undefined;

/** The coaches, as placeholders the owner writes over (never invented). */
function coaches(
    ctx: TemplateContext,
    brief: string,
    photos: readonly GymLookPhoto[],
    count = 4,
) {
    const people = [
        {
            name: "Your head coach",
            role: "What they coach",
            bio: "A placeholder. Say what they coach, how long they have done it and what a first session with them is like.",
        },
        {
            name: "Your second coach",
            role: "What they coach",
            bio: "A placeholder. Add one of these for each coach, or remove the ones you do not need.",
        },
        {
            name: "Your third coach",
            role: "What they coach",
            bio: "A placeholder. One or two lines a visitor would remember them by.",
        },
        {
            name: "Your fourth coach",
            role: "What they coach",
            bio: "A placeholder. If you coach alone, keep only the first and make it you.",
        },
    ].map((p, i) => ({
        ...p,
        image: image(ctx, photos[i]),
        imageBrief: brief,
    }));
    const [first, ...rest] = people.slice(0, count);
    return { ...first, people: rest };
}

/** The numbers band: what to write, in the check's words. */
const NUMBERS = [
    { value: "Your first number", title: "Say what it counts, like coaches" },
    { value: "Your second number", title: "Say what it counts, like classes" },
    { value: "Your third number", title: "Say when you open each day" },
    { value: "Your fourth number", title: "Say the year you opened" },
] as const;

/** Questions every gym is asked; the answers are the owner's. */
const QUESTIONS = [
    {
        question: "I have never done this before. Can I join?",
        answer: "Say who your classes are for, and how a first-timer starts.",
    },
    {
        question: "What should I bring?",
        answer: "Say what to wear and bring, and what you have there: lockers, showers, water.",
    },
    {
        question: "Can I pause or cancel my membership?",
        answer: "Say how pausing and cancelling work, and the notice you need.",
    },
] as const;

/** What members say: placeholders until a member says you may use theirs. */
const QUOTES = [
    {
        quote: "A placeholder. Paste a member's own words here, once they say you may use them.",
        name: "Your member's name",
        role: "Member since",
    },
    {
        quote: "A placeholder. A second member, in a line or two.",
        name: "Your member's name",
        role: "Member since",
    },
    {
        quote: "A placeholder. A third, or remove this one.",
        name: "Your member's name",
        role: "Member since",
    },
] as const;

/** The Home page, top to bottom in the boards' order. */
function home(spec: GymLookSpec): TemplatePage {
    const weekLink = spec.weekLink ? { weekLinkLabel: spec.weekLink } : {};
    const { words } = spec;
    const photos = GYM_LOOK_PHOTOS[spec.id];
    const sections: TemplateSection[] = [
        {
            type: "hero",
            contractVersion: 1,
            content: (ctx: TemplateContext) => {
                const go = action(ctx);
                return {
                    variant: "fullBleed",
                    ...(words.hero.eyebrow
                        ? { eyebrow: words.hero.eyebrow }
                        : {}),
                    heading: words.hero.heading,
                    subheading: starterLine(ctx) ?? words.hero.line,
                    cta: { ...go, style: "primary" },
                    ...(classesOn(ctx)
                        ? {
                              secondaryCta: {
                                  label: "See the timetable",
                                  href: "#timetable",
                              },
                          }
                        : {}),
                    image: image(ctx, photos.hero),
                    imageBrief: words.hero.brief,
                };
            },
        },
        {
            type: "features",
            contractVersion: 1,
            content: (ctx: TemplateContext) => {
                const go = action(ctx);
                return {
                    variant: "steps",
                    anchor: "first-class",
                    ...(words.firstClass.eyebrow
                        ? { eyebrow: words.firstClass.eyebrow }
                        : {}),
                    ...(spec.firstClassBand
                        ? { band: spec.firstClassBand }
                        : {}),
                    heading: words.firstClass.heading,
                    intro: words.firstClass.intro,
                    items: words.firstClass.steps.map((title) => ({
                        title,
                    })),
                    button: {
                        label: go.label,
                        action: { kind: "url", href: go.href },
                        style: "primary",
                    },
                };
            },
        },
        {
            type: "servicesList",
            contractVersion: 1,
            when: starterBooks,
            content: (ctx: TemplateContext) => {
                const ids = starterServiceIds(ctx);
                // Each class's card starts on one of the look's photos, in
                // order; the owner swaps in their own (the brief says what).
                const cards = ids.flatMap((serviceId, i) => {
                    const img = image(
                        ctx,
                        photos.classes[i % photos.classes.length],
                    );
                    return img ? [{ serviceId, image: img }] : [];
                });
                return {
                    variant: "photoCards",
                    anchor: "classes",
                    navLabel: "Classes",
                    heading: words.classes.heading,
                    intro: words.classes.intro,
                    serviceIds: ids,
                    ...(cards.length > 0 ? { photos: cards } : {}),
                    imageBrief: words.briefs.classes,
                };
            },
        },
        {
            type: "timetable",
            contractVersion: 1,
            when: classesOn,
            content: {
                variant: "days",
                anchor: "timetable",
                navLabel: "Timetable",
                title: words.timetable.heading,
                intro: words.timetable.intro,
                showTrainer: true,
                showPlacesLeft: true,
                placesFrom: spec.placesFrom ?? 2,
                ...weekLink,
            },
        },
        {
            type: "timetable",
            contractVersion: 1,
            when: classesOn,
            content: {
                variant: "batches",
                anchor: "batches",
                title: words.batches?.heading ?? "Same time, same crew",
                intro:
                    words.batches?.intro ??
                    "Join a batch once and your place is kept every week. Or book a single class.",
            },
        },
        {
            type: "plans",
            contractVersion: 1,
            when: plansOn,
            content: (ctx: TemplateContext) => ({
                variant: "default",
                anchor: "membership",
                navLabel: words.memberships.nav ?? "Membership",
                title: words.memberships.heading,
                intro: words.memberships.intro,
                highlight: "none",
                ...(packsOn(ctx) ? { show: "both" } : {}),
            }),
        },
        {
            type: "packs",
            contractVersion: 1,
            when: (ctx) => packsOn(ctx) && !plansOn(ctx),
            content: {
                variant: "default",
                anchor: "membership",
                navLabel: words.memberships.nav ?? "Membership",
                title: words.memberships.heading,
            },
        },
        {
            type: "person",
            contractVersion: 1,
            content: (ctx: TemplateContext) => ({
                variant: spec.coachesRoster ? "roster" : "team",
                anchor: "coaches",
                navLabel: "Coaches",
                title: words.coaches,
                ...coaches(
                    ctx,
                    words.briefs.coach,
                    photos.coaches,
                    spec.coachCount,
                ),
            }),
        },
        {
            type: "features",
            contractVersion: 1,
            content: {
                variant: "band",
                heading: words.numbers,
                items: NUMBERS.map((n) => ({ ...n })),
            },
        },
        {
            type: "gallery",
            contractVersion: 2,
            content: (ctx: TemplateContext) => ({
                variant: "lookbook",
                title: words.room,
                images: photos.room.flatMap((p) => image(ctx, p) ?? []),
                imageBrief: words.briefs.room,
            }),
        },
        {
            type: "testimonials",
            contractVersion: 1,
            content: {
                variant: "leadQuote",
                heading: words.members,
                items: QUOTES.map((q) => ({ ...q })),
            },
        },
        {
            type: "visitUs",
            contractVersion: 1,
            when: (ctx) => ctx.hasPlace === true,
            content: {
                variant: "map",
                anchor: "visit",
                navLabel: "Visit",
                title: words.visit,
                showMap: true,
                showHours: true,
            },
        },
        {
            type: "hours",
            contractVersion: 1,
            when: (ctx) => ctx.hasPlace !== true,
            content: {
                anchor: "visit",
                navLabel: "Visit",
                title: words.visit,
                groupDays: true,
            },
        },
        {
            type: "faq",
            contractVersion: 1,
            content: {
                variant: "split",
                heading: words.questions,
                showAsk: true,
                items: QUESTIONS.map((q) => ({ ...q })),
            },
        },
        {
            type: "cta",
            contractVersion: 2,
            content: (ctx: TemplateContext) => {
                const go = action(ctx);
                return {
                    variant: "photo",
                    heading: words.closing.heading,
                    text: words.closing.text,
                    label: go.label,
                    action: { kind: "url", href: go.href },
                    style: "primary",
                    image: image(ctx, photos.closing),
                    imageBrief: words.briefs.closing,
                };
            },
        },
    ];
    // Ring's board counts its numbers before the memberships.
    if (spec.numbersBeforePlans) {
        const band = sections.findIndex(
            (s) => (s.content as { variant?: string }).variant === "band",
        );
        const [numbers] = sections.splice(band, 1);
        const plans = sections.findIndex((s) => s.type === "plans");
        sections.splice(plans, 0, numbers);
    }
    return {
        path: "/",
        title: "Home",
        isHome: true,
        inMenu: true,
        sections: withEyebrows(sections, spec.eyebrows),
    };
}

/**
 * A look's small labels over its headings (Pulse's board): by the
 * section's anchor, or its type where it has none. A section that words
 * its own eyebrow keeps it.
 */
function withEyebrows(
    sections: TemplateSection[],
    eyebrows: GymLookSpec["eyebrows"],
): TemplateSection[] {
    if (!eyebrows) return sections;
    type Content = Record<string, unknown>;
    const label = (type: string, content: Content): Content => {
        const anchor =
            typeof content.anchor === "string" ? content.anchor : type;
        const eyebrow = content.eyebrow ?? eyebrows[anchor];
        return eyebrow ? { ...content, eyebrow } : content;
    };
    return sections.map((s): TemplateSection => {
        const build = s.content;
        return {
            ...s,
            content: isContentBuilder(build)
                ? (ctx: TemplateContext) => label(s.type, build(ctx) as Content)
                : label(s.type, build as Content),
        };
    });
}

/** The page's h1 for a page that goes straight to its list. */
const pageTop = (heading: string): TemplateSection => ({
    type: "hero",
    contractVersion: 1,
    content: { variant: "none", heading, titleVisible: false },
});

/** The name left, the menu, Sign in and Book right; the footer in columns. */
const CHROME = { header: "split", footer: "columns" } as const;

function gymLookTemplate(spec: GymLookSpec): TemplateManifest {
    const homePage = home(spec);
    const sectionOf = (type: string) =>
        homePage.sections.find((s) => s.type === type);
    const timetable = sectionOf("timetable");
    const people = sectionOf("person");
    return {
        id: spec.id,
        version: 1,
        name: spec.name,
        description: spec.description,
        slug: spec.id,
        kinds: ["gym"],
        shape: "services",
        sample: spec.sample,
        uses: [APPOINTMENTS, PAYMENTS, CLASS_PACKS],
        styles: [
            {
                id: spec.id,
                name: spec.name,
                style: {
                    ...spec.style,
                    chrome: {
                        ...CHROME,
                        ...(spec.headerOverPhoto
                            ? { header: "overPhoto" as const }
                            : {}),
                        ...(spec.actionWord
                            ? { words: { action: spec.actionWord } }
                            : {}),
                    },
                },
            },
        ],
        footer: { lineFrom: starterLine, layout: "left" },
        modulePages: [
            { kind: "BOOK", when: starterBooks },
            { kind: "PRICES", when: (ctx) => plansOn(ctx) || packsOn(ctx) },
            { kind: "CONTACT" },
        ],
        pages: [
            homePage,
            ...(timetable
                ? [
                      {
                          path: "/timetable",
                          title: "Timetable",
                          inMenu: true,
                          when: classesOn,
                          sections: [
                              pageTop("Timetable"),
                              {
                                  ...timetable,
                                  when: undefined,
                                  // Said, not blank, with no classes yet.
                                  content: {
                                      ...(timetable.content as Record<
                                          string,
                                          unknown
                                      >),
                                      emptyText:
                                          "No classes on the timetable this week. Ask us when the next one is.",
                                      // The page itself: no link to it.
                                      weekLinkLabel: undefined,
                                  },
                              },
                          ],
                      },
                  ]
                : []),
            ...(people
                ? [
                      {
                          path: "/coaches",
                          title: "Coaches",
                          inMenu: true,
                          sections: [pageTop("Coaches"), people],
                      },
                  ]
                : []),
        ],
    };
}

export const ironworksTemplate = gymLookTemplate({
    id: "ironworks",
    coachesRoster: true,
    headerOverPhoto: true,
    actionWord: "Book a free class",
    weekLink: "Full week timetable",
    // Its board says every class's places (the contract's most, 10).
    placesFrom: 10,
    // Its display headings break where the board breaks them (a new line
    // in the words; Ironworks sets them pre-line, every other look as one).
    name: "Ironworks",
    description:
        "For a strength gym or lifting club: raw and loud, square and condensed, with the week's coached sessions, memberships, the coaches and the first class free.",
    sample: { name: "Ironworks Strength Club", host: "ironworks.saroh.app" },
    firstClassBand: "inverse",
    words: {
        hero: {
            heading: "Built under the bar.",
            line: "Coached strength training for every level, from your first deadlift to your first meet.",
            brief: "A lifter setting up a heavy deadlift in a dark gym",
            eyebrow: "Powerlifting · Strength · Open gym",
        },
        firstClass: {
            eyebrow: "New here",
            heading: "First class\nfree.",
            intro: "One coached session with a coach beside you. We check how you move, set your starting weights and show you round.",
            steps: [
                "Any level, any age over 16",
                "60 minutes, one-to-one or in a small group",
                "Bring shoes and water, we have the rest",
            ],
        },
        classes: {
            heading: "Four ways\nto get strong",
            intro: "Pick one or mix them. Every membership opens all four.",
        },
        timetable: {
            heading: "This week\non the floor",
            intro: "Book a place in a coached session. Members book free; guests pay at the door.",
        },
        batches: {
            heading: "Same time,\nsame crew",
            intro: "Join a batch and your place is held every session. Use your membership.",
        },
        memberships: {
            heading: "Memberships",
            intro: "Every way in, and what it costs.",
            nav: "Memberships",
        },
        coaches: "The coaches",
        numbers: "In numbers",
        room: "The room",
        members: "Members",
        visit: "Find us",
        questions: "Before\nyou come",
        closing: {
            heading: "Your first\nsession\nis on us.",
            text: "Book a free class, or ask us anything first.",
        },
        briefs: {
            coach: "The coach mid-cue beside a loaded bar, in black and white",
            room: "The platforms and racks from the back of the room, chalk in the air",
            closing: "A lifter's hands gripping a loaded barbell on the floor",
            classes: "One lifter mid-rep in the class, in black and white",
        },
    },
    style: {
        colours: {
            pageGround: "slate",
            text: "chalk",
            accent: "moss",
            heroBackground: "shadow",
            ctaBand: "graphite",
            footer: "ink",
        },
        palette: {
            bg: "#0E0E0E",
            surface: "#1A1A1A",
            fg: "#F2F0EA",
            body: "#C9C6BE",
            muted: "#A8A59D",
            border: "#3A3A3A",
            accent: "#D4FF3A",
            accentFg: "#0E0E0E",
            // The lime is a fill and a mark, never a dimmer chalk: links
            // read in it too, at 15:1 on the page.
            accentText: "#D4FF3A",
            heroBg: "#0E0E0E",
            heroFg: "#F2F0EA",
            ctaBg: "#F2F0EA",
            ctaFg: "#0E0E0E",
            footerBg: "#0E0E0E",
            footerFg: "#F2F0EA",
        },
    },
});

export const ringTemplate = gymLookTemplate({
    id: "ring",
    name: "Ring",
    description:
        "For a boxing, kickboxing or martial arts gym: a fight card in red, with the week's classes, memberships, the coaches and the first round free.",
    sample: { name: "Southpaw Boxing Co.", host: "southpaw.saroh.app" },
    firstClassBand: "accent",
    // As its board draws it (22 Dec, `looks/ring` in site-blocks): the
    // header over the opening photo, every class's places, the week's own
    // page linked, the numbers before the memberships, and its display
    // headings broken where the board breaks them (a new line in the words).
    headerOverPhoto: true,
    weekLink: "Full week timetable",
    placesFrom: 10,
    numbersBeforePlans: true,
    // Its board: three coaches in a row, and the header's button in the
    // opening's words.
    coachCount: 3,
    actionWord: "Book a free class",
    words: {
        hero: {
            heading: "Hands up.\n*Chin down.*",
            line: "Classes for first-timers and fighters, with gloves and wraps lent for your first session.",
            brief: "A boxer throwing a straight right in a dark gym",
            eyebrow: "Boxing · Kickboxing · MMA",
        },
        firstClass: {
            eyebrow: "New to boxing",
            heading: "First round\nis free.",
            intro: "One full class with a coach watching your stance. We lend you gloves and wraps.",
            steps: [
                "No experience needed",
                "No sparring in your first month",
                "Showers and lockers on site",
            ],
        },
        classes: {
            heading: "Four ways\n*to fight*",
            intro: "Start with any of them. Coaches move you up when you are ready, never before.",
        },
        timetable: {
            heading: "This week's\ncard",
            intro: "Book your place in a class. Members book free; guests pay at the front desk.",
        },
        batches: {
            heading: "Your corner,\nevery week",
            intro: "Join a batch and your place is held every session. It comes with your membership.",
        },
        memberships: {
            heading: "Memberships",
            intro: "Every way in, and what it costs.",
            nav: "Memberships",
        },
        coaches: "In your\ncorner",
        numbers: "In numbers",
        room: "Inside\n*the gym*",
        members: "Members",
        visit: "Find\nthe ring",
        questions: "Before\nround one",
        closing: {
            heading: "Step\nin.",
            text: "Your first round is free. Book a class, or ask us anything first.",
        },
        briefs: {
            coach: "The coach holding pads, arms up, gym lights behind",
            room: "The ring and heavy bags from ringside, ropes in the foreground",
            closing: "Taped hands in a guard, close up, a dark background",
            classes: "A fighter mid-combination on the pads, the coach holding",
        },
    },
    style: {
        colours: {
            pageGround: "slate",
            text: "chalk",
            accent: "rose",
            heroBackground: "shadow",
            ctaBand: "clay",
            footer: "ink",
        },
        palette: {
            bg: "#111111",
            surface: "#1E1E1E",
            fg: "#EDE7DC",
            body: "#CFC8BB",
            muted: "#ABA396",
            border: "#3A3A3A",
            // The board's bright red, which a link reads in at 4.5:1 on the
            // near-black page; its fill takes dark words for the same reason.
            // Ring's own sections fill with the board's deeper red under
            // white words: the closing band's pair below.
            accent: "#FF5247",
            accentFg: "#111111",
            heroBg: "#111111",
            heroFg: "#EDE7DC",
            ctaBg: "#DA2A22",
            ctaFg: "#FFFFFF",
            footerBg: "#111111",
            footerFg: "#EDE7DC",
        },
    },
});

/**
 * What Flow's board draws that the shared Home does not say (DEC-317, 22
 * Dec 2026), laid over its Home's sections: a small label over each
 * heading, a line under each first-class step and a photo beside them,
 * three teachers, and a caption among the studio's photos.
 */
const FLOW_STEP_LINES = [
    "Morning or evening, any day of the week.",
    "Mats, blocks and straps are here. Bring water.",
    "Meet your teacher and ask anything.",
] as const;

function flowBoard(template: TemplateManifest): TemplateManifest {
    const photos = GYM_LOOK_PHOTOS.flow;
    type Words = Record<string, unknown>;
    const over = (
        section: TemplateSection,
        more: (content: Words, ctx: TemplateContext) => Words,
    ): TemplateSection => ({
        ...section,
        content: (ctx: TemplateContext) => {
            const content = (
                typeof section.content === "function"
                    ? (section.content as (ctx: TemplateContext) => unknown)(
                          ctx,
                      )
                    : section.content
            ) as Words;
            return { ...content, ...more(content, ctx) };
        },
    });
    const eyebrow = (words: string) => () => ({ eyebrow: words });
    const board = (section: TemplateSection): TemplateSection => {
        const variant =
            typeof section.content === "function"
                ? undefined
                : (section.content as Words).variant;
        switch (section.type) {
            case "hero":
                return over(section, (c) =>
                    c.secondaryCta
                        ? {
                              secondaryCta: {
                                  ...(c.secondaryCta as Words),
                                  label: "See this week",
                              },
                          }
                        : {},
                );
            case "features":
                // The numbers band is written whole; the steps are built.
                return variant === "band"
                    ? section
                    : over(section, (c, ctx) => ({
                          items: (c.items as Words[]).map((item, i) => ({
                              ...item,
                              body: FLOW_STEP_LINES[i],
                          })),
                          note: "One free class per person",
                          // The fourth teacher's photo: Flow draws three.
                          image: image(ctx, photos.coaches[3]),
                          imageBrief:
                              "Someone sitting quietly on a mat in a calm, bright room",
                      }));
            case "servicesList":
                return over(section, eyebrow("Classes"));
            case "timetable":
                return over(
                    section,
                    eyebrow(variant === "batches" ? "Batches" : "This week"),
                );
            case "plans":
            case "packs":
                return over(section, () => ({
                    eyebrow: "Memberships",
                    navLabel: "Memberships",
                    // Its board's buttons say only this.
                    buttonLabel: section.type === "plans" ? "Join" : "Buy",
                }));
            case "person":
                return over(section, (c) => ({
                    eyebrow: "Teachers",
                    navLabel: "Teachers",
                    people: (c.people as unknown[]).slice(0, 2),
                }));
            case "gallery":
                return over(section, () => ({
                    intro: "Morning light, 7:10 am.",
                }));
            case "visitUs":
            case "hours":
                return over(section, eyebrow("Visit"));
            case "faq":
                return over(section, eyebrow("Questions"));
            default:
                return section;
        }
    };
    return {
        ...template,
        pages: template.pages.map((page) =>
            page.isHome
                ? { ...page, sections: page.sections.map(board) }
                : page,
        ),
    };
}

const flowBase = gymLookTemplate({
    id: "flow",
    headerOverPhoto: true,
    actionWord: "Book a free class",
    // Its board says every class's places (the contract's most, 10).
    placesFrom: 10,
    name: "Flow",
    description:
        "For a yoga, pilates or breathwork studio: calm and warm, a light serif over soft photos, with the week's classes, memberships, the teachers and the first class free.",
    sample: { name: "Still Water Yoga", host: "stillwater.saroh.app" },
    words: {
        hero: {
            heading: "Come as\nyou are.\n*Leave lighter.*",
            line: "Small classes and unhurried teachers, in a quiet room.",
            eyebrow: "Yoga · Pilates · Breathwork",
            brief: "The studio in morning light, mats laid out, nobody posing",
        },
        firstClass: {
            eyebrow: "Your first class",
            heading: "Your first class\n*is on us.*",
            intro: "New here? Come once, free, and see if the room suits you. No card needed to book.",
            steps: [
                "Pick any beginner class",
                "Arrive ten minutes early",
                "Stay for chai",
            ],
        },
        classes: {
            heading: "Four ways *in.*",
            // Its board says the classes without a line over them.
            intro: "",
        },
        timetable: {
            heading: "Find your *hour.*",
            intro: "",
        },
        batches: {
            heading: "Same time,\n*every week.*",
            intro: "A fixed slot, the same teacher and the same faces. The easiest way to keep coming back.",
        },
        memberships: {
            heading: "Practise *often.*",
            intro: "Cancel any time from your account.",
        },
        coaches: "The people *in the room.*",
        numbers: "In numbers",
        room: "The studio",
        members: "From the mat",
        visit: "Come and\n*find us.*",
        questions: "Before *you come.*",
        closing: {
            heading: "Roll out a mat\n*with us.*",
            text: "Your first class is free. Pick a time that suits you this week.",
        },
        briefs: {
            coach: "The teacher mid-class, kneeling beside a student, soft light",
            room: "Mats and blocks by a tall window, early light on the floor",
            closing:
                "A student resting on a mat at the end of class, eyes closed",
            classes: "One student holding a pose, soft window light",
        },
    },
    style: {
        colours: {
            pageGround: "bone",
            text: "ink",
            accent: "clay",
            heroBackground: "shadow",
            ctaBand: "clay",
            footer: "ink",
        },
        palette: {
            bg: "#F8F3EB",
            surface: "#FFFFFF",
            fg: "#1F1B16",
            body: "#4A4038",
            muted: "#5A5048",
            border: "#D8CBB6",
            accent: "#A94A28",
            accentFg: "#FFFFFF",
            heroBg: "#1F1B16",
            heroFg: "#F8F3EB",
            ctaBg: "#A94A28",
            ctaFg: "#FFFFFF",
            footerBg: "#1F1B16",
            footerFg: "#F1E9DC",
        },
    },
});

export const flowTemplate = flowBoard(flowBase);

export const pulseTemplate = gymLookTemplate({
    id: "pulse",
    name: "Pulse",
    description:
        "For a dance, Zumba or HIIT studio: loud colour and heavy capitals, with the week's classes, memberships, the instructors and the first class free.",
    sample: { name: "Pulse Dance Studio", host: "pulsedance.saroh.app" },
    firstClassBand: "inverse",
    headerOverPhoto: true,
    // Its board says every class's places (the contract's most, 10).
    placesFrom: 10,
    // Its board's header button says the opening's words.
    actionWord: "Book a free class",
    // Its board labels most sections over their headings.
    eyebrows: {
        classes: "Classes",
        timetable: "This week",
        batches: "Batches",
        membership: "Memberships",
        coaches: "Coaches",
        visit: "Visit",
        faq: "Questions",
    },
    // Its display headings break where the board breaks them (a new line
    // in the words; Pulse sets them pre-line).
    words: {
        hero: {
            eyebrow: "Dance · Zumba · HIIT",
            heading: "Move to\nthe beat.",
            line: "Classes all week on one big floor. Come as you are, leave out of breath and grinning.",
            brief: "A dancer mid-jump in a bright white room",
        },
        firstClass: {
            eyebrow: "New here",
            heading: "Your first\nclass\n*is on us.*",
            intro: "Pick any class this week. Just turn up and move.",
            steps: [
                "Any style, any level",
                "A coach shows you around before class",
                "Stay for the next one if you love it",
            ],
        },
        classes: {
            heading: "Find your\nmove.",
            intro: "Every style, one floor. Tap a style to see when it runs this week.",
        },
        timetable: {
            heading: "Timetable",
            // Its board sets no line under the heading: the filter sits there.
            intro: "",
        },
        batches: {
            heading: "Same time,\nsame crew.",
            intro: "Join a batch and keep your spot every week. Missed a day? Swap into any other class.",
        },
        memberships: {
            heading: "Pick your pace.",
            intro: "Pause or cancel from your account.",
        },
        coaches: "The people\nwho set the beat.",
        numbers: "In numbers",
        room: "On the floor",
        members: "Members",
        visit: "Find the\nfloor.",
        questions: "Before\nyou come.",
        closing: {
            heading: "See you\non the floor.",
            text: "Your first class is free. Pick a time that suits you.",
        },
        briefs: {
            coach: "The instructor mid-move in front of the class, arms up",
            room: "The class mid-routine on the sprung floor, coloured lights",
            closing:
                "Dancers mid-jump, caught in the air, a bright wall behind",
            classes: "One dancer mid-move in the class, coloured light",
        },
    },
    style: {
        colours: {
            pageGround: "slate",
            text: "chalk",
            accent: "rose",
            heroBackground: "shadow",
            ctaBand: "plum",
            footer: "ink",
        },
        palette: {
            bg: "#14092F",
            surface: "#22134F",
            fg: "#FFFFFF",
            body: "#E4DDFA",
            muted: "#C9BFEF",
            border: "#3A2A73",
            accent: "#FF3D8B",
            accentFg: "#14092F",
            heroBg: "#14092F",
            heroFg: "#FFFFFF",
            ctaBg: "#6C2BD9",
            ctaFg: "#FFFFFF",
            footerBg: "#0C051F",
            footerFg: "#FFFFFF",
        },
    },
});

/**
 * What Club's board draws that the shared Home does not word (DEC-317, 22
 * Dec 2026): a small label over each section's heading, and the hero's
 * second button to the memberships.
 */
const CLUB_LABELS: Readonly<Record<string, string>> = {
    "features:steps": "First visit",
    "timetable:days": "This week",
    "timetable:batches": "Standing sessions",
    "plans:default": "Membership",
    "packs:default": "Membership",
    "person:roster": "Coaches",
    "visitUs:map": "Visit",
    "hours:undefined": "Visit",
    "faq:split": "Questions",
};

/** Its buttons' words, where the board says them shorter. */
const CLUB_BUTTONS: Readonly<Record<string, string>> = {
    servicesList: "Explore",
    plans: "Join",
    packs: "Buy",
};

/** Its menu's words: the floors are "The club", the week "Classes". */
const CLUB_NAV: Readonly<Record<string, string>> = {
    servicesList: "The club",
    timetable: "Classes",
};

function clubContent(
    type: string,
    content: Record<string, unknown>,
    ctx?: TemplateContext,
): Record<string, unknown> {
    const eyebrow = CLUB_LABELS[`${type}:${String(content.variant)}`];
    const button = CLUB_BUTTONS[type];
    return {
        ...content,
        ...(eyebrow ? { eyebrow } : {}),
        ...(button ? { buttonLabel: button } : {}),
        ...(CLUB_NAV[type] && content.navLabel
            ? { navLabel: CLUB_NAV[type] }
            : {}),
        ...(type === "hero" && content.secondaryCta && ctx && plansOn(ctx)
            ? {
                  secondaryCta: {
                      label: "See membership",
                      href: "#membership",
                  },
              }
            : {}),
    };
}

/** Club's template with its board's labels on every page's sections. */
function clubBoard(manifest: TemplateManifest): TemplateManifest {
    return {
        ...manifest,
        pages: manifest.pages.map((page) => ({
            ...page,
            sections: page.sections.map((s) => {
                const { content } = s;
                return {
                    ...s,
                    content: isContentBuilder(content)
                        ? (ctx: TemplateContext) =>
                              clubContent(
                                  s.type,
                                  content(ctx) as Record<string, unknown>,
                                  ctx,
                              )
                        : clubContent(
                              s.type,
                              content as Record<string, unknown>,
                          ),
                };
            }),
        })),
    };
}

export const clubTemplate = clubBoard(
    gymLookTemplate({
        id: "club",
        coachesRoster: true,
        headerOverPhoto: true,
        // Its board says every class's places (the contract's most, 10).
        placesFrom: 10,
        // Its headings break where the board breaks them (a new line in the
        // words, which Club's own sections keep).
        name: "Club",
        description:
            "For a premium club or personal training studio: quiet luxury, a fine serif and plenty of room, with the timetable, memberships, the coaches and a first visit free.",
        sample: { name: "Northfield Club", host: "northfield.saroh.app" },
        words: {
            hero: {
                heading: "Train well.\n*Recover* better.",
                line: "Strength, classes and recovery. Coached, calm and never crowded.",
                brief: "The training floor at dawn, empty, light through tall windows",
            },
            firstClass: {
                heading:
                    "Your first visit is on us. Come and train, *then decide.*",
                intro: "One free visit per person, booked online",
                steps: [
                    "A coach walks you round",
                    "Train a session or take any class",
                    "Stay for the recovery room after",
                ],
            },
            classes: {
                heading: "One club,\n*three floors.*",
                intro: "Most members use all three in a week. Your membership covers each one.",
            },
            timetable: {
                heading: "The *timetable.*",
                // Its board runs the days beside the heading, with no line.
                intro: "",
            },
            batches: {
                heading: "Same slot,\n*every week.*",
                intro: "Keep your place in a small group that meets at the same time with the same coach.",
            },
            memberships: {
                heading: "Choose *your club.*",
                intro: "Monthly. Pause or cancel from your account whenever you need to.",
            },
            coaches: "People who *know your name.*",
            numbers: "In numbers",
            room: "Inside the club",
            members: "Members",
            visit: "Visit\n*the club.*",
            questions: "Good to *know.*",
            closing: {
                heading: "Come and see\n*the club.*",
                text: "Your first visit is free, with a coach and the recovery room after.",
            },
            briefs: {
                coach: "The coach seated on a bench between sets, looking up",
                room: "A long row of machines by floor-to-ceiling windows",
                closing: "A quiet lounge corner with towels folded, warm light",
                classes:
                    "One member mid-session on the floor, the rest of the club soft behind",
            },
        },
        style: {
            colours: {
                pageGround: "bone",
                text: "ink",
                accent: "moss",
                heroBackground: "shadow",
                ctaBand: "graphite",
                footer: "ink",
            },
            palette: {
                bg: "#F3F0E8",
                surface: "#FBFAF6",
                fg: "#0F0F0E",
                body: "#3A3A36",
                muted: "#57534A",
                border: "#D6D1C4",
                accent: "#1F4D3A",
                accentFg: "#FFFFFF",
                heroBg: "#0F0F0E",
                heroFg: "#FBFAF6",
                ctaBg: "#1F4D3A",
                ctaFg: "#FFFFFF",
                footerBg: "#0F0F0E",
                footerFg: "#F3F0E8",
            },
        },
    }),
);

/** The five, in the order the picker offers them. */
export const GYM_LOOK_TEMPLATES: readonly TemplateManifest[] = [
    ironworksTemplate,
    ringTemplate,
    flowTemplate,
    pulseTemplate,
    clubTemplate,
];

/**
 * The boards' sample words for the gallery's renders only (KTD-6): the
 * coaches, the numbers and what members said, laid over the placeholders
 * by `gallery-patches.ts`. Invented people and figures; never on a site.
 */
export const GYM_LOOK_GALLERY_SAMPLES: Readonly<
    Record<
        GymLookId,
        {
            /** The footer's line in a render, in place of the owner's. */
            footer: string;
            place: string;
            /** The hero's small label and the visit's second line, where the board has them. */
            eyebrow?: string;
            visitLine?: string;
            /** The memberships' line as the board words it. */
            membershipsIntro?: string;
            /** The room's line beside its heading, where the board has one. */
            roomIntro?: string;
            /**
             * What each sample membership includes, where a board ticks it
             * off: a line, and the sample plans (by id) that have it.
             */
            includes?: readonly { label: string; plans: readonly string[] }[];
            coaches: readonly { name: string; role: string; bio: string }[];
            numbers: readonly { value: string; title: string }[];
            quotes: readonly { quote: string; name: string; role: string }[];
            questions: readonly { question: string; answer: string }[];
            /**
             * Club's board: its first visit's points (null where the
             * template's own stands) and its address.
             */
            steps?: readonly (string | null)[];
            visit?: { title: string; extraLine: string };
        }
    >
> = {
    ironworks: {
        visitLine:
            "Parking at the back. Two minutes from Huda City Centre metro.",
        membershipsIntro:
            "Billed monthly. Pause for up to a month a year. Cancel with 30 days' notice.",
        roomIntro: "4,000 sq ft · 8 platforms · 14 racks",
        footer: "Plot 18, Sector 44, Gurugram",
        place: "Coached barbell training in Sector 44, Gurugram. Every level, from your first deadlift to your first meet.",
        coaches: [
            {
                name: "Vikram Sethi",
                role: "Head coach · Powerlifting, 11 years under the bar",
                bio: "Vikram coaches the morning batch and Barbell basics. He has taken 40 members to their first meet.",
            },
            {
                name: "Meera Kapoor",
                role: "Strength · National-level deadlifter, teaches beginners best",
                bio: "Meera runs the powerlifting squad and the deadlift clinic. Ask her about your hip hinge.",
            },
            {
                name: "Arjun Rao",
                role: "Conditioning · Builds engines for footballers and runners",
                bio: "Arjun programmes lunch strength and the open gym hours. He writes every member a starting plan.",
            },
            {
                name: "Harpreet Singh",
                role: "Olympic lifting · Former state champion, patient with technique",
                bio: "Harpreet coaches snatch and clean and jerk from the bar up, and runs the weekend platform.",
            },
        ],
        numbers: [
            { value: "12", title: "Coaches on the floor" },
            { value: "8", title: "Competition platforms" },
            { value: "7", title: "Days a week, 6 am to 10 pm" },
            { value: "2019", title: "Lifting in Sector 44 since" },
        ],
        quotes: [
            {
                quote: "I couldn't deadlift my bodyweight. Eight months on I pulled 140 kg at my first meet.",
                name: "Aanya",
                role: "Member since 2025",
            },
            {
                quote: "The coaches watch every rep. Nobody here is scrolling between sets.",
                name: "Rohit",
                role: "Member since 2023",
            },
            {
                quote: "I train at 6 am before work and there is always a free rack.",
                name: "Kavya",
                role: "Member since 2024",
            },
        ],
        questions: [
            {
                question: "I have never lifted. Can I join?",
                answer: "Yes. Most members started with Barbell basics. Your free class sets your starting point, and a coach is with you every session until you are ready for open gym.",
            },
            {
                // Not the template's own question, so no sample word stays on a site.
                question: "What do I bring on day one?",
                answer: "Flat shoes, water and a towel. We have belts, chalk and lockers.",
            },
            {
                question: "Can I pause my membership?",
                answer: "Once a year for up to a month. Tell the front desk or message us on WhatsApp.",
            },
        ],
    },
    ring: {
        // Said after the name's own line in Ring's footer ("Boxing Co. · …").
        footer: "Indiranagar, Bengaluru",
        place: "Classes for first-timers and fighters, six days a week. Gloves and wraps on us for your first session.",
        eyebrow: "Boxing · Kickboxing · MMA · Indiranagar",
        visitLine: "Above the cycle shop. Five minutes from Indiranagar metro.",
        membershipsIntro:
            "Billed monthly. Freeze for up to a month a year. Cancel any time with 30 days' notice.",
        coaches: [
            {
                name: "Ayesha Khan",
                role: "Boxing · Former national team, runs every beginner class",
                bio: "Boxing fundamentals, Mon to Fri. Pad work, Tue and Thu 6:30 am.",
            },
            {
                name: "Ravi Kumar",
                role: "Kickboxing and MMA · 14 years, 22 amateur bouts",
                bio: "Kickboxing, Mon and Thu 6 pm. MMA, Mon and Fri. Weekend fight team.",
            },
            {
                name: "Daniel Thomas",
                role: "Fight fit · Strength coach, keeps the bag room honest",
                bio: "Fight fit, Mon, Wed and Thu. Morning strength batch.",
            },
        ],
        numbers: [
            { value: "9", title: "Coaches, all of them still compete" },
            { value: "2", title: "Full-size rings" },
            { value: "40", title: "Heavy bags" },
            { value: "6", title: "Days a week, 6 am to 10 pm" },
        ],
        quotes: [
            {
                quote: "I walked in scared of getting hit. Six months later I had my first bout.",
                name: "Sneha",
                role: "Member since 2025",
            },
            {
                quote: "Best workout in the city. The coaches learn your name in a week.",
                name: "Karthik",
                role: "Member since 2024",
            },
            {
                quote: "I come for Fight fit three mornings a week. No ego in the room.",
                name: "Priya",
                role: "Member since 2023",
            },
        ],
        questions: [
            {
                question: "Do I have to spar?",
                answer: "No. Sparring is optional and only after your coach says you are ready. Most members never spar and still train hard.",
            },
            {
                question: "What should I bring to the gym?",
                answer: "Training clothes, water and a towel. We lend gloves and wraps for your first month; after that most members buy their own.",
            },
            {
                question: "Can I freeze my membership?",
                answer: "Yes, once a year for up to a month. Message us on WhatsApp or tell the front desk.",
            },
        ],
    },
    flow: {
        footer: "Yoga and pilates in Koregaon Park.",
        eyebrow: "Koregaon Park · Pune",
        includes: (
            [
                ["Book up to a week ahead", ["eight", "mornings"]],
                ["Book two weeks ahead", ["unlimited"]],
                ["Reformer included", ["eight", "unlimited"]],
                ["Hatha and vinyasa", ["mornings"]],
                ["Bring a friend once a month", ["unlimited"]],
                ["Pause once a year", ["eight", "unlimited", "mornings"]],
            ] as const
        ).map(([label, plans]) => ({
            label,
            // The render's sample plans, monthly and quarterly.
            plans: plans.flatMap((id) => [`flow-${id}`, `flow-${id}-quarter`]),
        })),
        place: "Hatha, vinyasa and reformer pilates in a sunlit room above the lane. Small classes, unhurried teachers.",
        coaches: [
            {
                name: "Meera Kulkarni",
                role: "Teaches Hatha and Yin.",
                bio: "Twenty years on the mat, ten teaching in Pune.",
            },
            {
                name: "Kavya Shah",
                role: "Leads reformer pilates.",
                bio: "Former dancer, very particular about knees.",
            },
            {
                name: "Tara Menon",
                role: "Teaches vinyasa and breathwork.",
                bio: "Calm voice, strong sequences.",
            },
            {
                // On the Teachers page; Home draws three, as its board does.
                name: "Ira Joshi",
                role: "Teaches beginners.",
                bio: "The slow class everyone comes back for.",
            },
        ],
        numbers: [
            { value: "9", title: "teachers, all trained here" },
            { value: "38", title: "classes every week" },
            { value: "6:30", title: "first class, every morning" },
            { value: "14", title: "years in Koregaon Park" },
        ],
        quotes: [
            {
                quote: "I came for my back. *I stayed for the six-thirty class* and the people in it.",
                name: "Priya",
                role: "Member since 2022",
            },
            {
                quote: "Kavya fixes your form without ever making you feel watched.",
                name: "Rohan",
                role: "member",
            },
            {
                quote: "The one hour of my day nobody can reach me.",
                name: "Anjali",
                role: "member",
            },
        ],
        questions: [
            {
                question: "What should I bring to my first class?",
                answer: "Water and clothes you can move in. Mats, blocks, straps and towels are here, and there is a quiet place to change.",
            },
            {
                question: "I have never done yoga. Which class is for me?",
                answer: "Sunrise Hatha or Slow Flow. Tell your teacher it is your first time and they will offer easier options all the way through.",
            },
            {
                question: "Can I cancel a booking?",
                answer: "Yes. Cancel from your account up to two hours before class and the class goes back to your membership or pack.",
            },
        ],
    },
    pulse: {
        footer: "Dance, Zumba and HIIT in Bandra West, Mumbai.",
        place: "Forty classes a week on one big sprung floor. Come as you are, leave out of breath and grinning.",
        coaches: [
            {
                name: "Riya Menon",
                role: "Bollywood and contemporary",
                bio: "Ten years on stage before the studio.",
            },
            {
                name: "Kabir Shah",
                role: "HIIT and strength",
                bio: "Loud playlists, honest form checks.",
            },
            {
                name: "Anaya Rao",
                role: "Zumba",
                bio: "Turns a Monday morning into the best part of the week.",
            },
            {
                name: "Dev Patil",
                role: "Hip-hop and kids",
                bio: "Footwork first, freestyle always.",
            },
        ],
        numbers: [
            { value: "40+", title: "classes a week" },
            { value: "9", title: "coaches on the floor" },
            { value: "6 am", title: "to 10 pm, every day" },
            { value: "1", title: "big sprung floor" },
        ],
        quotes: [
            {
                quote: "I came for one Zumba class with my sister. That was a year ago. Now we book the 8 am together every Saturday.",
                name: "Tanvi",
                role: "Member, Zumba Morning",
            },
            {
                quote: "The HIIT batch is the only thing that gets me out of bed at 6. Kabir knows everyone by name.",
                name: "Zoya",
                role: "Member, Morning HIIT",
            },
            {
                quote: "I had two left feet. Riya broke the routine down until I could dance the whole song at my cousin’s wedding.",
                name: "Meher",
                role: "Member, Bollywood Beginners",
            },
        ],
        questions: [
            {
                // Flow's sample asks the board's own first question; a sample's words are one template's.
                question: "What do I bring to my first class?",
                answer: "Water, a small towel and clean trainers you have not worn outside. We have lockers, changing rooms and a water station.",
            },
            {
                question: "I have never danced before. Is that okay?",
                answer: "Yes. Classes marked Beginner start from the first count, and coaches show an easier option for every move.",
            },
            {
                question: "Can I cancel a booking?",
                answer: "Cancel up to 4 hours before class and your place goes back to you. Later than that, it counts as used.",
            },
        ],
    },
    club: {
        footer: "Strength, classes and recovery.",
        place: "Three floors in Jubilee Hills for strength, classes and recovery. Coached, calm and never crowded.",
        coaches: [
            {
                name: "Karthik Reddy",
                role: "Head of strength",
                bio: "Twelve years coaching lifters, from a first squat to a first meet.",
            },
            {
                name: "Elliot Shaw",
                role: "Mobility",
                bio: "Hips, shoulders and the long Sunday session.",
            },
            {
                name: "Ananya Iyer",
                role: "Reformer",
                bio: "Teaches small groups and the lunch batch.",
            },
            {
                name: "Farah Siddiqui",
                role: "Conditioning",
                bio: "Runs Engine and the evening floor.",
            },
            {
                name: "Dev Malhotra",
                role: "Recovery",
                bio: "Sauna, cold plunge and breathwork.",
            },
        ],
        steps: [
            "A coach walks you round all three floors",
            null,
            "Sauna and cold plunge after, on us",
        ],
        visit: {
            title: "Road No. 36,\n*Jubilee Hills.*",
            extraLine: "Valet parking at the gate.",
        },
        numbers: [
            { value: "3", title: "Floors: strength, studio, recovery" },
            { value: "18", title: "Coaches on the team" },
            { value: "5:30", title: "Doors open, every day" },
            { value: "40", title: "Classes a week" },
        ],
        quotes: [
            {
                // Its board sets the second half in the italic.
                quote: "The best hour of my day, *and the sauna after it.*",
                name: "Nikhil",
                role: "Club and Recovery member",
            },
            {
                quote: "I lift on Tuesday, take reformer on Thursday and sit in the sauna every day in between.",
                name: "Meghna",
                role: "Member since 2021",
            },
            {
                quote: "Coaches remember what you did last week. That alone keeps me honest.",
                name: "Arjun",
                role: "Member since 2023",
            },
        ],
        questions: [
            {
                question: "Can I visit before I join?",
                answer: "Yes. Book a free class and a coach will show you all three floors first. Plan for about ninety minutes.",
            },
            {
                question: "Do I need to book the sauna and cold plunge?",
                answer: "Members on Club and Recovery walk in. Everyone else books a recovery slot from the timetable.",
            },
            {
                question: "Can I pause my membership?",
                answer: "Yes, from your account. Travel, injury or a busy month at work all count.",
            },
        ],
    },
};

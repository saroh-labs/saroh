import type {
    TemplateContext,
    TemplateManifest,
    TemplatePage,
    TemplateSection,
    TemplateStyle,
} from "../manifest";
import type { CompleteBriefs, CompleteProfileId } from "./complete-profiles";
import { COMPLETE_PROFILES, completeProfileFor } from "./complete-profiles";
import { escapeHtml } from "./html";
import {
    starterBooks,
    starterLine,
    starterPrimaryAction,
    starterSells,
    starterServiceIds,
} from "./starter-v4";

/**
 * `complete@1` — the Complete template (layout library plan U10, R7): every
 * block in its recommended 5 Dec layout, in the full-template home order
 * (FTF), dressed as one of six businesses (`complete-profiles.ts`, KTD-7).
 *
 * One structure for every profile. Sections that read a module are laid
 * down only while it is on, so a clinic (Appointments only) gets no shop,
 * no plans and no classes, and a florist with everything on gets them all:
 *
 * - Shop: the product grid and the Shop page, while the business sells.
 * - Appointments: services, the next open times and the Book page, while
 *   it has a service to book; classes (the timetable and the Classes
 *   page) while one of them is a class.
 * - Payments: plans. Class packs: packs. Either: the Prices page.
 *
 * Nothing invented reaches a live site (KTD-6). Every block a business
 * fills with its own words (the band's facts, the story, the people, the
 * work, the quotes and the questions) starts as a placeholder that says
 * what to write, and the pre-publish check names each one until it is
 * replaced. The profile's sample words are drawn only in a preview. The
 * photo briefs are the business's trade's (`completeProfileFor`), shown in
 * the editor's empty slots and never on the live site.
 *
 * Buttons only go to pages that are on (audit finding 2): the hero and
 * the closing band carry the starter's one primary action (Book, else the
 * shop, else the Contact page), whose page is laid down by the same rule.
 */

export const COMPLETE_TEMPLATE_ID = "complete";

const PAYMENTS = "PAYMENTS";
const CLASS_PACKS = "CLASS_PACKS";

function modulesOn(ctx: TemplateContext): string[] {
    const { modules } = ctx as { modules?: unknown };
    return Array.isArray(modules)
        ? modules.filter((m): m is string => typeof m === "string")
        : [];
}

const plansOn = (ctx: TemplateContext) => modulesOn(ctx).includes(PAYMENTS);
const packsOn = (ctx: TemplateContext) => modulesOn(ctx).includes(CLASS_PACKS);
const classesOn = (ctx: TemplateContext) =>
    starterBooks(ctx) && ctx.hasClasses === true;

/** The photo briefs for this business's trade. */
const briefs = (ctx: TemplateContext): CompleteBriefs =>
    completeProfileFor(ctx.trade).briefs;

/** What the message form asks. An email field is the contract's rule. */
const MESSAGE_FIELDS = [
    { name: "name", label: "Your name", type: "text", required: true },
    { name: "email", label: "Email", type: "email", required: true },
    { name: "phone", label: "Phone", type: "tel" },
    { name: "message", label: "Message", type: "textarea", required: true },
] as const;

/** The band's three facts: what to write, in the check's words. */
const BAND = [
    { value: "Your first fact", title: "Say what a visitor should know first" },
    { value: "Your second fact", title: "Say what sets you apart" },
    { value: "Your third fact", title: "Say when or where to find you" },
] as const;

/** The people, as placeholders the owner writes over (never invented). */
const PEOPLE = [
    {
        name: "Your first team member",
        role: "What they do",
        bio: "A placeholder. Say what they do and what a customer would remember them by.",
    },
    {
        name: "Your second team member",
        role: "What they do",
        bio: "A placeholder. Add one of these for each person, or remove the ones you do not need.",
    },
    {
        name: "Your third team member",
        role: "What they do",
        bio: "A placeholder. If you work alone, keep only the first and make it you.",
    },
] as const;

/** The work, as placeholders. */
const WORK = [
    {
        title: "Your lead project",
        summary:
            "A placeholder. The piece of work the section opens on: who it was for, what you did and when.",
    },
    {
        title: "Your second project",
        summary:
            "A placeholder. Something that shows a different kind of work, or remove this one.",
    },
] as const;

/** Questions every business is asked; the answers are the owner's. */
const QUESTIONS = [
    {
        question: "How do I book or order?",
        answer: "Say how, in a line: online, by phone or in person.",
    },
    {
        question: "Where are you?",
        answer: "Say where to find you, and where to park or which stop is nearest.",
    },
    {
        question: "What if my plans change?",
        answer: "Say what happens if someone needs to cancel or move, and by when.",
    },
] as const;

const hero = (ctx: TemplateContext) => {
    const action = starterPrimaryAction(ctx);
    const line = starterLine(ctx);
    return {
        variant: "split",
        heading: ctx.organizationName,
        ...(line ? { subheading: line } : {}),
        cta: { label: action.label, href: action.href, style: "primary" },
        // The other way in, when the business both books and sells (FTF-Home 2).
        ...(starterBooks(ctx) && starterSells(ctx)
            ? {
                  secondaryCta:
                      action.kind === "book"
                          ? { label: "Browse the shop", href: "/shop" }
                          : { label: "Book a time", href: "/book" },
              }
            : {}),
        // Open now, Directions and Call, read live (FTF-Home 2).
        answerRow: true,
        imageBrief: briefs(ctx).hero,
    };
};

/** A page's heading, small, for a page that goes straight to its list. */
// The page's h1, read by screen readers and search but not shown: each page's
// first block carries the same title in larger type (deep UI check, 10 Dec).
const pageTop = (heading: string): TemplateSection => ({
    type: "hero",
    contractVersion: 1,
    content: { variant: "none", heading, titleVisible: false },
});

const story: TemplateSection = {
    type: "richText",
    contractVersion: 1,
    content: (ctx: TemplateContext) => {
        const name = escapeHtml(ctx.organizationName);
        return {
            variant: "default",
            // The story beside a portrait photo, the photo first (FTF-Home 10).
            imageBrief: briefs(ctx).story,
            imageSide: "left",
            format: "html",
            value:
                `<h2>About ${name}</h2>` +
                `<p>This is a placeholder for your story: how ${name} started, what you do and who you do it for.</p>`,
        };
    },
};

const people: TemplateSection = {
    type: "person",
    contractVersion: 1,
    content: (ctx: TemplateContext) => {
        const brief = briefs(ctx).people;
        const [first, ...rest] = PEOPLE;
        return {
            variant: "team",
            title: "Who you will meet",
            ...first,
            imageBrief: brief,
            people: rest.map((p) => ({ ...p, imageBrief: brief })),
        };
    },
};

const quotes: TemplateSection = {
    type: "testimonials",
    contractVersion: 1,
    content: {
        variant: "leadQuote",
        heading: "What customers say",
        items: [
            {
                quote: "A placeholder. Paste a customer's own words here, once they say you may use them.",
                name: "Your customer's name",
            },
        ],
    },
};

const visit: TemplateSection = {
    type: "visitUs",
    contractVersion: 1,
    content: { variant: "map", title: "Visit", showHours: true },
};

const journal: TemplateSection = {
    type: "journal",
    contractVersion: 1,
    content: { variant: "leadTwo", title: "From the journal" },
};

const timetable: TemplateSection = {
    type: "timetable",
    contractVersion: 1,
    when: classesOn,
    content: { variant: "byClass", title: "Classes" },
};

/** Home, top to bottom in the FTF order. */
const HOME: TemplatePage = {
    path: "/",
    title: "Home",
    isHome: true,
    inMenu: true,
    sections: [
        { type: "hero", contractVersion: 1, content: hero },
        {
            type: "productGrid",
            contractVersion: 1,
            when: starterSells,
            // The board's even grid: Add under each price (DEC-295).
            content: {
                variant: "default",
                title: "From the shop",
                addInPlace: true,
            },
        },
        {
            type: "features",
            contractVersion: 1,
            content: (ctx: TemplateContext) => {
                const action = starterPrimaryAction(ctx);
                return {
                    variant: "band",
                    heading: "Good to know",
                    items: BAND.map((i) => ({ ...i })),
                    // The band's own way on (FTF-Home 4; owner question Q10).
                    button: {
                        label: action.label,
                        action: { kind: "url", href: action.href },
                        style: "secondary",
                    },
                };
            },
        },
        {
            type: "servicesList",
            contractVersion: 1,
            when: starterBooks,
            content: (ctx: TemplateContext) => ({
                variant: "default",
                heading: "Services",
                serviceIds: starterServiceIds(ctx),
            }),
        },
        {
            type: "booking",
            contractVersion: 1,
            when: starterBooks,
            content: (ctx: TemplateContext) => ({
                variant: "nextOpen",
                serviceId: starterServiceIds(ctx)[0],
                title: "Next open times",
            }),
        },
        timetable,
        {
            type: "plans",
            contractVersion: 1,
            when: plansOn,
            // The plans with the class pack row under them (FTF-Home 8).
            content: (ctx: TemplateContext) => ({
                variant: "default",
                title: "Plans",
                ...(packsOn(ctx) ? { show: "both" } : {}),
            }),
        },
        {
            type: "packs",
            contractVersion: 1,
            // On its own only without plans: with them, the plans show both.
            when: (ctx: TemplateContext) => packsOn(ctx) && !plansOn(ctx),
            content: { variant: "default", title: "Packs" },
        },
        quotes,
        story,
        people,
        {
            type: "gallery",
            contractVersion: 2,
            content: (ctx: TemplateContext) => ({
                variant: "lookbook",
                title: "A look inside",
                images: [],
                imageBrief: briefs(ctx).gallery,
            }),
        },
        {
            type: "projects",
            contractVersion: 1,
            content: (ctx: TemplateContext) => ({
                variant: "caseRows",
                title: "Work",
                items: WORK.map((w) => ({
                    ...w,
                    imageBrief: briefs(ctx).projects,
                })),
            }),
        },
        {
            // Only the button: the band says what it does in its own words.
            type: "cta",
            contractVersion: 1,
            content: (ctx: TemplateContext) => {
                const action = starterPrimaryAction(ctx);
                return {
                    variant: "split",
                    label: action.label,
                    href: action.href,
                    style: "primary",
                };
            },
        },
        journal,
        {
            type: "faq",
            contractVersion: 1,
            content: {
                variant: "split",
                heading: "Questions",
                showAsk: true,
                items: QUESTIONS.map((q) => ({ ...q })),
            },
        },
        {
            type: "enquiry",
            contractVersion: 1,
            content: (ctx: TemplateContext) => ({
                variant: "split",
                anchor: "message",
                title: "Send a message",
                description: `Send a message and ${ctx.organizationName} will reply by email.`,
                submitLabel: "Send",
                successMessage: "Thank you. Your message has been sent.",
                fields: MESSAGE_FIELDS.map((f) => ({ ...f })),
            }),
        },
        visit,
    ],
};

/**
 * The full template's header and footer (FTF-Home 1 / 19): the name left,
 * the menu centred, Sign in and the bag right; the footer in columns.
 */
const CHROME = { header: "split", footer: "columns" } as const;

/**
 * One colourway per profile, ids the profiles' own. Each palette holds a
 * card's link to 4.5:1 on its surface (`palette-card-links.test.ts`).
 * Every one carries the full template's header and footer.
 */
function colourway(
    id: CompleteProfileId,
    name: string,
    style: TemplateStyle,
): { id: string; name: string; style: TemplateStyle } {
    return { id, name, style: { ...style, chrome: CHROME } };
}

export const completeTemplate: TemplateManifest = {
    id: COMPLETE_TEMPLATE_ID,
    version: 1,
    name: "Complete",
    description:
        "Every block in its recommended layout, shown as a florist, a café, a pottery, a yoga studio, a salon or a clinic. Each part appears when the business has it switched on.",
    slug: "complete",
    kinds: [...new Set(COMPLETE_PROFILES.flatMap((p) => p.kinds))],
    shape: "services",
    uses: ["COMMERCE", "APPOINTMENTS", PAYMENTS, CLASS_PACKS],
    profiles: COMPLETE_PROFILES,
    styles: [
        colourway("florist", "Florist", {
            colours: {
                pageGround: "bone",
                text: "ink",
                accent: "moss",
                heroBackground: "bone",
                ctaBand: "graphite",
                footer: "ink",
            },
            fontPair: "fraunces-inter-tight",
            palette: {
                bg: "#FAF6F2",
                surface: "#FFFFFF",
                fg: "#1F2A22",
                body: "#34413A",
                muted: "#5E6A62",
                border: "#E6DED6",
                accent: "#2F5D46",
                accentFg: "#FFFFFF",
                heroBg: "#F3E9E2",
                heroFg: "#1F2A22",
                ctaBg: "#2F5D46",
                ctaFg: "#FFFFFF",
                footerBg: "#1F2A22",
                footerFg: "#F3EEE8",
            },
        }),
        colourway("cafe", "Café", {
            colours: {
                pageGround: "sand",
                text: "ink",
                accent: "clay",
                heroBackground: "shadow",
                ctaBand: "clay",
                footer: "ink",
            },
            fontPair: "archivo",
            palette: {
                bg: "#F6F1EA",
                surface: "#FFFDF9",
                fg: "#2A1E17",
                body: "#3D2E25",
                muted: "#6B5A4F",
                border: "#E4D9CC",
                accent: "#8A4B22",
                accentFg: "#FFFFFF",
                heroBg: "#2A1E17",
                heroFg: "#F6F1EA",
                ctaBg: "#8A4B22",
                ctaFg: "#FFFFFF",
                footerBg: "#2A1E17",
                footerFg: "#F1E8DD",
            },
        }),
        colourway("pottery", "Pottery", {
            colours: {
                pageGround: "sand",
                text: "ink",
                accent: "clay",
                heroBackground: "bone",
                ctaBand: "graphite",
                footer: "ink",
            },
            fontPair: "newsreader",
            palette: {
                bg: "#EFEBE5",
                surface: "#F8F6F2",
                fg: "#26211D",
                body: "#3A332D",
                muted: "#625951",
                border: "#D8D0C6",
                accent: "#9C4A2E",
                accentFg: "#FFFFFF",
                heroBg: "#EFEBE5",
                heroFg: "#26211D",
                ctaBg: "#26211D",
                ctaFg: "#F8F6F2",
                footerBg: "#26211D",
                footerFg: "#EAE4DC",
            },
        }),
        colourway("yoga", "Yoga", {
            colours: {
                pageGround: "mist",
                text: "ink",
                accent: "moss",
                heroBackground: "bone",
                ctaBand: "graphite",
                footer: "ink",
            },
            fontPair: "source-serif-inter",
            palette: {
                bg: "#EEF0EA",
                surface: "#F7F8F4",
                fg: "#1F2520",
                body: "#333B35",
                muted: "#5A625C",
                border: "#CDD3CB",
                accent: "#4A6450",
                accentFg: "#FFFFFF",
                heroBg: "#EEF0EA",
                heroFg: "#1F2520",
                ctaBg: "#4A6450",
                ctaFg: "#FFFFFF",
                footerBg: "#1F2520",
                footerFg: "#E6EAE4",
            },
        }),
        colourway("salon", "Salon", {
            colours: {
                pageGround: "bone",
                text: "plum",
                accent: "rose",
                heroBackground: "bone",
                ctaBand: "plum",
                footer: "plum",
            },
            fontPair: "geist",
            palette: {
                bg: "#FAF5F6",
                surface: "#FFFFFF",
                fg: "#2A1C24",
                body: "#3F2E37",
                muted: "#6A5862",
                border: "#EADDE2",
                accent: "#8E3B5E",
                accentFg: "#FFFFFF",
                heroBg: "#F4E8EC",
                heroFg: "#2A1C24",
                ctaBg: "#8E3B5E",
                ctaFg: "#FFFFFF",
                footerBg: "#2A1C24",
                footerFg: "#F4ECEF",
            },
        }),
        colourway("clinic", "Clinic", {
            colours: {
                pageGround: "mist",
                text: "navy",
                accent: "teal",
                heroBackground: "paper",
                ctaBand: "navy",
                footer: "navy",
            },
            fontPair: "inter-tight",
            palette: {
                bg: "#F5F8FA",
                surface: "#FFFFFF",
                fg: "#15232E",
                body: "#2A3A46",
                muted: "#556672",
                border: "#DCE4EA",
                accent: "#1F5F86",
                accentFg: "#FFFFFF",
                heroBg: "#E9F1F6",
                heroFg: "#15232E",
                ctaBg: "#1F5F86",
                ctaFg: "#FFFFFF",
                footerBg: "#15232E",
                footerFg: "#EAF1F5",
            },
        }),
    ],
    // The business's own line, as Starter: a fixed placeholder would reach a
    // live site the owner never edited (bookings-only sites, DEC-175).
    footer: {
        lineFrom: starterLine,
        layout: "left",
        formerLines: ["Your street and town · the days you open"],
    },
    modulePages: [
        { kind: "SHOP", when: starterSells },
        { kind: "BOOK", when: starterBooks },
        { kind: "PRICES", when: (ctx) => plansOn(ctx) || packsOn(ctx) },
        { kind: "CONTACT" },
    ],
    pages: [
        HOME,
        {
            path: "/classes",
            title: "Classes",
            inMenu: true,
            when: classesOn,
            sections: [pageTop("Classes"), { ...timetable, when: undefined }],
        },
        {
            path: "/journal",
            title: "Journal",
            inMenu: true,
            sections: [pageTop("Journal"), journal],
        },
        {
            path: "/visit",
            title: "Visit",
            inMenu: true,
            sections: [pageTop("Visit"), visit],
        },
        {
            path: "/about",
            title: "About",
            inMenu: true,
            sections: [pageTop("About"), story, people, quotes],
        },
    ],
};

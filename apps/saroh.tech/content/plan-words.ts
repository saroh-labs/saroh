/**
 * Every line on saroh.tech that changes when Saroh starts selling its paid
 * plans here, in one place (bug #45). Each is a pair: `on` while Grow and
 * Pro are on sale (the API's `offered`: `SAROH_BILLING_GLOBAL` on and a paid
 * plan published, DEC-211), `off` while everyone is on Free. A page reads
 * `offered` once per build (`paidPlansOn` in `lib/plans.ts`) and takes its
 * words from `planWords(on)`, so flipping the switch in admin changes all of
 * saroh.tech at the next build.
 *
 * No other file may say "Free for now", "Tell me when", "aren't on sale",
 * "Not available yet" about a plan, "come later" or "open soon"
 * (`lib/plan-words.test.ts`). A paid-only feature is tagged with its plan,
 * never hidden (DEC-222). No prices and no limits here.
 */

export interface PlanPair {
    readonly on: string;
    readonly off: string;
}

export const PLAN_WORDS = {
    /** The link beside every plan line, to /pricing. */
    compare: { on: "Compare plans", off: "Tell me when" },
    /** Home's plan block: the lede under "Free to start." and the plan line. */
    homeLede: {
        on: "Start on Free with no card. Move up to Grow, Pro or Max when you need more.",
        off: "Every business is on Free for now. No card needed.",
    },
    homeLine: {
        on: "Start on Free. Grow, Pro and Max are there when you need more.",
        off: "Everyone is on Free for now.",
    },
    /** A Reach page's plan line: Share and posts. */
    socialLine: {
        on: "Free to start. Grow, Pro and Max are there when you need more.",
        off: "Everyone is on Free for now.",
    },
    /** The Website builder page's plan line. */
    websiteLine: {
        on: "The site and the booking page come with every plan, Free included. A domain you own comes with a paid plan.",
        off: "Everyone is on Free for now.",
    },
    /** AI apps is on every plan, Free included (bug #41). */
    aiAppsLine: {
        on: "AI apps is on every plan, Free included. Your assistant's app may need a subscription of its own.",
        off: "Everyone is on Free for now, AI apps included. Your assistant's app may need a subscription of its own.",
    },
    /** Ask AI isn't on Free. No plan is named beside it (DEC-221's `ask-ai-plans` claim). */
    askAiHero: { on: "Comes with a paid plan.", off: "Not part of Free yet." },
    askAiLine: {
        on: "Free to start. Ask AI comes with a paid plan.",
        off: "Everyone is on Free for now. Ask AI isn't part of Free.",
    },
    askAiFaq: {
        on: "No. Ask AI comes with a paid plan. AI apps is on Free, if you'd like to ask Claude or ChatGPT instead.",
        off: "Not yet. Everyone is on Free for now, and Ask AI isn't part of it. AI apps is, if you'd like to ask Claude or ChatGPT instead.",
    },
    /** Website's Approved stage: reviewers are team seats (#33). */
    reviewers: {
        on: "Reviewers come with paid plans.",
        off: "Reviewers come with paid plans.",
    },
    /** A domain you own, as a sentence after "…from the first day." */
    domain: {
        on: "A domain you own comes with a paid plan.",
        off: "A domain you own comes with paid plans, which open soon.",
    },
    /** The own-domain card's line (#32). */
    domainCard: {
        on: "Connected through www. Comes with a paid plan.",
        off: "Connected through www. Comes with a paid plan. Paid plans open soon.",
    },
    /** The same, ending "…, and at a domain you own ‹this›." */
    domainWhen: { on: "on a paid plan", off: "once paid plans open" },
    /** /pricing's title (its mark is "free."), lead and usage note. */
    pricingTitle: {
        on: "Start free. Move up when you need more.",
        off: "Start free. Paid plans come later.",
    },
    pricingIntro: {
        on: "Free is the plan you can start on today, with no card. Grow, Pro and Max are there when your business needs more.",
        off: "Free is the plan you can use today, with no card. Grow and Pro are coming soon, so there's nothing to buy here yet.",
    },
    pricingUsage: {
        on: "Need more than Free includes? Move up to Grow, Pro or Max.",
        off: "You can't buy more yet: paid plans aren't on sale.",
    },
    /** /pricing's second question (the 22 Nov boards). */
    pricingFaqQ: {
        on: "How do I move to a paid plan?",
        off: "When do paid plans open?",
    },
    pricingFaqA: {
        on: "Choose Grow, Pro or Max above, or in Settings once you're on Saroh. Each card says what the plan includes.",
        off: "Grow and Pro aren't on sale yet. Press Tell me when on a plan and we'll send one email when they open. Nothing is charged until you choose one.",
    },
    /** A paid plan's card: its button while on sale, a mark while not. */
    paidCard: { on: "Start on", off: "Coming soon" },
    /** Terms and Billing, "Paying for Saroh". */
    legal: {
        on: "There's a free plan, and it needs no card. Grow, Pro and Max are paid plans, and the pricing page shows what each one includes.",
        off: "There's a free plan, and it needs no card. Paid plans aren't on sale on saroh.tech. This page will say how they work before they are.",
    },
    /**
     * The tag on a feature that comes with a paid plan (DEC-222): drawn
     * while they aren't on sale, nothing once they are.
     */
    paidTag: { on: "", off: "On paid plans" },
    /**
     * Under an integration card that only paid plans connect (Google
     * Calendar: the catalogue's `integrations` row, Free locked). Grow, Pro
     * and Max all include it (Global catalogue, 8 Dec 2026).
     */
    integrationPlans: {
        on: "On Grow, Pro and Max.",
        off: "Comes with a paid plan.",
    },
    /**
     * A team (DEC-203): team members come with paid plans, so while none is on
     * sale the pages speak to one person (`ONE_PERSON`). The shared question
     * "Can more than one person use it?" and the answers that lean on it.
     */
    teamFaq: {
        on: "Yes, on a paid plan. Each person gets their own sign-in and a role, and roles decide who can edit products and prices, see money or read sensitive notes.",
        off: "Not today. Saroh is for one person running their business: one sign-in and one calendar.",
    },
    medicalNotesFaq: {
        on: "Only people whose role allows sensitive notes. Allergies and access needs show on their orders, tickets, bookings and today's list, so everyone serving them can take care.",
        off: "You do. Allergies and access needs show on their orders, tickets, bookings and today's list, so you can take care.",
    },
    /** Home services' "Can I run a crew in Saroh?" */
    crewFaq: {
        on: "Yes, on a paid plan. Each person on the crew gets their own sign-in and a role, and each booking shows who's doing the job.",
        off: "Not today. Saroh is for one person running their business, with one sign-in and one calendar.",
    },
    /** Health's "Who can read my session notes?" and its private-notes card. */
    sessionNotesFaq: {
        on: "Only people whose role allows sensitive notes. A note marked sensitive stays on the client's record.",
        off: "You do. Saroh is for one person running their practice, and a note marked sensitive stays on the client's record.",
    },
    /** The other "Who can read …notes?" answers: the clinics question and three trades'. */
    clinicNotesFaq: {
        on: "Only people whose role allows sensitive notes. Allergies and access needs show on a patient's bookings and today's list, so everyone seeing them can take care.",
        off: "You do. Allergies and access needs show on a patient's bookings and today's list, so you can take care.",
    },
    spaNotesFaq: {
        on: "Only people whose role allows sensitive notes. Mark a note sensitive and it stays on their record, with allergies and access needs shown on their bookings so everyone treating them can take care.",
        off: "You do. Mark a note sensitive and it stays on their record, with allergies and access needs shown on their bookings so you can take care.",
    },
    skinNotesFaq: {
        on: "Only people whose role allows sensitive notes. Mark a note sensitive and it stays on their record. Allergies show on their bookings so everyone treating them can take care.",
        off: "You do. Mark a note sensitive and it stays on their record. Allergies show on their bookings so you can take care.",
    },
    dietNotesFaq: {
        on: "Only people whose role allows sensitive notes. Allergies and access needs show on their bookings and today's list, so everyone seeing them can take care.",
        off: "You do. Allergies and access needs show on their bookings and today's list, so you can take care.",
    },
    privateNotesTitle: {
        on: "Private notes stay private",
        off: "Notes only you can read",
    },
    privateNotesBody: {
        on: "Mark a note sensitive and it stays on the client's record, where only people whose role allows sensitive notes can read it.",
        off: "Saroh is for one person running their practice. Mark a note sensitive and it stays on the client's record, for you alone.",
    },
} as const satisfies Record<string, PlanPair>;

export type PlanWords = { readonly [K in keyof typeof PLAN_WORDS]: string };

/**
 * A content line written as a pair's `off` side (`PLAN_WORDS.crewFaq.off`),
 * in the side `on` asks for; any other text as it is. For content kept as
 * plain strings, like a trade page's questions.
 */
export function planText(text: string, on: boolean): string {
    if (!on) return text;
    const pair = Object.values(PLAN_WORDS).find(
        (p: PlanPair) => p.off === text && p.on !== p.off,
    );
    return pair ? pair.on : text;
}

/** Every pair in the wording `on` asks for. */
export function planWords(on: boolean): PlanWords {
    return Object.fromEntries(
        Object.entries(PLAN_WORDS).map(([k, pair]) => [
            k,
            on ? pair.on : pair.off,
        ]),
    ) as PlanWords;
}

/**
 * "Tell me when" under a paid plan (KTD8), drawn only while paid plans
 * aren't on sale: one email when they open.
 */
export const TELL_ME = {
    ask: "Tell me when",
    asked: "We'll tell you",
    askedLine: "We'll email you when paid plans are available.",
    already:
        "You've already asked with this email. We'll email you when paid plans are available.",
    label: "Your email",
    invalid: "Enter an email like name@shop.com.",
    check: "The check didn't pass. Try again.",
    failed: "We couldn't send that just now. Try again in a minute.",
} as const;

/**
 * The features that come with a paid plan, tagged with `paidTag` (DEC-222).
 * Subscriptions left it on 8 Dec 2026: it isn't built for Global yet
 * (`NOT_ON_GLOBAL_YET`), so its page says Not available yet whatever the switch.
 */
export const PAID_PLAN_FEATURES: readonly string[] = [];

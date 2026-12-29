import type { ReleaseSwitch } from "@saroh/marketing/feature-switches";

import { featuresOff } from "@/lib/feature-switches";

export interface ChangelogSection {
    name: string;
    body: string;
}

export interface ChangelogEntry {
    slug: string;
    /** yyyy-mm-dd */
    date: string;
    title: string;
    summary: string;
    /** Global: saroh.tech only. Both: saroh.tech and saroh.in. */
    tag: "Global" | "Both";
    /** The entry's own page, under the summary. */
    sections?: readonly ChangelogSection[];
    try?: { label: string; href: string };
    /** Shown only while this release switch is on, as Help's articles are. */
    feature?: ReleaseSwitch;
}

/**
 * Newest first. Each sentence is true of one person on Free outside India (the
 * private claims ledger, DEC-203), with no price, plan limit or development
 * address. An entry's title leaves its page title 60 characters or fewer.
 */
/** Every entry, shown or not: content checks only. */
export const ALL_CHANGELOG: ChangelogEntry[] = [
    {
        // Production, 27 Dec 2026 (#1630). Memberships, Renew now and plans
        // stay out: not on Global yet (NOT_ON_GLOBAL_YET). So do Emails,
        // Messages and class packs: switched off.
        slug: "check-in-reminders-and-batches",
        date: "2026-12-27",
        title: "QR check-in and reminders",
        summary:
            "Members check in by scanning one QR at your desk, customers get a reminder before their booking, and a weekly batch is joined in one go.",
        tag: "Both",
        sections: [
            {
                name: "Check-in with one QR",
                body: "Print the poster and put it at the desk. A member scans it on their own phone and the visit is saved. You can also check people in by hand.",
            },
            {
                name: "Reminders before a booking",
                body: "Turn on an email the day before, two hours before, or both, sent through your own email account. Customers can move or cancel straight from it.",
            },
            {
                name: "Batches",
                body: "Set up a weekly batch once. Your site shows its days, time and places left, and members join it in one go. When a place frees up, the next person in line is emailed.",
            },
            {
                name: "Five looks for a gym's website",
                body: "A new gym's website starts on a bold design of its own. Pick from five looks in the editor: Ironworks, Ring, Flow, Pulse and Club.",
            },
        ],
        try: { label: "See Saroh for gyms", href: "/solutions/gyms" },
    },
    {
        slug: "home-shows-your-money",
        date: "2026-12-27",
        title: "Your week's money on Home",
        summary:
            "Home now shows the money in this week, how you were paid and what you're owed, and puts what needs you in order.",
        tag: "Both",
        sections: [
            {
                name: "Needs you, in order",
                body: "Late money comes first, then people waiting for you. Snooze a row till tomorrow, and see what you've finished today.",
            },
            {
                name: "Approve a booking first",
                body: "Turn on I approve each booking for a service, and its bookings wait for you as requests. Confirm or turn down, and the customer is told either way.",
            },
        ],
        try: { label: "See the dashboard", href: "/features/dashboard" },
    },
    {
        slug: "ask-ai-checks-with-you",
        date: "2026-12-27",
        title: "Ask AI checks with you",
        summary:
            "Every change Ask AI or your AI app wants to make comes as a card you confirm. They can also read a blog post and reword it, a part at a time, in its draft.",
        tag: "Both",
        try: { label: "See Ask AI", href: "/features/ask-ai" },
        feature: "ask-ai",
    },
    {
        // Production, 18 Dec 2026 (#1608).
        slug: "use-your-own-website",
        date: "2026-12-18",
        title: "Keep your own website",
        summary:
            "Already have a website? Turn on Use my own website, and it reads your services, free times, products and posts from Saroh with an API key. On a Saroh site, you can now use any free Google font.",
        tag: "Both",
        try: { label: "See the API", href: "/developers" },
        feature: "developers",
    },
    {
        // GOOGLE_CALENDAR and GOOGLE_CALENDAR_PUSH on for everyone, 8 Dec
        // 2026. Free is locked (calendar-allowed.ts), so the entry says so.
        slug: "google-calendar",
        date: "2026-12-08",
        title: "Google Calendar and Meet",
        summary:
            "On Grow, Pro and Max, connect your Google Calendar: bookings go on it with the customer invited, busy times there keep those slots off your booking page, and online sessions get a Google Meet link.",
        tag: "Both",
        sections: [
            {
                name: "Bookings on your calendar",
                body: "A booking made in Saroh goes on your Google Calendar with your customer invited, and a move or a cancel updates it. Pick the calendar in Settings › Integrations › Google Calendar.",
            },
            {
                name: "Busy is busy",
                body: "Time that's busy on the calendars you choose isn't offered on your booking page, within seconds of the change in Google.",
            },
            {
                name: "Google Meet links",
                body: "An online session gets a Google Meet link. Choose who can join for the whole business, a service or one booking.",
            },
        ],
    },
    {
        slug: "use-saroh-from-your-ai-assistant",
        date: "2026-12-07",
        title: "Use Saroh from your AI app",
        summary:
            "Connect Claude, ChatGPT or another AI app to your business, then ask in your own words: add a product, look up today's bookings, move one, or draft a page on your site.",
        tag: "Both",
        sections: [
            {
                name: "It can do only what you can",
                body: "Add a product, change your hours, find a free time, make or move a booking, or look up a customer. Website changes stay a draft until you publish them in Saroh.",
            },
            {
                name: "Everything on record",
                body: "Settings \u203a API and AI apps lists each app you connected and every change it made. Disconnect it at any time.",
            },
        ],
        try: { label: "See AI apps", href: "/features/ai-apps" },
        feature: "ai-apps",
    },
    {
        slug: "api-keys-and-webhooks",
        date: "2026-12-07",
        title: "API keys and webhooks",
        summary:
            "Make API keys for a developer or your own website, and webhooks that tell your systems the moment an order is paid or a booking is made.",
        tag: "Both",
        try: { label: "See the API", href: "/developers" },
        feature: "developers",
    },
    {
        slug: "ask-ai",
        date: "2026-12-07",
        title: "Ask AI about your business",
        summary:
            "Ask how the week went, what's selling or who hasn't been back, and get the answer from your own records. Ask it to change something and it shows a card to check first. It comes with a paid plan.",
        tag: "Both",
        sections: [
            {
                name: "Answers from your own records",
                body: "It answers from the same records Home and Insights use, says where each answer came from and links to that screen.",
            },
            {
                name: "Nothing saved without you",
                body: "A change comes as a card you confirm, with Undo the same day. It never deletes anything.",
            },
        ],
        try: { label: "See Ask AI", href: "/features/ask-ai" },
        feature: "ask-ai",
    },
    {
        // WEBSITE_AREA on in production, 6 Dec 2026 (DEC-240).
        slug: "a-new-website-editor",
        date: "2026-12-06",
        title: "A new website editor",
        summary:
            "Get your site's colours from your logo, style a single button or photo, and pick the day a post goes live. Your site stays as it is until you change something and publish.",
        tag: "Both",
        sections: [
            {
                name: "Colours from your brand",
                body: "Type your brand colour, or take it from your logo, and the whole site gets colours to match, with words that stay easy to read.",
            },
            {
                name: "Bring back an earlier version",
                body: "An earlier version comes back as your draft. Your live site doesn't change until you publish.",
            },
            {
                name: "Old links keep working",
                body: "Printed or shared a link to a page that has moved? Add the old link and choose the page it should open.",
            },
        ],
    },
    {
        // STRIPE_PAYMENTS on in production, 5 Dec 2026 (DEC-208).
        slug: "card-payments-with-stripe",
        date: "2026-12-05",
        title: "Card payments with Stripe",
        summary:
            "On a paid plan, connect your own Stripe account and customers can pay you by card online. The money goes straight to your Stripe account, and Saroh never holds it.",
        tag: "Global",
        try: { label: "See Billing", href: "/features/billing" },
    },
    {
        // The business's own sign-in, back on Global 4 Dec 2026 (DEC-286).
        slug: "sign-in-with-google",
        date: "2026-12-04",
        title: "Sign in with Google",
        summary:
            "Sign up for Saroh or sign in with your Google account. Press Continue with Google and there's no Saroh password to remember. Your email address still works too.",
        tag: "Both",
        sections: [
            {
                name: "What Google shares",
                body: "Signing in asks Google for your name, email address and basic profile. It doesn't open your calendar: connecting Google Calendar is a separate step you choose.",
            },
        ],
    },
    {
        // Release #1530, 29 Nov 2026 (DEC-257, DEC-261, DEC-262).
        slug: "bookings-on-a-calendar",
        date: "2026-11-30",
        title: "Bookings on a calendar",
        summary:
            "See your bookings on a calendar by day or week, or as a list. The menu is grouped by what you're asking, and Orders, Invoices and Stock open on what needs you first.",
        tag: "Both",
        sections: [
            {
                name: "Free sessions",
                body: "Mark a service as Free, and it books straight away with no pay step. The customer is told there's nothing to pay.",
            },
            {
                name: "Faster photos",
                body: "A photo you add is made smaller in your browser before it uploads. The location and camera details your phone saved in it are left behind.",
            },
        ],
        try: { label: "See Bookings", href: "/features/bookings" },
    },
    {
        slug: "fewer-false-alarms",
        date: "2026-11-04",
        title: "Fewer false alarms on Free",
        summary:
            "Hours and Time off no longer tell you that you've reached a limit when nothing is wrong. A note on a customer now reads true when you run the business alone.",
        tag: "Both",
        try: { label: "See Bookings", href: "/features/bookings" },
    },
    {
        slug: "your-currency-on-home",
        date: "2026-11-04",
        title: "Your currency on Home",
        summary:
            "A zero on Home and on the booking screens now reads in your business's currency, and Home's money icon follows it.",
        tag: "Global",
        try: { label: "See the dashboard", href: "/features/dashboard" },
    },
    {
        slug: "features-solutions-help",
        date: "2026-11-04",
        title: "Features, solutions, help",
        summary:
            "Nine feature pages, four solution pages and step-by-step help, each saying what Saroh does today outside India. What isn't built yet is on one list, marked Not available yet.",
        tag: "Global",
        try: { label: "Read Help", href: "/help" },
    },
    {
        slug: "your-own-tax-line",
        date: "2026-11-03",
        title: "Your own tax line",
        summary:
            "Add your tax line to an invoice you write, with your own name for it, your rate and your tax number. Saroh doesn't work out the tax for you.",
        tag: "Global",
        sections: [
            {
                name: "On the invoice",
                body: "Name the line, say VAT 20%, and it's added on top of the invoice's lines. It stays as you wrote it on that invoice, with your tax number beside it. It works on an invoice you write by hand.",
            },
            {
                name: "Your numbers",
                body: "Invoices are numbered in order. Choose a numbering year that starts in January or in April. Record the payment, and the invoice becomes a receipt.",
            },
        ],
        try: { label: "See Billing", href: "/features/billing" },
    },
    {
        slug: "set-up-in-your-country",
        date: "2026-11-03",
        title: "Set up in your country",
        summary:
            "Set up your business in your own country, in one of nine currencies. Your phone number can be from anywhere.",
        tag: "Global",
        sections: [
            {
                name: "Your country",
                body: "Setup asks where your business is. If you're in India, saroh.in is the one for you. To change the country later, write to us.",
            },
            {
                name: "Your currency",
                body: "US dollars, euros, pounds, Canadian, Australian, New Zealand and Singapore dollars, UAE dirhams or South African rand, suggested from your country. New prices start in it, and money groups in thousands.",
            },
            {
                name: "Your phone number",
                body: "Your business phone takes any country's number. Start it with a +, and the app's phone fields start on your country.",
            },
        ],
        try: { label: "See what's on Free", href: "/pricing" },
    },
    {
        slug: "templates",
        date: "2026-11-02",
        title: "Free templates",
        summary:
            "Templates for your documents, by country and by trade, ready to fill in with the free tools.",
        tag: "Global",
        try: { label: "See the templates", href: "/templates" },
    },
    {
        slug: "six-free-tools",
        date: "2026-11-02",
        title: "Six free tools are live",
        summary:
            "Invoice generator, quote maker, receipt maker, payment reminder writer, late fee calculator and a VAT, sales tax and GST calculator. No sign-up, no watermark.",
        tag: "Global",
        try: { label: "Try the tools", href: "/tools" },
    },
];

/** The entries this build shows. */
export const CHANGELOG: readonly ChangelogEntry[] = ALL_CHANGELOG.filter(
    (e) => !e.feature || !featuresOff().includes(e.feature),
);

export const changelogPath = (e: Pick<ChangelogEntry, "date" | "slug">) =>
    `/changelog/${e.date}-${e.slug}`;

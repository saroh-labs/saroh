import type { GymPlanWords } from "@saroh/marketing/gyms/plans";
import type { GymsWords } from "@saroh/marketing/gyms/words";

/**
 * `/solutions/gyms` as redrawn (design D, owner 23 Dec 2026), shown while the
 * `gyms-page` switch is on. The example gym, its people and its prices are
 * made up; Saroh's own prices and limits come from the catalogue. Members
 * joining a plan and plans that bill themselves say "Coming soon" until
 * Subscriptions works on Global (`soon`, from `lib/plans.ts`).
 */
const FEE = 89;

export const GYMS_SEO = {
    title: "Gym management software for small gyms and studios | Saroh",
    description:
        "Gym management software for independent gyms: your own website, class bookings with a waitlist, and card payments into your own Stripe account.",
};

export const gymsPage = (soon: boolean): GymsWords => ({
    money: { symbol: "$", locale: "en-US" },
    hero: {
        title: "You run the floor. Saroh runs the desk.",
        line: soon
            ? "Your gym gets a website where members book and pay. Type its name to see yours."
            : "Your gym gets a website where members join, book and pay. Type its name to see yours.",
    },
    sample: {
        names: [
            "Ana",
            "Kai",
            "Dana",
            "Luis",
            "Zoe",
            "Grace",
            "Ivy",
            "Eli",
            "Mia",
            "Omar",
            "Tess",
            "Alex",
        ],
        fee: FEE,
        fees: {
            title: "Paid this month",
            totals: [3649, 3738, 3827, 4067, 4156],
            rows: [
                { name: "Alex Romero", amount: FEE },
                { name: "Ivy Chen", amount: FEE },
                { name: "Kai Turner", amount: 240 },
                { name: "Tess Moran", amount: FEE },
            ],
            how: "Bill sent, paid by card",
        },
        wait: {
            out: "Marcus",
            next: "Nora",
            queue: ["Eli", "Mia"],
            mail: "Nora was emailed the open place",
        },
        late: ["Dana Cole", "Luis Ortega", "Grace Park"],
        payBy: "Pay by card",
        trainer: {
            name: "Jordan",
            booked: { 1: "Mia", 2: "Omar", 4: "Zoe", 5: "Eli" },
        },
        lead: "Ava Lindqvist",
        bill: {
            business: "Ironvale Fitness",
            number: "Invoice IV-0418",
            row: ["For", "January"],
            paidBy: "Paid by card",
        },
        askAnswer: "Dana Cole",
        shopPrice: 45,
        member: "Alex",
        nudge: "Hi Alex, your membership is due. Pay here in a minute:",
        host: "ironvale-fitness.saroh.app",
    },
    day: [
        {
            time: "5:40 am",
            title: "Six people booked while you slept.",
            line: "The class counts its own places. At twelve, it says full.",
            scene: "places",
        },
        {
            time: "7:15 am",
            title: "A walk-in joins at the door.",
            line: "Scan the poster, pick a plan, pay by card. You keep coaching.",
            scene: "qr",
            soon,
        },
        {
            time: "10:00 am",
            title: "Renewals bill themselves.",
            line: "The bill goes out on the day. Members pay by card into your own Stripe.",
            scene: "fees",
            soon,
        },
        {
            time: "12:30 pm",
            title: "Marcus cancels. Nora's in.",
            line: "The waitlist emails the open place to the next person.",
            scene: "wait",
        },
        {
            time: "2:00 pm",
            title: "One tap reminds everyone who's late.",
            line: "Each gets a link to pay from your own email address.",
            scene: "remind",
        },
        {
            time: "5:30 pm",
            title: "Jordan's evening fills up.",
            line: "Members see only the hours still open.",
            scene: "trainer",
        },
        {
            time: "8:45 pm",
            title: "A question becomes a lead.",
            line: "With a name, a trial slot and a day to call back.",
            scene: "lead",
        },
        {
            time: "10:00 pm",
            title: "Lights out. You know the number.",
            line: "Ask in plain words, on paid plans.",
            scene: "ask",
        },
    ],
    features: {
        title: "And all of this too.",
        tiles: [
            { scene: "checkin", title: "Check-in with one QR at the desk" },
            { scene: "nudge", title: "A reminder before every class" },
            { scene: "bill", title: "An invoice for every renewal", soon },
            { scene: "line", title: "Each member, one timeline" },
            { scene: "account", title: "Members check their own plan", soon },
            { scene: "shop", title: "Sell supplements too" },
            { scene: "batch", title: "Join the whole week in one go" },
            { scene: "wa", title: "A nudge from your own WhatsApp" },
        ],
    },
    crowd: { min: 20, max: 300, step: 1, fee: FEE },
    pipe: {
        alt: "A member pays 89 dollars and 89 dollars reaches the gym's own account. Saroh takes nothing.",
        account: "Your own Stripe",
        fine: "Stripe charges its own fee on each payment. Saroh charges only for its plan.",
    },
    prices: {
        title: "Start free. Pay when members pay online.",
        plans: {
            free: { line: "Get your gym online.", cta: "Start free" },
            grow: {
                line: soon
                    ? "For classes, coaches and card payments."
                    : "The day you just saw runs on Grow.",
                cta: "Choose Grow",
            },
            pro: {
                line: "For a second or third location.",
                cta: "Choose Pro",
            },
        },
        fine: "Prices in US dollars. Need more than Pro?",
        link: "See Max and every limit",
    },
    steps: {
        rows: soon
            ? [
                  ["Drop-in class", 20],
                  ["Training", FEE],
              ]
            : [
                  ["Monthly", FEE],
                  ["3 months", 240],
              ],
        through: "your own Stripe",
        add: {
            title: soon
                ? "Add classes, take payments"
                : "Add plans, plug in payments",
            line: "Payments go to your account. Connect your email for bills and reminders.",
        },
        ping: soon ? "Alex booked, $89" : "Alex joined, $89",
        last: soon
            ? "The next member books without calling you."
            : "The next member joins without calling you.",
    },
    faq: [
        {
            q: "What does free cover?",
            a: `Your gym's website, online bookings up to a monthly limit and invoices you write yourself, for as long as you like. Card payments ${soon ? "start on Grow. Memberships are coming soon." : "and memberships start on Grow."}`,
        },
        {
            q: "Does Saroh keep a share of my fees?",
            a: "No. Members pay by card straight into your own Stripe account. Stripe charges its own fee on each payment, and Saroh charges only for its plan.",
        },
        {
            q: "Are cards charged automatically each month?",
            a: soon
                ? "Not yet. Memberships are coming soon: on renewal day Saroh will make the bill and send it from your own email address, and the member pays it by card."
                : "Not yet. On renewal day Saroh makes the bill and sends it from your own email address. The member pays it by card.",
        },
        {
            q: "Which currencies can I charge in?",
            a: "US, Canadian, Australian, New Zealand and Singapore dollars, pounds, euros, UAE dirhams and South African rand. You choose one when you set up.",
        },
        {
            q: "Do my members need an app?",
            a: "No. They book and pay on your gym's website, in the browser on their phone.",
        },
        {
            q: "Will it send WhatsApp messages by itself?",
            a: "No. Reminder emails go out on their own. On WhatsApp, one tap opens your own number with the message ready, and you press send.",
        },
        {
            q: "Does it do attendance?",
            a: "Yes. Put one QR at the desk. A member scans it on their phone and the visit is saved. There is no fingerprint machine to buy.",
        },
        {
            q: "Can I bring my members in?",
            a: soon
                ? "Yes, from a CSV file."
                : "Yes, from a CSV file. Then give each one a plan.",
        },
    ],
});

/** A gym's words for the catalogue's rows. */
export const GYM_PLAN_WORDS: GymPlanWords = {
    site: "Your website on yourgym.saroh.app",
    domain: "Your own domain",
    payments: "Card payments into your own Stripe",
    noPayments: "Invoices you write yourself",
    memberships: "Memberships billed on the day",
    trainers: "coaches",
    branches: "locations",
};

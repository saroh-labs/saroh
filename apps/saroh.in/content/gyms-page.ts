import type { GymPlanWords } from "@saroh/marketing/gyms/plans";
import type { GymsWords } from "@saroh/marketing/gyms/words";

/**
 * `/for/gyms` as redrawn (design D, owner 23 Dec 2026), shown while the
 * `gyms-page` switch is on. The example gym, its people and its prices are
 * made up; Saroh's own prices and limits come from the catalogue, never from
 * here. Claims: `docs/architecture/MARKETING_CLAIMS.md` §18.
 */
const FEE = 1500;

export const GYMS_SEO = {
    title: "Gym management software in India, free to start",
    description:
        "Gym management software for India: members join and pay online, fees renew by UPI Autopay into your own account, with GST bills. Saroh takes no cut.",
};

export const gymsPage: GymsWords = {
    money: { symbol: "₹", locale: "en-IN" },
    hero: {
        title: "You run the floor. Saroh runs the desk.",
        line: "Your gym gets a website where members join, book and pay. Type its name to see yours.",
    },
    sample: {
        names: [
            "Anjali",
            "Kabir",
            "Neha",
            "Arjun",
            "Pooja",
            "Sameer",
            "Isha",
            "Dev",
            "Meera",
            "Farhan",
            "Tara",
            "Rohit",
        ],
        fee: FEE,
        fees: {
            title: "Fees in this month",
            totals: [61500, 63000, 64500, 68500, 70000],
            rows: [
                { name: "Rohit Verma", amount: FEE },
                { name: "Isha Rao", amount: FEE },
                { name: "Kabir Singh", amount: 4000 },
                { name: "Tara Menon", amount: FEE },
            ],
            how: "UPI Autopay",
        },
        wait: {
            out: "Rahul",
            next: "Priya",
            queue: ["Dev", "Meera"],
            mail: "Priya was emailed the free place",
        },
        late: ["Neha Kapoor", "Arjun Das", "Sameer Khan"],
        payBy: "Pay by UPI",
        trainer: {
            name: "Vikram",
            booked: { 1: "Meera", 2: "Farhan", 4: "Pooja", 5: "Dev" },
        },
        lead: "Sneha Iyer",
        bill: {
            business: "Fit Zone Gym",
            number: "Bill FZ-0418",
            row: ["GST", "Shown"],
            paidBy: "Paid by UPI",
        },
        askAnswer: "Neha Kapoor",
        shopPrice: 3000,
        member: "Rohit",
        nudge: "Hi Rohit, your monthly fee is due. Pay here in a minute:",
        host: "fitzone.saroh.app",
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
            line: "He scans the poster, picks a plan and pays. You keep coaching.",
            scene: "qr",
        },
        {
            time: "10:00 am",
            title: "Fees land between sets.",
            line: "UPI Autopay renews them into your own account.",
            scene: "fees",
        },
        {
            time: "12:30 pm",
            title: "Rahul cancels. Priya's in.",
            line: "The waitlist offers the place to the next person by email.",
            scene: "wait",
        },
        {
            time: "2:00 pm",
            title: "One tap reminds everyone who's late.",
            line: "Each gets a pay link from your own email address.",
            scene: "remind",
        },
        {
            time: "5:30 pm",
            title: "Vikram's evening fills up.",
            line: "Members see only the hours he is free.",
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
            { scene: "bill", title: "A GST bill for every renewal" },
            { scene: "line", title: "Each member, one timeline" },
            { scene: "account", title: "Members check their own plan" },
            { scene: "shop", title: "Sell supplements too" },
            { scene: "batch", title: "Batches, joined in one go" },
            { scene: "wa", title: "A nudge from your own WhatsApp" },
        ],
    },
    crowd: { min: 500, max: 5000, step: 100, fee: FEE },
    pipe: {
        alt: "A member pays 1,500 rupees and 1,500 rupees reaches the gym's own account. Saroh takes nothing.",
        account: "Your own account",
        fine: "Razorpay or Cashfree charge their own fee on each payment. Saroh charges only for its plan.",
    },
    prices: {
        title: "Start free. Pay when fees renew themselves.",
        plans: {
            free: { line: "Get your gym online.", cta: "Start free" },
            grow: {
                line: "The day you just saw runs on Grow.",
                cta: "Choose Grow",
            },
            pro: {
                line: "For a second or third branch.",
                cta: "Choose Pro",
            },
        },
        fine: "18% GST is added at checkout. Need more than Pro?",
        link: "See Max and every limit",
    },
    steps: {
        rows: [
            ["Monthly", FEE],
            ["Quarterly", 4000],
        ],
        through: "Razorpay or Cashfree",
        add: {
            title: "Add plans, plug in payments",
            line: "Fees go to your account. Connect your email for bills and reminders.",
        },
        ping: "Rohit joined, ₹1,500",
        last: "The next member joins without calling you.",
    },
    faq: [
        {
            q: "What does free cover?",
            a: "Your gym's website, online bookings up to a monthly limit and payments into your own account, for as long as you like. Memberships that renew themselves start on Grow.",
        },
        {
            q: "Does Saroh take a cut of my fees?",
            a: "No. Fees go straight into your own Razorpay or Cashfree account. They charge their own fee on each payment, and Saroh charges only for its plan.",
        },
        {
            q: "Do my members need an app?",
            a: "No. They join, book and pay on your gym's website, in the browser on their phone.",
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
            a: "Yes, from an Excel or CSV file. Then give each one a plan.",
        },
    ],
};

/** A gym's words for the catalogue's rows. */
export const GYM_PLAN_WORDS: GymPlanWords = {
    site: "Your website on yourgym.saroh.app",
    domain: "Your own domain",
    payments: "Online payments into your own account",
    noPayments: "Invoices you write yourself",
    memberships: "Memberships that renew themselves",
    trainers: "trainers",
    branches: "branches",
};

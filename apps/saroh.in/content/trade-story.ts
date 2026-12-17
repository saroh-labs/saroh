/**
 * The salon, clinic and online shop story pages' words (boards "Live demo
 * salon page", "clinic page" and "online shop page", owner 12 and 13 Dec
 * 2026): the landing's words (`home-story.ts`) with each trade's own headline,
 * story and feature rows over them. The example businesses are
 * `story-world.ts`'s.
 *
 * Not live: every claim here gets its row in
 * `docs/architecture/MARKETING_CLAIMS.md` before these pages replace the
 * /for/ pages. No price and no plan limit of Saroh's.
 */
import { homeStory } from "./home-story";
import type { StoryTradeKey } from "./story-world";
import { HOME_VIS } from "./story-world";

const H = homeStory;
type Chapters = typeof H.story.chapters;
/** The landing's chapters, with some of a trade's own words over them. */
const chapters = (
    over: Partial<Record<number, { text?: string; caption?: string }>>,
) =>
    H.story.chapters.map((c, i) => ({
        ...c,
        ...over[i],
    })) as unknown as Chapters;

const SALON_VIS = {
    ...HOME_VIS,
    pays: [
        HOME_VIS.pays[0],
        { a: "Divya Nair", m: "₹1,240", st: "Card", tone: "success" },
        HOME_VIS.pays[2],
    ],
} as const;

const CLINIC_VIS = {
    ...HOME_VIS,
    site: "kavidental.saroh.app",
    biz: "Kavi Dental",
    tag: "Dr Kavita Rao, dental surgeon",
    items: [
        { t: "Consultation", p: "₹500" },
        { t: "Cleaning", p: "₹1,200" },
    ],
    review: '"On time, and explained everything." Lata',
    day: "Wednesday 16 December",
    slots: [
        { t: "Taken", state: "taken" },
        { t: "10:20", state: "picked" },
        { t: "10:40", state: "free" },
        { t: "Taken", state: "taken" },
        { t: "11:20", state: "free" },
        { t: "11:40", state: "free" },
    ],
    total: "₹2,000",
    pays: [
        { a: "Fatima Khan", m: "₹500", st: "UPI", tone: "success" },
        { a: "Rakesh Gupta", m: "₹1,200", st: "Card", tone: "success" },
        { a: "Suresh Iyer", m: "₹300", st: "Desk", tone: "neutral" },
    ],
    mailSub: "Your Kavi Dental bill is waiting",
    mailBody:
        "Hi Rakesh, your ₹1,200 bill for cleaning is unpaid. You can pay it here in a minute.",
    mailBtn: "Pay ₹1,200",
    // A clinic's reminder carries no offer code.
    code: undefined,
    team: [
        { n: "Kavita Rao", r: "Owner" },
        { n: "Anil Menon", r: "Dentist" },
        { n: "Rekha Pillai", r: "Front desk" },
    ],
    answer: "3 patients, ₹2,700 in all.",
} as const;

const SHOP_VIS = {
    ...HOME_VIS,
    site: "kaagaz.saroh.app",
    biz: "Kaagaz Studio",
    tag: "Handmade cards and gift boxes",
    items: [
        { t: "Festive gift box", p: "₹1,240" },
        { t: "Card set of 6", p: "₹480" },
    ],
    review: '"Beautiful packing." Sneha',
    /** A shop's second picture is its stock, not a day's free times. */
    stock: [
        { t: "Festive gift box", n: "6 left", tone: "success" },
        { t: "Card set of 6", n: "14 left", tone: "success" },
        { t: "Notebook", n: "2 left", tone: "warning" },
    ],
    total: "₹2,070",
    pays: [
        { a: "Order #1042", m: "₹1,240", st: "UPI", tone: "success" },
        { a: "Order #1041", m: "₹480", st: "COD", tone: "info" },
        { a: "Order #1039", m: "₹350", st: "Card", tone: "success" },
    ],
    mailSub: "Your monthly box renews tomorrow",
    mailBody:
        "Hi Aditi, your monthly box from Kaagaz Studio renews on 12 January. Nothing to do if your Autopay is on.",
    code: "NEWYEAR10",
    team: [
        { n: "Nandini Joshi", r: "Owner" },
        { n: "Tara Deshmukh", r: "Packing" },
        { n: "Omkar Patil", r: "Deliveries" },
    ],
    ask: "What sold most this month?",
    answer: "Festive gift box, 14 orders.",
} as const;

export const tradeStory = {
    salon: {
        faqTitle: "What salon owners ask us.",
        ...H,
        follow: "Follow one client",
        hero: {
            ...H.hero,
            eyebrow: "For salons and parlours in India",
            before: "Clients book themselves. ",
            word: "Your phone stays quiet.",
            after: "",
            lede: "Clients pick a service and a free time on your salon's website, and pay online or at the counter. Each booking lands on the day's list, and the taken time disappears for everyone else.",
        },
        story: {
            ...H.story,
            title: "Follow one client, from your bio link to their second visit.",
        },
        features: {
            ...H.features,
            title: "Everything your salon can do on Saroh.",
            lead: "Your website, bookings, payments and bills, in one account. Free covers your first clients. Paid plans raise the limits and add your own domain and your stylists.",
            leadAskAi:
                "Your website, bookings, payments and bills, in one account. Free covers your first clients. Paid plans raise the limits and add your own domain, your stylists and Ask AI.",
            groups: [
                {
                    title: "Get found",
                    line: "Your salon's own website",
                    items: [
                        {
                            name: "Your salon's website",
                            line: "Every service with its price and time, on yoursalon.saroh.app. Your own domain on paid plans.",
                        },
                        {
                            name: "Your colours and photos",
                            line: "Pick a template, then change the colours, photos and words yourself.",
                        },
                        {
                            name: "Reviews from clients",
                            line: "Clients leave reviews, and they show on your site.",
                        },
                        {
                            name: "Blog posts",
                            line: "Post festive offers, new services and holiday timings.",
                        },
                    ],
                },
                {
                    title: "Get booked",
                    line: "Bookings without the calls",
                    items: [
                        {
                            name: "Online booking",
                            line: "Clients pick a service and a free time on your site. Taken times disappear for everyone else.",
                        },
                        {
                            name: "Each stylist has their own hours",
                            line: "Clients book the person they want, in the hours that person works.",
                        },
                        {
                            name: "Bookings you add yourself",
                            line: "Add a walk-in or a phone booking, and that time is taken online too.",
                        },
                        {
                            name: "Several branches",
                            line: "Run more than one salon from one account.",
                        },
                    ],
                },
                {
                    title: "Get paid",
                    line: "Paid online or at the counter",
                    items: [
                        {
                            name: "Payments into your own account",
                            line: "Through your own Razorpay or Cashfree. Saroh takes no cut.",
                        },
                        {
                            name: "Pay at the counter",
                            line: "Take cash or UPI after the service, and mark it paid on the same list.",
                        },
                        {
                            name: "Packages that renew",
                            line: "A monthly plan renews on its own by UPI Autopay or card.",
                        },
                        {
                            name: "GST bills",
                            line: "Made with every payment. Connect your email and each one is sent by itself.",
                        },
                    ],
                },
                {
                    title: "Keep clients",
                    line: "Regulars, not one-time visits",
                    items: [
                        {
                            name: "Client accounts",
                            line: "Clients sign in with an email code to see their bookings and bills.",
                        },
                        {
                            name: "Reminder emails",
                            line: "Sent from your connected email on their own, with a link to pay.",
                        },
                        {
                            name: "WhatsApp in one tap",
                            line: "Send a reminder from your own number when you choose.",
                        },
                        {
                            name: "Discount codes",
                            line: "On orders: a festive offer, or a code for a friend of a regular.",
                        },
                    ],
                },
                {
                    title: "Run the salon",
                    line: "One list, your stylists on it",
                    items: [
                        {
                            name: "One list for the day",
                            line: "Every visit, who it is with, and whether it is paid.",
                        },
                        {
                            name: "A page per client",
                            line: "Every visit, payment and bill for one person.",
                        },
                        {
                            name: "Stylists on the team",
                            line: "Each person sees their own bookings.",
                        },
                        {
                            name: "Ask AI, on paid plans",
                            claim: "ask-ai-plans" as const,
                            line: 'Ask about your salon in plain words, like "Who hasn\'t paid this month?"',
                        },
                    ],
                },
            ],
        },
        claim: {
            ...H.claim,
            lead: "Type your salon's name. This is the link you would put in your Instagram bio tonight.",
            label: "Your salon's name",
            placeholder: "Glow Studio",
            fallback: "yoursalon",
            shown: "Your salon's name",
            line: "Book a time here. Pay online or at the counter.",
        },
        vis: SALON_VIS,
        stockNote: "",
    },
    clinic: {
        faqTitle: "What clinics ask us.",
        ...H,
        follow: "Follow one patient",
        hero: {
            ...H.hero,
            eyebrow: "For clinics and doctors in India",
            before: "Patients book their slot. ",
            word: "No token queue.",
            after: "",
            lede: "Patients pick a visit and a free slot on your clinic's website, and pay online or at the desk. Each appointment lands on the day's list. Appointments and bills only, no medical records.",
            customer: "Patient",
        },
        story: {
            ...H.story,
            title: "Follow one patient, from your link to their next visit.",
            chapters: chapters({
                0: {
                    text: "{first} opens the link from your Google listing or a WhatsApp message. Your own website opens, with every fee on it.",
                },
                1: {
                    caption:
                        'No call, no "is doctor sitting today?", no waiting for you to reply.',
                },
                // A clinic's visits are usually outside GST, so its bill is not called a GST bill.
                3: {
                    text: "A bill is made and emailed to them the moment they pay.",
                },
                4: {
                    text: "Every visit and payment sits on the patient's page. Appointments and bills only, no medical records.",
                    caption:
                        "Every visit and payment, on one page per patient.",
                },
            }),
            invoice: "Bill",
            total: "Total",
            customerOf: "Patient of {biz}",
        },
        money: { ...H.money, title: "Your patients pay you. Not us." },
        features: {
            ...H.features,
            title: "Everything your clinic can do on Saroh.",
            lead: "Your website, appointments, payments and bills, in one account. No medical records. Free covers your first patients. Paid plans raise the limits and add your own domain and your staff.",
            leadAskAi:
                "Your website, appointments, payments and bills, in one account. No medical records. Free covers your first patients. Paid plans raise the limits and add your own domain, your staff and Ask AI.",
            groups: [
                {
                    title: "Get found",
                    line: "Your clinic's own website",
                    items: [
                        {
                            name: "Your clinic's website",
                            line: "Every visit with its fee and timings, on yourclinic.saroh.app. Your own domain on paid plans.",
                        },
                        {
                            name: "Your colours and photos",
                            line: "Pick a template, then change the colours, photos and words yourself.",
                        },
                        {
                            name: "Reviews from patients",
                            line: "Patients leave reviews, and they show on your site.",
                        },
                        {
                            name: "Blog posts",
                            line: "Post holiday timings, camps and new services.",
                        },
                    ],
                },
                {
                    title: "Get booked",
                    line: "Appointments without the calls",
                    items: [
                        {
                            name: "Online appointments",
                            line: "Patients pick a visit and a free slot on your site. Taken slots disappear for everyone else.",
                        },
                        {
                            name: "Each doctor has their own hours",
                            line: "Patients book the doctor they want, in the hours that doctor sits.",
                        },
                        {
                            name: "Appointments you add yourself",
                            line: "Add a walk-in or a phone booking, and that slot is taken online too.",
                        },
                        {
                            name: "Several branches",
                            line: "Run more than one clinic from one account.",
                        },
                    ],
                },
                {
                    title: "Get paid",
                    line: "Paid online or at the desk",
                    items: [
                        {
                            name: "Payments into your own account",
                            line: "Through your own Razorpay or Cashfree. Saroh takes no cut.",
                        },
                        {
                            name: "Pay at the desk",
                            line: "Take cash or UPI after the visit, and mark it paid on the same list.",
                        },
                        {
                            name: "Unpaid bills on one list",
                            line: "See who has been billed and has not paid yet.",
                        },
                        {
                            name: "Bills by email",
                            line: "Made with every payment. Connect your email and each one is sent by itself.",
                        },
                    ],
                },
                {
                    title: "Keep patients",
                    line: "Follow-ups, not forgotten visits",
                    items: [
                        {
                            name: "Patient accounts",
                            line: "Patients sign in with an email code to see their appointments and bills.",
                        },
                        {
                            name: "Reminder emails",
                            line: "Sent from your connected email on their own, with a link to pay.",
                        },
                        {
                            name: "WhatsApp in one tap",
                            line: "Message a patient from your own number when you choose.",
                        },
                        {
                            name: "Follow-up visits",
                            line: "A shorter visit at its own fee, booked the same way.",
                        },
                    ],
                },
                {
                    title: "Run the clinic",
                    line: "One list, your staff on it",
                    items: [
                        {
                            name: "One list for the day",
                            line: "Every appointment, who it is with, and whether it is paid.",
                        },
                        {
                            name: "A page per patient",
                            line: "Every visit, payment and bill for one person. No medical records.",
                        },
                        {
                            name: "Staff on the team",
                            line: "The front desk sees the day's list, and nothing they shouldn't.",
                        },
                        {
                            name: "Ask AI, on paid plans",
                            claim: "ask-ai-plans" as const,
                            line: 'Ask about your clinic in plain words, like "Who hasn\'t paid this month?"',
                        },
                    ],
                },
            ],
        },
        claim: {
            ...H.claim,
            lead: "Type your clinic's name. This is the link you would share on WhatsApp and Google tonight.",
            label: "Your clinic's name",
            placeholder: "Kavi Dental",
            fallback: "yourclinic",
            shown: "Your clinic's name",
            line: "Book a visit here. Pay online or at the desk.",
        },
        vis: CLINIC_VIS,
        stockNote: "",
    },
    shop: {
        faqTitle: "What online sellers ask us.",
        ...H,
        follow: "Follow one customer",
        hero: {
            ...H.hero,
            eyebrow: "For Instagram sellers and online shops in India",
            before: "Orders come in complete. ",
            word: "You stop selling in DMs.",
            after: "",
            lede: "Customers pick a product on your shop's page, add their address and pay online or choose cash on delivery. Each order lands on one list with everything you need to pack it.",
        },
        story: {
            ...H.story,
            title: "Follow one customer, from your bio link to their second order.",
            lead: "Watch {cust} go through {biz}. You don't lift a finger until it is time to pack.",
            chapters: chapters({
                1: {
                    text: "They choose what they want and where to send it, on their phone. Nobody has to DM you or wait for a reply.",
                    caption:
                        'No DM, no "price please?", no waiting for you to reply.',
                },
                4: {
                    text: "Every order and payment sits on their customer page. You can see who orders again, and who has gone quiet.",
                    caption:
                        "Every order and payment, on one page per customer.",
                },
            }),
        },
        features: {
            ...H.features,
            title: "Everything your shop can do on Saroh.",
            lead: "Your shop page, orders, payments and bills, in one account. Free covers your first orders. Paid plans raise the limits and add your own domain and a team.",
            leadAskAi:
                "Your shop page, orders, payments and bills, in one account. Free covers your first orders. Paid plans raise the limits and add your own domain, a team and Ask AI.",
            groups: [
                {
                    title: "Get found",
                    line: "Your own shop page",
                    items: [
                        {
                            name: "Your own shop",
                            line: "Every product with its photo and price, on yourshop.saroh.app. Your own domain on paid plans.",
                        },
                        {
                            name: "Your colours and photos",
                            line: "Pick a template, then change the colours, photos and words yourself.",
                        },
                        {
                            name: "Reviews from customers",
                            line: "Customers leave reviews, and they show on your shop.",
                        },
                        {
                            name: "Blog posts",
                            line: "Post new products, offers and festive order dates.",
                        },
                    ],
                },
                {
                    title: "Get orders",
                    line: "Orders without the DMs",
                    items: [
                        {
                            name: "Order online",
                            line: "Customers pick a product, add their address and pay, on their phone.",
                        },
                        {
                            name: "Stock that counts itself",
                            line: "Each order takes one off the count.",
                        },
                        {
                            name: "One status per order",
                            line: "To pack, ready, with the courier or delivered.",
                        },
                        {
                            name: "Tracking links",
                            line: "Add the courier's link to an order when it ships.",
                        },
                    ],
                },
                {
                    title: "Get paid",
                    line: "Money straight to your account",
                    items: [
                        {
                            name: "Payments into your own account",
                            line: "Through your own Razorpay or Cashfree. Saroh takes no cut.",
                        },
                        {
                            name: "Cash on delivery",
                            line: "Offer it when you want, and mark it paid on the same list.",
                        },
                        {
                            name: "Monthly boxes that renew",
                            line: "A subscription renews on its own by UPI Autopay or card.",
                        },
                        {
                            name: "GST bills",
                            line: "Made with every payment. Connect your email and each one is sent by itself.",
                        },
                    ],
                },
                {
                    title: "Keep customers",
                    line: "Second orders, not one-time buyers",
                    items: [
                        {
                            name: "Customer accounts",
                            line: "Customers sign in with an email code to see their orders and bills.",
                        },
                        {
                            name: "Reminder emails",
                            line: "Sent from your connected email on their own, with a link to pay.",
                        },
                        {
                            name: "WhatsApp in one tap",
                            line: "Message a customer from your own number when you choose.",
                        },
                        {
                            name: "Discount codes",
                            line: "A festive offer, or a code for a repeat customer.",
                        },
                    ],
                },
                {
                    title: "Run the shop",
                    line: "One list, one team",
                    items: [
                        {
                            name: "One list of orders",
                            line: "Every order with its address, item and payment in one place.",
                        },
                        {
                            name: "A page per customer",
                            line: "Every order, payment and bill for one person.",
                        },
                        {
                            name: "Team roles",
                            line: "Staff see what they need, and nothing they shouldn't.",
                        },
                        {
                            name: "Ask AI, on paid plans",
                            claim: "ask-ai-plans" as const,
                            line: 'Ask about your shop in plain words, like "What sold most this month?"',
                        },
                    ],
                },
            ],
        },
        claim: {
            ...H.claim,
            lead: "Type your shop's name. This is the link you would put in your Instagram bio tonight.",
            label: "Your shop's name",
            placeholder: "Kaagaz Studio",
            fallback: "yourshop",
            shown: "Your shop's name",
            line: "Order here. Pay online or on delivery.",
        },
        vis: SHOP_VIS,
        stockNote: "Each order takes one off the count.",
    },
} as const satisfies Partial<Record<StoryTradeKey, unknown>>;

export type TradeStoryKey = keyof typeof tradeStory;

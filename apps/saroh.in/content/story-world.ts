/**
 * The story pages' example businesses (boards "Live demo home" and its trade
 * pages, owner 12 and 13 Dec 2026): one gym, salon, clinic and online shop,
 * each with the customer the page follows, the owner's list and the morning
 * as it is without Saroh. The boards' own data, kept whole: the pages draw
 * these and nothing of their own. Prices here are the example businesses',
 * never Saroh's. Every person and business is made up.
 */
export type StoryTone = "success" | "warning" | "danger" | "neutral" | "info";

export interface StoryRow {
    a: string;
    b: string;
    m: string;
    st: string;
    tone: StoryTone;
}
export interface StoryNote {
    a: string;
    b: string;
    st: string;
    tone: StoryTone;
}

const P = (
    a: string,
    b: string,
    m: string,
    st: string,
    tone: StoryTone,
): StoryRow => ({ a, b, m, st, tone });
const N = (a: string, b: string, st: string, tone: StoryTone): StoryNote => ({
    a,
    b,
    st,
    tone,
});
const M = (who: string, t: string) => ({ who, t });
const O = (t: string, s: string, p: string) => ({ t, s, p });

export const STORY_TRADES = {
    gym: {
        label: "Gyms",
        word: "gym",
        biz: "Fit Zone Gym",
        owner: "Vikram Sethi",
        site: "fitzone.saroh.app",
        tagline: "Strength, HIIT and yoga in Sector 14",
        cust: "Rohit Verma",
        first: "Rohit",
        pick: "Choose a plan",
        cta: "Join",
        date: "9 Dec 2026",
        opts: [
            O("Monthly", "Gym floor and all classes", "₹1,500"),
            O("Quarterly", "Three months, paid once", "₹4,000"),
            O("Personal training", "12 sessions with a trainer", "₹6,000"),
        ],
        item: "Monthly membership",
        price: "₹1,500",
        lines: ["Renews on the 9th of every month", "By UPI Autopay"],
        pay: "Pay ₹1,500 with UPI Autopay",
        done: "You're in. It renews on 9 January.",
        dashTitle: "Fees, December",
        subA: "42 paid, 6 due, 3 overdue",
        subB: "43 paid, 5 due, 3 overdue",
        nr: P(
            "Rohit Verma",
            "Monthly, joined online",
            "₹1,500",
            "Paid by Autopay",
            "success",
        ),
        rows: [
            P(
                "Anjali Mehta",
                "Monthly, renews on the 6th",
                "₹1,500",
                "Paid by Autopay",
                "success",
            ),
            P("Kabir Singh", "Quarterly", "₹4,000", "Due today", "warning"),
            P(
                "Neha Kapoor",
                "Monthly, reminder emailed",
                "₹1,500",
                "Overdue 6 days",
                "danger",
            ),
        ],
        bill: "FZ-0418",
        toast: "Bill FZ-0418 emailed to Rohit",
        needs: [
            N(
                "3 fees are overdue",
                "Reminders went by email. WhatsApp is one tap.",
                "3 overdue",
                "danger",
            ),
            N(
                "Kabir's quarterly fee",
                "₹4,000, due today",
                "Due today",
                "warning",
            ),
            N(
                "7 am strength class",
                "12 of 12 places booked",
                "Full",
                "neutral",
            ),
        ],
        caps: [
            "A member opens your link and picks a plan.",
            "They pay by UPI Autopay. Next month renews on its own.",
            "The fee lands in your account, and your list updates.",
            "A GST bill goes to them by email.",
            "Next morning, one screen shows what needs you.",
        ],
        baTitle:
            "Fees in a register. Questions on WhatsApp. Memory for the rest.",
        baText: "Most gym owners start the day answering the same messages and chasing the same fees. Here is the same morning, twice.",
        unread: "17 unread",
        tool: "a fee register, page 14",
        msgs: [
            M("Pooja", "Is the 7 pm batch full today?"),
            M("Neha", "I'll pay the fee tomorrow, promise."),
            M("Arjun", "Which UPI number do I send it to?"),
            M("Kabir", "Sent ₹4,000. Please check."),
            M("Sameer", "Is my plan still on? It has been a month."),
        ],
        clean: [
            N("7 pm batch", "9 of 12 places booked online", "Open", "neutral"),
            N(
                "Neha Kapoor",
                "Reminder emailed on its own",
                "Overdue 6 days",
                "danger",
            ),
            N(
                "Kabir Singh",
                "₹4,000 paid by UPI, bill sent",
                "Paid",
                "success",
            ),
            N(
                "Sameer Ali",
                "Plan active till 20 December",
                "Active",
                "success",
            ),
        ],
        stats: [
            { k: "Payments", v: "3" },
            { k: "Paid in all", v: "₹4,500" },
            { k: "Member since", v: "Oct" },
        ],
        hist: [
            { d: "9 Dec", t: "Monthly fee, ₹1,500, UPI Autopay" },
            { d: "9 Nov", t: "Monthly fee, ₹1,500, UPI Autopay" },
            { d: "9 Oct", t: "Joined on fitzone.saroh.app, ₹1,500" },
        ],
    },
    salon: {
        label: "Salons",
        word: "salon",
        biz: "Glow Studio",
        owner: "Meenal Arora",
        site: "glowstudio.saroh.app",
        tagline: "Hair, skin and nails in Malviya Nagar",
        cust: "Ritu Malhotra",
        first: "Ritu",
        pick: "Choose a service",
        cta: "Book",
        date: "12 Dec 2026",
        opts: [
            O("Haircut and blow-dry", "45 min, with Priya", "₹800"),
            O("Hair colour", "2 hours", "₹2,400"),
            O("Manicure", "40 min", "₹600"),
        ],
        item: "Haircut and blow-dry",
        price: "₹800",
        lines: ["Saturday 12 December, 10:45", "With Priya, 45 minutes"],
        pay: "Book and pay ₹800",
        done: "Booked for Saturday, 10:45 with Priya.",
        dashTitle: "Saturday 12 December",
        subA: "10 visits, 4 free slots",
        subB: "11 visits, 3 free slots",
        nr: P(
            "10:45, Ritu Malhotra",
            "Haircut and blow-dry, Priya",
            "₹800",
            "Paid online",
            "success",
        ),
        rows: [
            P(
                "10:00, Sana Sheikh",
                "Hair colour, Asha",
                "₹2,400",
                "Pay at counter",
                "neutral",
            ),
            P(
                "12:00, Divya Nair",
                "Bridal trial, Priya",
                "₹3,500",
                "Paid online",
                "success",
            ),
            P("1:30, Free slot", "Showing on your website", "", "Open", "info"),
        ],
        bill: "GS-0412",
        toast: "Bill GS-0412 emailed to Ritu",
        needs: [
            N(
                "3 free slots today",
                "Clients can book them on your site",
                "Open",
                "info",
            ),
            N(
                "Sana pays at the counter",
                "₹2,400, 10:00 with Asha",
                "To collect",
                "warning",
            ),
            N("11 visits today", "First one at 10:00", "Today", "neutral"),
        ],
        caps: [
            "A client opens your link and picks a service.",
            "They pick a free time and pay online.",
            "The visit lands on today's list. That slot is gone for everyone else.",
            "A GST bill goes to them by email.",
            "Next morning, one screen shows what needs you.",
        ],
        baTitle: "An appointment diary, a ringing phone and a full inbox.",
        baText: 'Most salon owners spend the morning answering "are you free?" between clients. Here is the same morning, twice.',
        unread: "23 unread",
        tool: "an appointment diary",
        msgs: [
            M("Ritu", "Are you free Saturday morning?"),
            M("Sana", "How much is hair colour?"),
            M("Divya", "Can I move to 5 pm instead?"),
            M("Pooja", "Is Priya in today?"),
            M("Anita", "Sorry, running 20 minutes late."),
        ],
        clean: [
            N(
                "10:45, Ritu Malhotra",
                "Booked and paid online",
                "Paid",
                "success",
            ),
            N("1:30", "Free, showing on your website", "Open", "info"),
            N(
                "10:00, Sana Sheikh",
                "Hair colour, pays at the counter",
                "To collect",
                "warning",
            ),
            N(
                "Price list",
                "Every service and price on your page",
                "Live",
                "neutral",
            ),
        ],
        stats: [
            { k: "Visits", v: "3" },
            { k: "Spent", v: "₹3,800" },
            { k: "First visit", v: "Sep" },
        ],
        hist: [
            { d: "12 Dec", t: "Haircut and blow-dry, ₹800, paid online" },
            { d: "14 Nov", t: "Hair colour, ₹2,400, paid at counter" },
            { d: "20 Sep", t: "Manicure, ₹600, booked online" },
        ],
    },
    clinic: {
        label: "Clinics",
        word: "clinic",
        biz: "Kavi Dental",
        owner: "Kavita Rao",
        site: "kavidental.saroh.app",
        tagline: "Dr Kavita Rao, dental surgeon, Koramangala",
        cust: "Fatima Khan",
        first: "Fatima",
        pick: "Choose a visit",
        cta: "Book",
        date: "16 Dec 2026",
        opts: [
            O("Consultation", "20 min", "₹500"),
            O("Cleaning", "40 min", "₹1,200"),
            O("Follow-up", "10 min", "₹300"),
        ],
        item: "Consultation",
        price: "₹500",
        lines: [
            "Wednesday 16 December, 10:20",
            "With Dr Kavita Rao, 20 minutes",
        ],
        pay: "Book and pay ₹500",
        done: "Booked for Wednesday, 10:20.",
        dashTitle: "Wednesday 16 December",
        subA: "13 appointments, 5 free slots",
        subB: "14 appointments, 4 free slots",
        nr: P(
            "10:20, Fatima Khan",
            "Consultation, booked online",
            "₹500",
            "Paid online",
            "success",
        ),
        rows: [
            P(
                "10:00, Suresh Iyer",
                "Follow-up",
                "₹300",
                "Pay at desk",
                "neutral",
            ),
            P("10:40, Rakesh Gupta", "Cleaning", "₹1,200", "Bill sent", "info"),
            P("11:20, Lata Joshi", "Consultation", "₹500", "Booked", "neutral"),
        ],
        bill: "KD-0231",
        toast: "Bill KD-0231 emailed to Fatima",
        needs: [
            N(
                "4 free slots today",
                "Patients can book them online",
                "Open",
                "info",
            ),
            N(
                "Rakesh has not paid yet",
                "₹1,200, bill sent",
                "Unpaid",
                "warning",
            ),
            N(
                "14 appointments today",
                "First one at 10:00",
                "Today",
                "neutral",
            ),
        ],
        caps: [
            "A patient opens your link and picks a visit.",
            "They pick a free slot. Pay now or at the desk.",
            "The appointment lands on the day's list.",
            "A GST bill goes to them by email.",
            "Next morning, one screen shows what needs you.",
        ],
        baTitle: "A token register, missed calls and a queue at the desk.",
        baText: "Most small clinics run the day from a register and a phone that never stops. Appointments and bills only, no medical records. Here is the same morning, twice.",
        unread: "19 unread",
        tool: "a token register at the desk",
        msgs: [
            M("Suresh", "Is doctor sitting today?"),
            M("Lata", "Can I get a 6 pm slot?"),
            M("Rakesh", "What is the consultation fee?"),
            M("Fatima", "I'm outside. Is it my turn?"),
            M("Imran", "Please send the bill again."),
        ],
        clean: [
            N(
                "10:20, Fatima Khan",
                "Booked online, consultation",
                "Paid",
                "success",
            ),
            N("6:00 pm", "Free, patients book it online", "Open", "info"),
            N("Rakesh Gupta", "Bill KD-0229 emailed", "Bill sent", "info"),
            N(
                "Fee list",
                "Every visit and its fee on your page",
                "Live",
                "neutral",
            ),
        ],
        stats: [
            { k: "Visits", v: "3" },
            { k: "Paid in all", v: "₹1,100" },
            { k: "First visit", v: "Mar" },
        ],
        hist: [
            { d: "16 Dec", t: "Consultation, ₹500, paid online" },
            { d: "2 Jun", t: "Follow-up, ₹300, paid at desk" },
            { d: "18 Mar", t: "Follow-up, ₹300, paid at desk" },
        ],
    },
    shop: {
        label: "Online shops",
        word: "shop",
        biz: "Kaagaz Studio",
        owner: "Nandini Joshi",
        site: "kaagaz.saroh.app",
        tagline: "Handmade cards and gift boxes from Pune",
        cust: "Aditi Kulkarni",
        first: "Aditi",
        pick: "Choose a product",
        cta: "Order",
        date: "11 Dec 2026",
        opts: [
            O("Festive gift box", "Cards, candle, sweets tin", "₹1,240"),
            O("Card set of 6", "Hand-painted", "₹480"),
            O("Notebook", "A5, handmade paper", "₹350"),
        ],
        item: "Festive gift box",
        price: "₹1,240",
        lines: ["Deliver to Kothrud, Pune", "Pay by UPI or card"],
        pay: "Pay ₹1,240",
        done: "Order #1042 placed and paid.",
        dashTitle: "Orders this week",
        subA: "8 new, 3 to pack",
        subB: "9 new, 4 to pack",
        nr: P(
            "#1042, Aditi, Pune",
            "Festive gift box, paid online",
            "₹1,240",
            "To pack",
            "warning",
        ),
        rows: [
            P(
                "#1040, Sneha, Mumbai",
                "Card set of 6, paid online",
                "₹480",
                "Ready",
                "neutral",
            ),
            P(
                "#1038, Imran, Lucknow",
                "Gift box, tracking link added",
                "₹1,240",
                "With courier",
                "info",
            ),
            P(
                "#1036, Nisha, Jaipur",
                "Notebook, paid online",
                "₹350",
                "Delivered",
                "success",
            ),
        ],
        bill: "KS-1042",
        toast: "Bill KS-1042 emailed to Aditi",
        needs: [
            N(
                "4 orders to pack",
                "The oldest is from Monday",
                "To pack",
                "warning",
            ),
            N(
                "Add a tracking link",
                "Order #1040 is ready to ship",
                "Ready",
                "neutral",
            ),
            N(
                "₹480 to collect",
                "Order #1041, cash on delivery",
                "COD",
                "info",
            ),
        ],
        caps: [
            "A customer taps your bio link and picks a product.",
            "They pay online, or choose cash on delivery.",
            "The order lands on your list, ready to pack.",
            "A GST bill goes to them by email.",
            "Next morning, one screen shows what needs you.",
        ],
        baTitle:
            "Orders in DMs, addresses in screenshots, payments in your head.",
        baText: "Most Instagram sellers take orders one chat at a time. Here is the same morning, twice.",
        unread: "31 unread DMs",
        tool: "a notebook of orders",
        msgs: [
            M("Aditi", "Price please?"),
            M("Imran", "Do you deliver to Lucknow?"),
            M("Sneha", "Is the gift box still there?"),
            M("Nisha", "How do I pay? GPay?"),
            M("Rhea", "Where is my order? I ordered last week."),
        ],
        clean: [
            N(
                "#1042, Aditi",
                "Address, item and payment in one place",
                "To pack",
                "warning",
            ),
            N("#1038, Imran", "Tracking link added", "With courier", "info"),
            N("#1036, Nisha", "Paid online, bill sent", "Delivered", "success"),
            N(
                "Price list",
                "Every product and price on your shop page",
                "Live",
                "neutral",
            ),
        ],
        stats: [
            { k: "Orders", v: "3" },
            { k: "Spent", v: "₹2,070" },
            { k: "First order", v: "Sep" },
        ],
        hist: [
            { d: "11 Dec", t: "Festive gift box, ₹1,240, paid online" },
            { d: "2 Nov", t: "Card set of 6, ₹480, paid online" },
            { d: "18 Sep", t: "Notebook, ₹350, paid online" },
        ],
    },
};

export type StoryTradeKey = keyof typeof STORY_TRADES;
export type StoryTrade = (typeof STORY_TRADES)[StoryTradeKey];
export const STORY_ORDER: readonly StoryTradeKey[] = [
    "gym",
    "salon",
    "clinic",
    "shop",
];

/** What the feature rows' five pictures draw: one example business's site, day, money, email and team. */
export const HOME_VIS = {
    site: "glowstudio.saroh.app",
    biz: "Glow Studio",
    tag: "Hair, skin and nails",
    items: [
        { t: "Haircut and blow-dry", p: "₹800" },
        { t: "Hair colour", p: "₹2,400" },
    ],
    review: '"Priya is the best." Ritu',
    day: "Saturday 12 December",
    slots: [
        { t: "Taken", state: "taken" },
        { t: "10:45", state: "picked" },
        { t: "11:30", state: "free" },
        { t: "Taken", state: "taken" },
        { t: "1:30", state: "free" },
        { t: "2:15", state: "free" },
    ],
    total: "₹4,440",
    pays: [
        { a: "Ritu Malhotra", m: "₹800", st: "UPI", tone: "success" },
        { a: "Order #1042", m: "₹1,240", st: "COD", tone: "info" },
        { a: "Sana Sheikh", m: "₹2,400", st: "Counter", tone: "neutral" },
    ],
    mailSub: "Your plan renews tomorrow",
    mailBody:
        "Hi Ritu, your monthly plan with Glow Studio renews on 12 January. Nothing to do if your Autopay is on.",
    mailBtn: "See my plan",
    code: "FRIEND10",
    team: [
        { n: "Meenal Arora", r: "Owner" },
        { n: "Priya Singh", r: "Stylist" },
        { n: "Asha Verma", r: "Front desk" },
    ],
    ask: "Who hasn't paid this month?",
    answer: "3 customers, ₹5,400 in all.",
} as const;

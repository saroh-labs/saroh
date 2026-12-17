/**
 * The gym story page's words and its example gym (board "Live demo gym page,
 * features as rows", owner 12 and 13 Dec 2026): Fit Zone Gym, its member
 * Rohit Verma and three months of his fee. Every person and business is made
 * up; the prices are the example gym's, never Saroh's.
 *
 * Not live: every claim here gets its row in
 * `docs/architecture/MARKETING_CLAIMS.md` before this page replaces
 * /for/gyms (Autopay renewals, reminder emails, "no cut", class places).
 */
const R = (a: string, b: string, m: string, st: string, tone: Tone) => ({
    a,
    b,
    m,
    st,
    tone,
});
type Tone = "ok" | "warn" | "bad" | "plain" | "info";

export const gymStory = {
    follow: "Follow one member",
    hero: {
        eyebrow: "For gyms and fitness studios in India",
        before: "Members pay on their own. You stop ",
        mark: "chasing fees.",
        lede: "Members join on your gym's website and pay by UPI Autopay. The fee renews every month, straight into your own account, and one list shows who has paid, who is due and who is late.",
        legend: "The demo, step by step",
        play: "Play the demo",
        pause: "Pause the demo",
        step: "Step",
        of: "of",
        site: "fitzone.saroh.app",
        member: "Member",
        biz: "Fit Zone Gym",
        owner: "Vikram Sethi",
        you: "You",
        pick: "Choose a plan",
        item: "Monthly membership",
        price: "₹1,500",
        lines: [
            "Starts today. Renews on the 9th of every month.",
            "Name: Rohit Verma",
        ],
        paidInto: "Paid into Fit Zone Gym's own account",
        pay: "Pay ₹1,500 with UPI Autopay",
        joined: "You're in, Rohit",
        joinedLine: "₹1,500 paid. Your plan renews on 9 January.",
        bill: "FZ-0418",
        billIn: "Bill {bill} in your email",
        toast: "Bill FZ-0418 emailed to Rohit",
        renewedAt: "9 January, 6:02 am",
        renewed: "₹1,500 paid by UPI Autopay",
        renewedLine: "To Fit Zone Gym, for January. Nothing for you to do.",
        dash: {
            dec: "Collected in December",
            jan: "Collected in January, so far",
            before: "42 paid, 6 due, 3 late",
            after: "43 paid, 5 due, 3 late",
            janSub: "13 renewed today",
            // What the owner's total counts between: before the sale, after it, and the January run.
            from: 63000,
            to: 64500,
            janTo: 19500,
        },
        newRow: {
            a: "Rohit Verma",
            m: "₹1,500",
            dec: { b: "Monthly, joined online", st: "Paid by Autopay" },
            jan: { b: "Renewed by Autopay, 9 Jan", st: "Renewed" },
        },
        decRows: [
            R(
                "Anjali Mehta",
                "Monthly, renews on the 6th",
                "₹1,500",
                "Paid by Autopay",
                "ok",
            ),
            R("Kabir Singh", "Quarterly", "₹4,000", "Due today", "warn"),
            R(
                "Neha Kapoor",
                "Monthly, reminder emailed",
                "₹1,500",
                "Overdue 6 days",
                "bad",
            ),
        ],
        janRows: [
            R(
                "Anjali Mehta",
                "Renewed by Autopay, 6 Jan",
                "₹1,500",
                "Paid",
                "ok",
            ),
            R(
                "Sameer Ali",
                "Renewed by Autopay, 8 Jan",
                "₹1,500",
                "Paid",
                "ok",
            ),
            R(
                "Kabir Singh",
                "Quarterly, due 9 Jan",
                "₹4,000",
                "Due today",
                "warn",
            ),
        ],
        caps: [
            "Rohit opens your link from Instagram and picks a plan.",
            "He pays by UPI Autopay. One tap, no cash, no screenshot.",
            "The fee lands in your account, and your list updates by itself.",
            "A GST bill goes to him by email. You write nothing.",
            "A month later, it renews on its own. Nobody asked anybody.",
        ],
    },
    plans: [
        { t: "Monthly", s: "Gym floor and all classes", p: "₹1,500" },
        { t: "Quarterly", s: "Three months, paid once", p: "₹4,000" },
        {
            t: "Personal training",
            s: "12 sessions with a trainer",
            p: "₹6,000",
        },
    ],
    feeDay: {
        title: "Fee day, the way it goes today.",
        lead: 'A register at the desk, a phone full of "I\'ll pay tomorrow", and a list of names only you can read. Here is the same fee day on Saroh.',
        today: "Today",
        withSaroh: "With Saroh",
        legend: "Show fee day",
        flips: "Flips on its own, or tap",
        phone: "Your phone, 9 Dec",
        unread: "17 unread",
        msgs: [
            { who: "Neha", t: "I'll pay the fee tomorrow, promise." },
            { who: "Arjun", t: "Which UPI number do I send it to?" },
            { who: "Kabir", t: "Sent ₹4,000. Please check." },
            { who: "Sameer", t: "Is my plan still on?" },
        ],
        registerTitle: "Fees, Dec. Page 14",
        register: [
            { n: "Anjali M.", v: "1500 ✓" },
            { n: "Kabir S.", v: "4000 ?" },
            { n: "Neha K.", v: "tmrw" },
            { n: "Arjun", v: "UPI? check" },
            { n: "Sameer A.", v: "—" },
            { n: "Pooja R.", v: "1500 ✓" },
        ],
        todayNote:
            "Who paid by UPI to your personal number? You check the bank app, then the register, then the chats.",
        list: "Saroh, 9 Dec",
        calm: "38 paid on their own",
        clean: [
            {
                a: "Anjali Mehta",
                b: "Renewed by Autopay at 6:02 am",
                st: "Paid",
                tone: "ok",
            },
            {
                a: "Kabir Singh",
                b: "₹4,000 paid by UPI, bill sent",
                st: "Paid",
                tone: "ok",
            },
            {
                a: "Neha Kapoor",
                b: "Reminder emailed on its own",
                st: "Overdue 6 days",
                tone: "bad",
            },
            {
                a: "Sameer Ali",
                b: "Plan active till 20 December",
                st: "Active",
                tone: "plain",
            },
        ],
        withNote:
            "Every payment comes in with the member's name on it. Nothing to match by hand.",
    },
    month: {
        title: "Three months of one member. Including the month he forgot.",
        lead: "Rohit joins Fit Zone Gym in October. Watch what you do, and what you don't have to.",
        label: "The months, step by step",
        chapters: [
            {
                when: "9 October",
                title: "Joins.",
                text: "Rohit sees the link in your Instagram bio, opens your gym's page and joins on the Monthly plan. You were training a client. You find out from your list.",
                caption:
                    "The page is the gym's own, in its own colours. Rohit found it from the gym's Instagram bio.",
            },
            {
                when: "9 November",
                title: "Renews.",
                text: "His fee renews by UPI Autopay, along with everyone else's on the 9th. A GST bill goes out with each one.",
                caption:
                    "Renewals on the 9th come in by themselves. Each one already has a GST bill attached.",
            },
            {
                when: "9 December",
                title: "Misses one.",
                text: "His Autopay doesn't go through this month. You see it on your list the same morning, not when you check the register.",
                caption:
                    "You don't find out at the end of the month. You see it the same morning.",
            },
            {
                when: "12 December",
                title: "Gets reminded.",
                text: "Saroh emails him a reminder with a pay link. If you want, you nudge him on WhatsApp from your own number in one tap.",
                caption:
                    "Emails go out on their own. WhatsApp is one tap, from your own number, when you choose.",
            },
            {
                when: "12 December",
                title: "Pays.",
                text: "He pays from the link on his phone. The money goes to your account, the bill goes to him, and he is back to paid.",
                caption:
                    "Every payment, reminder and bill for a member, on one page.",
            },
        ],
        joinAt: "fitzone.saroh.app/join",
        tagline: "Strength, HIIT and yoga in Sector 14. Open 5 am to 10 pm.",
        join: "Join",
        novTitle: "Fees, November",
        novDate: "9 Nov",
        novRows: [
            R(
                "Rohit Verma",
                "Renewed by Autopay, bill FZ-0502",
                "₹1,500",
                "Paid",
                "ok",
            ),
            R("Anjali Mehta", "Renewed by Autopay", "₹1,500", "Paid", "ok"),
            R("Pooja Rana", "Renewed by Autopay", "₹1,500", "Paid", "ok"),
            R("Arjun Das", "Paid at the counter", "₹1,500", "Paid", "plain"),
        ],
        failedTitle: "1 renewal failed",
        failedText:
            "Rohit's UPI Autopay for December didn't go through. A reminder with a pay link was emailed to him at 9:00 am.",
        member: "Rohit Verma",
        due: "Monthly, due 9 Dec",
        fee: "₹1,500",
        overdue: "Overdue 3 days",
        mailMeta: "Email to Rohit, sent on its own",
        mailAt: "12 Dec, 9:00",
        mailSub: "Your Fit Zone Gym fee for December",
        mailBody:
            "Hi Rohit, your ₹1,500 monthly fee is due. You can pay it here in a minute.",
        mailBtn: "Pay ₹1,500",
        nudge: "Want to nudge him yourself?",
        nudgeLine:
            "Opens your own WhatsApp with the message and link filled in.",
        nudgeBtn: "Remind on WhatsApp",
        since: "Member since 9 Oct, Monthly",
        paidUp: "Paid up",
        hist: [
            { d: "12 Dec", t: "Paid ₹1,500 from the reminder link" },
            { d: "12 Dec", t: "Reminder emailed with a pay link" },
            { d: "9 Dec", t: "Autopay did not go through" },
            { d: "9 Nov", t: "Renewed by Autopay, ₹1,500" },
            { d: "9 Oct", t: "Joined on fitzone.saroh.app, ₹1,500" },
        ],
    },
    classes: {
        title: "Classes that fill themselves.",
        lead: "Members book a place from their phone. When a class is full, it says full, so nobody turns up to a packed room.",
        head: "Tomorrow's classes",
        date: "Thu 10 Dec",
        with: "with",
        booked: "{n} of {cap} booked",
        full: "Full",
        left: "{n} left",
        list: [
            { time: "6:00 am", name: "HIIT", coach: "Vikram", n: 12, cap: 12 },
            {
                time: "7:00 am",
                name: "Strength",
                coach: "Vikram",
                n: 9,
                cap: 12,
            },
            {
                time: "6:00 pm",
                name: "Yoga flow",
                coach: "Meenu",
                n: 5,
                cap: 15,
            },
            { time: "7:30 pm", name: "Zumba", coach: "Tanya", n: 14, cap: 20 },
        ],
    },
    calc: {
        title: "How much is sitting unpaid at your gym?",
        members: "Members",
        fee: "Monthly fee",
        late: "Members who pay late in a month",
        waiting: "Waiting to be collected, each month",
        from: "from about {n} members you would otherwise message one by one.",
        note: "Your numbers, not ours. Saroh emails each of them a reminder with a pay link, and shows you who is still late.",
    },
    money: {
        title: "Fees go to you. Not us.",
        lead: "You connect your own Razorpay or Cashfree account. Saroh is the website and the list, never the bank, and it takes no cut.",
        pays: "Rohit pays",
        account: "Fit Zone Gym's own account",
        amount: "₹1,500",
        cut: "Saroh's cut",
        nothing: "₹0",
    },
    features: {
        title: "Everything your gym can do on Saroh.",
        lead: "Joining, fees, classes and bills, in one account. Free covers your first members. Paid plans raise the limits and add your own domain and trainers.",
        leadAskAi:
            "Joining, fees, classes and bills, in one account. Free covers your first members. Paid plans raise the limits and add your own domain, trainers and Ask AI.",
        groups: [
            {
                title: "Get found",
                line: "Your gym's own website",
                items: [
                    {
                        name: "Your gym's website",
                        line: "Plans, classes, timings and prices on yourgym.saroh.app. Your own domain on paid plans.",
                    },
                    {
                        name: "Your colours and photos",
                        line: "Pick a template, then change the colours, photos and words yourself.",
                    },
                    {
                        name: "Reviews from members",
                        line: "Members leave reviews, and they show on your site.",
                    },
                    {
                        name: "Blog posts",
                        line: "Post new batches, holiday timings and offers.",
                    },
                ],
            },
            {
                title: "Get members",
                line: "Joining without a form at the desk",
                items: [
                    {
                        name: "Join online",
                        line: "New members pick a plan and pay from their phone.",
                    },
                    {
                        name: "Classes with places",
                        line: "Members book a place. When a class is full, it says full.",
                    },
                    {
                        name: "Personal training sessions",
                        line: "Members book a trainer's free time.",
                    },
                    {
                        name: "Several branches",
                        line: "Run more than one gym from one account.",
                    },
                ],
            },
            {
                title: "Get paid",
                line: "Fees in, without the chasing",
                items: [
                    {
                        name: "Fees into your own account",
                        line: "Through your own Razorpay or Cashfree. Saroh takes no cut.",
                    },
                    {
                        name: "UPI Autopay renewals",
                        line: "Monthly fees renew on their own.",
                    },
                    {
                        name: "Cash at the desk",
                        line: "Mark it paid, and it shows on the same list.",
                    },
                    {
                        name: "GST bills",
                        line: "Made with every payment. Connect your email and each one is sent by itself.",
                    },
                ],
            },
            {
                title: "Keep members",
                line: "Fewer quiet drop-outs",
                items: [
                    {
                        name: "Reminder emails",
                        line: "Sent from your connected email when a fee is due, with a pay link.",
                    },
                    {
                        name: "WhatsApp in one tap",
                        line: "Nudge a member from your own number.",
                    },
                    {
                        name: "Member accounts",
                        line: "Members sign in with an email code to see their plan and bookings.",
                    },
                    {
                        name: "Discount codes",
                        line: "On orders: a New Year offer, or a code for a friend of a member.",
                    },
                ],
            },
            {
                title: "Run the gym",
                line: "One list, your trainers on it",
                items: [
                    {
                        name: "One fee list",
                        line: "Paid, due and late for every member.",
                    },
                    {
                        name: "A page per member",
                        line: "Every payment, reminder and bill for one person.",
                    },
                    {
                        name: "Trainers on the team",
                        line: "Each trainer sees their own classes and sessions.",
                    },
                    {
                        name: "Ask AI, on paid plans",
                        claim: "ask-ai-plans" as const,
                        line: 'Ask "Who hasn\'t paid this month?" and get the list.',
                    },
                ],
                note: "Not yet: attendance and check-in. Check-in with a QR code at the desk is being built.",
            },
        ],
    },
    vis: {
        site: "fitzone.saroh.app",
        biz: "Fit Zone Gym",
        tag: "Open 5 am to 10 pm",
        items: [
            { t: "Monthly", p: "₹1,500" },
            { t: "Quarterly", p: "₹4,000" },
        ],
        review: '"Clean, and the trainers care." Pooja',
        day: "Personal training with Vikram, Thu",
        slots: [
            { t: "Taken", state: "taken" },
            { t: "7:00", state: "picked" },
            { t: "8:00", state: "free" },
            { t: "5:00 pm", state: "free" },
            { t: "Taken", state: "taken" },
            { t: "7:00 pm", state: "free" },
        ],
        total: "₹7,000",
        pays: [
            { a: "Rohit Verma", m: "₹1,500", st: "Autopay", tone: "ok" },
            { a: "Kabir Singh", m: "₹4,000", st: "UPI", tone: "ok" },
            { a: "Arjun Das", m: "₹1,500", st: "Desk", tone: "plain" },
        ],
        mailSub: "Your Fit Zone Gym fee for December",
        mailBody:
            "Hi Neha, your ₹1,500 monthly fee is due. You can pay it here in a minute.",
        mailBtn: "Pay ₹1,500",
        code: "NEWYEAR10",
        team: [
            { n: "Vikram Sethi", r: "Owner" },
            { n: "Meenu Rawat", r: "Yoga trainer" },
            { n: "Tanya Bose", r: "Front desk" },
        ],
        ask: "Who hasn't paid this month?",
        answer: "3 members, ₹4,500 in all.",
    },
    faqTitle: "What gym owners ask us.",
    claim: {
        title: "Your gym's link, ready tonight.",
        lead: "Type your gym's name. Put the link in your Instagram bio, and the next member can join without calling you.",
        label: "Your gym's name",
        placeholder: "Fit Zone Gym",
        fallback: "yourgym",
        shown: "Your gym's name",
        line: "Join online. Pay by UPI Autopay.",
        note: "A sample. You set your own plans, prices, colours and words.",
        plans: [
            { t: "Monthly", p: "₹1,500" },
            { t: "Quarterly", p: "₹4,000" },
        ],
    },
    honest: {
        title: "Saroh is new. Try it yourself.",
        line: "We have no gym stories to show yet, so we won't make any up. Fit Zone Gym and its members are examples.",
    },
} as const;

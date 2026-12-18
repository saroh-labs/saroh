/**
 * The story landing's words (board "Live demo home, features as rows",
 * owner 12 and 13 Dec 2026), drawn beside the live Home at `/dev/home-story`
 * until the owner swaps them. The example businesses are `story-world.ts`'s.
 *
 * Not live: before this page replaces Home, every claim here gets its row in
 * `docs/architecture/MARKETING_CLAIMS.md` (the feature rows, "Saroh's cut",
 * the reminder and Autopay lines). It carries no price and no plan limit of
 * Saroh's: the plan line is the catalogue's.
 */
export const homeStory = {
    follow: "Follow one customer",
    hero: {
        // Opens with the category, as the first screen must (search, seo-pages.test).
        eyebrow:
            "Small business software for gyms, salons, clinics and shops in India",
        before: "Run your ",
        after: " from one link.",
        lede: "Your own website takes the bookings, fees and orders. Customers pay into your own account, and you get one list of who paid and who is due.",
        legend: "Show the demo for",
        customer: "Customer",
        you: "You",
        paidInto: "Paid into {biz}'s own account",
        billIn: "Bill {bill} in your email",
        morning: "Good morning",
        needs: "3 things need you today",
        play: "Play the demo",
        pause: "Pause the demo",
        step: "Step",
        of: "of",
    },
    ba: {
        today: "Today",
        withSaroh: "With Saroh",
        legend: "Show the morning",
        showing: "Showing: {label}",
        phone: "Your phone, 9:40 am",
        calm: "Nothing waiting on a reply",
        list: "Saroh, 9:40 am",
        todayNote: "And {tool}, which only you can read.",
        withNote:
            "The same morning, on one list that anyone on your team can read.",
    },
    story: {
        title: "Follow one customer, from your bio link to their second visit.",
        lead: "Watch {cust} go through {biz}. You don't lift a finger until they walk in.",
        label: "The story, step by step",
        chapters: [
            {
                title: "Found.",
                text: "{first} taps the link in your Instagram bio, or finds you on Google. Your own website opens, with every price on it.",
                caption:
                    "The website is {biz}'s, in their own colours. Saroh stays in the background.",
            },
            {
                title: "Picked.",
                text: "They choose what they want and when, on their phone. Nobody has to call you or wait for a reply.",
                caption:
                    'No call, no "are you free?", no waiting for you to reply.',
            },
            {
                title: "Paid.",
                text: "They pay by UPI or card. The money goes straight to your own Razorpay or Cashfree account.",
                caption:
                    "Razorpay or Cashfree charges its own fee, as it does anywhere. Saroh never holds the money.",
            },
            {
                title: "Billed.",
                text: "A GST bill is made and emailed to them the moment they pay.",
                caption:
                    "Made and emailed the moment they pay. Nothing to write by hand at night.",
            },
            {
                title: "Back again.",
                text: "Every visit and payment sits on their customer page. You can see who comes back, and who has gone quiet.",
                caption: "Every visit and payment, on one page per customer.",
            },
        ],
        received: "Payment received",
        paid: "{cust} paid",
        into: "Into {biz}'s own Razorpay account",
        cut: "Saroh's cut",
        nothing: "₹0",
        invoice: "Tax invoice",
        emailed: "Emailed",
        from: "From",
        to: "To",
        date: "Date",
        total: "Total, GST included",
        customerOf: "Customer of {biz}",
    },
    money: {
        title: "Your customers pay you. Not us.",
        lead: "You connect your own Razorpay or Cashfree account. Every rupee goes there directly. Saroh is the website and the list, never the bank.",
        pays: "{cust} pays",
        account: "{biz}'s own account",
        cut: "Saroh's cut",
        nothing: "₹0",
    },
    features: {
        title: "Everything you can do on Saroh.",
        lead: "One account for your website, bookings, payments and bills. Free covers the basics. Paid plans raise the limits and add your own domain and a team.",
        leadAskAi:
            "One account for your website, bookings, payments and bills. Free covers the basics. Paid plans raise the limits and add your own domain, a team and Ask AI.",
        pictures: {
            taken: "Taken times disappear for everyone else.",
            today: "Into your own account, today",
            email: "Email, sent on its own",
            emailAt: "9:00",
            code: "Code",
            off: "10% off",
            team: "Your team",
            askAi: "Ask AI",
            stock: "Stock",
        },
        groups: [
            {
                title: "Get found",
                line: "Your own website, ready to share",
                items: [
                    {
                        name: "Your own website",
                        line: "Every service, plan and product with its price, on yourname.saroh.app. Your own domain on paid plans.",
                    },
                    {
                        name: "Your colours and words",
                        line: "Pick a template, then change the colours, photos and text yourself.",
                    },
                    {
                        name: "Reviews on your site",
                        line: "Customers leave reviews, and they show on your pages.",
                    },
                    {
                        name: "Blog posts",
                        line: "Post news, offers and timings so people find you on search.",
                    },
                ],
            },
            {
                title: "Get booked",
                line: "Bookings without the calls",
                items: [
                    {
                        name: "Bookings and appointments",
                        line: "Customers pick a free time on your site. Taken times disappear for everyone else.",
                    },
                    {
                        name: "Classes with places",
                        line: "Set how many places a class has. When it fills up, it says full.",
                    },
                    {
                        name: "Staff and their hours",
                        line: "Each person on your team has their own times to book.",
                    },
                    {
                        name: "Several locations",
                        line: "Run more than one branch from one account.",
                    },
                ],
            },
            {
                title: "Get paid",
                line: "Money straight to your account",
                items: [
                    {
                        name: "Payments into your own account",
                        line: "In India through your own Razorpay or Cashfree, outside India through your own Stripe. Saroh takes no cut.",
                    },
                    {
                        name: "Memberships that renew",
                        line: "Monthly plans renew on their own by UPI Autopay or card.",
                    },
                    {
                        name: "Cash on delivery and at the counter",
                        line: "Take cash when you want, and mark it paid on the same list.",
                    },
                    {
                        name: "GST bills",
                        line: "Made with every payment. Connect your email and each one is sent by itself.",
                    },
                ],
            },
            {
                title: "Keep them coming back",
                line: "Regulars, not one-time visits",
                items: [
                    {
                        name: "Customer accounts",
                        line: "Customers sign in with an email code to see their bookings, orders and plans.",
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
                        line: "Make a code for a festival offer or a friend of a regular.",
                    },
                ],
            },
            {
                title: "Run it day to day",
                line: "One list, one team",
                items: [
                    {
                        name: "One list of who paid",
                        line: "Paid, due and late, for every customer, in one place.",
                    },
                    {
                        name: "A page per customer",
                        line: "Every visit, payment and bill for one person.",
                    },
                    {
                        name: "Team roles",
                        line: "Staff see what they need, and nothing they shouldn't.",
                    },
                    {
                        name: "Ask AI, on paid plans",
                        claim: "ask-ai-plans" as const,
                        line: 'Ask about your business in plain words, like "Who hasn\'t paid this month?"',
                    },
                ],
            },
        ],
    },
    claim: {
        title: "Your link is one name away.",
        lead: "Type your business name. This is the link you would put in your Instagram bio tonight.",
        label: "Your business name",
        placeholder: "Fit Zone Gym",
        fallback: "yourname",
        shown: "Your business name",
        line: "Book, join or order here. Pay online or at the counter.",
        note: "A sample. You pick the template, colours and words.",
    },
    honest: {
        title: "Saroh is new. Try it yourself.",
        line: "We have no customer stories to show yet, so we won't make any up. The businesses on this page are examples.",
    },
} as const;

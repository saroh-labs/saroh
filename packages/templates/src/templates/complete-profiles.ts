import type { InstantiatedTemplate } from "../instantiate";
import type { TemplateContext, TemplateProfile } from "../manifest";
import { templateProfileFor } from "../suggest";

/**
 * The Complete template's six business profiles (layout library plan U10,
 * KTD-7): one structure, dressed six ways. A profile is a manifest-level
 * preset, never a template of its own: it names one of `complete@1`'s
 * colourways (its colours, fonts and type), its look (`TEMPLATE_LOOKS`
 * under `complete:<id>`), the trades it is closest for, what its sample
 * business has switched on, its photo briefs and its sample words.
 *
 * Where each goes:
 *
 * - **A new site** gets the profile for its business's own trade
 *   ({@link completeProfileFor}; Florist when none is close): its
 *   colourway, its look and its photo briefs. Never its sample words
 *   (KTD-6): every text block keeps the placeholders the pre-publish
 *   check names (`gallery-samples.test.ts`).
 * - **A preview** (the business switcher, U11) draws any profile: its
 *   colourway, look and modules, and its sample words laid over the
 *   placeholders ({@link withCompleteProfileSample}).
 *
 * The samples are invented businesses, with no plan limits and no real
 * people; their prices are invented too, in rupees, for a preview's shop,
 * plans and packs only. No photographs: the repo is public, so a preview
 * shows each slot's brief until the owner supplies licensed pictures.
 */

export const COMPLETE_PROFILE_IDS = [
    "florist",
    "cafe",
    "pottery",
    "yoga",
    "salon",
    "clinic",
] as const;
export type CompleteProfileId = (typeof COMPLETE_PROFILE_IDS)[number];

/** What each photograph slot should show, for one kind of business. */
export interface CompleteBriefs {
    hero: string;
    story: string;
    people: string;
    gallery: string;
    projects: string;
}

/** The sample business's words, for a preview only (KTD-6). */
export interface CompleteSample {
    name: string;
    host: string;
    tagline: string;
    footer: string;
    story: readonly string[];
    band: readonly { value: string; title: string }[];
    quotes: readonly { quote: string; name: string; role: string }[];
    people: readonly { name: string; role: string; bio: string }[];
    projects: readonly {
        title: string;
        summary: string;
        client: string;
        size: string;
    }[];
    faq: readonly { question: string; answer: string }[];
    /** What its bound blocks draw in a preview (render fixtures). */
    bound: CompleteBound;
}

/**
 * The sample business's own data for the blocks that read a business
 * (services, products, classes, plans, packs, posts, its place), drawn by
 * a preview only (`@saroh/site-blocks/showcase`), never written to a site.
 * Prices in rupees; a list a profile's modules leave off is empty.
 */
export interface CompleteBound {
    address: string;
    services: readonly {
        name: string;
        description: string;
        minutes: number;
        rupees: number;
    }[];
    products: readonly {
        name: string;
        blurb: string;
        brief: string;
        rupees: number;
    }[];
    /** A week of classes, each by one of `people`. */
    classes: readonly { name: string; teacher: string; minutes: number }[];
    plans: readonly { name: string; description: string; rupees: number }[];
    packs: readonly {
        name: string;
        description: string;
        credits: number;
        days: number;
        rupees: number;
        kind: "CLASSES" | "ONE_TO_ONE";
    }[];
    posts: readonly { title: string; excerpt: string }[];
}

export interface CompleteProfile extends TemplateProfile {
    id: CompleteProfileId;
    briefs: CompleteBriefs;
    sample: CompleteSample;
}

const APPOINTMENTS = "APPOINTMENTS";
const COMMERCE = "COMMERCE";
const PAYMENTS = "PAYMENTS";
const CLASS_PACKS = "CLASS_PACKS";

/** The six, the default (Florist) first. */
export const COMPLETE_PROFILES: readonly CompleteProfile[] = [
    {
        id: "florist",
        name: "Florist and workshops",
        styleId: "florist",
        kinds: ["shop"],
        preview: {
            modules: [COMMERCE, APPOINTMENTS, PAYMENTS],
            sells: true,
            hasClasses: true,
        },
        briefs: {
            hero: "An armful of the week's flowers on the shop counter, in daylight",
            story: "The owner trimming stems at the workbench, hands and flowers in focus",
            people: "Each florist at the bench, mid-arrangement, looking at the work",
            gallery:
                "Bouquets and arrangements from this season, one per picture",
            projects:
                "A finished wedding or event setting, the whole room or table",
        },
        sample: {
            name: "Marigold Lane Flowers",
            host: "marigoldlane.saroh.app",
            bound: {
                address: "Marigold Lane, Indiranagar\nBengaluru 560038",
                services: [
                    {
                        name: "Saturday workshop",
                        description:
                            "Two hours, all flowers and tools included.",
                        minutes: 120,
                        rupees: 2800,
                    },
                    {
                        name: "Wedding consultation",
                        description:
                            "A first talk about the day, the colours and the rooms.",
                        minutes: 45,
                        rupees: 1500,
                    },
                ],
                products: [
                    {
                        name: "Market bouquet",
                        blurb: "The week's flowers, wrapped in paper.",
                        brief: "A loose bouquet of the week's flowers in brown paper",
                        rupees: 1200,
                    },
                    {
                        name: "Bud vase trio",
                        blurb: "Three single stems in recycled glass.",
                        brief: "Three small glass vases, one stem in each",
                        rupees: 950,
                    },
                    {
                        name: "Table flowers",
                        blurb: "A low arrangement for a dinner table.",
                        brief: "A low arrangement on a laid table, from above",
                        rupees: 1800,
                    },
                    {
                        name: "Dried flower wreath",
                        blurb: "Grasses and strawflowers. Keeps for months.",
                        brief: "A dried wreath hung on a plain door",
                        rupees: 2200,
                    },
                ],
                classes: [
                    {
                        name: "Beginners' bouquet",
                        teacher: "Tara V.",
                        minutes: 120,
                    },
                    {
                        name: "Table centrepiece",
                        teacher: "Leela N.",
                        minutes: 120,
                    },
                ],
                plans: [
                    {
                        name: "Flowers every week",
                        description: "A fresh bouquet every Friday, delivered.",
                        rupees: 4200,
                    },
                    {
                        name: "Flowers every fortnight",
                        description:
                            "A bouquet on alternate Fridays, delivered.",
                        rupees: 2400,
                    },
                ],
                packs: [],
                posts: [
                    {
                        title: "What is at the market this month",
                        excerpt:
                            "Ranunculus, the last of the dahlias and a lot of eucalyptus. Here is what we are buying and why.",
                    },
                    {
                        title: "Making a bouquet last two weeks",
                        excerpt:
                            "Cut the stems, change the water, keep it out of the sun. The rest is choosing well.",
                    },
                    {
                        title: "Planning wedding flowers",
                        excerpt:
                            "Start with the rooms, not the flowers. A short guide to the first conversation.",
                    },
                ],
            },
            tagline:
                "Seasonal bouquets, weekend workshops and flowers for weddings.",
            footer: "Marigold Lane, Indiranagar · Closed on Mondays",
            story: [
                "Marigold Lane started as a stall outside the station and moved into the shop on the corner six years later.",
                "Everything is bought at the morning market and arranged the same day.",
            ],
            band: [
                { value: "Same day", title: "Order by noon for the evening" },
                { value: "Seasonal", title: "Flowers from the morning market" },
                { value: "Workshops", title: "Saturdays, small groups" },
            ],
            quotes: [
                {
                    quote: "The bouquet for my mother's birthday lasted two weeks, and she still talks about the colours.",
                    name: "Ananya R.",
                    role: "Bouquet subscriber",
                },
                {
                    quote: "The Saturday workshop was calm and practical. I left with an arrangement I was proud of.",
                    name: "Kabir M.",
                    role: "Workshop",
                },
            ],
            people: [
                {
                    name: "Leela N.",
                    role: "Owner and florist",
                    bio: "Started the stall and still buys every stem herself.",
                },
                {
                    name: "Farhan Q.",
                    role: "Weddings",
                    bio: "Plans the large settings, from the first visit to the last vase.",
                },
                {
                    name: "Tara V.",
                    role: "Workshops",
                    bio: "Runs the Saturday classes for beginners.",
                },
            ],
            projects: [
                {
                    title: "A garden wedding in white and green",
                    summary:
                        "Arches, aisle flowers and forty table settings, set up the morning of the day.",
                    client: "A wedding in the hills",
                    size: "40 tables",
                },
                {
                    title: "Flowers for a hotel lobby",
                    summary: "One large arrangement, changed every week.",
                    client: "A city hotel",
                    size: "Every week",
                },
            ],
            faq: [
                {
                    question: "Do you deliver?",
                    answer: "Across the city, the same day for orders placed by noon.",
                },
                {
                    question: "Can I choose the flowers?",
                    answer: "Tell us the colours and the mood; we pick what is best that morning.",
                },
                {
                    question: "How do workshops work?",
                    answer: "Two hours on a Saturday, all flowers and tools included. Book a place online.",
                },
            ],
        },
    },
    {
        id: "cafe",
        name: "Café and roastery",
        styleId: "cafe",
        kinds: ["food"],
        preview: {
            modules: [COMMERCE, APPOINTMENTS, PAYMENTS],
            sells: true,
            hasClasses: true,
        },
        briefs: {
            hero: "The counter at opening time, cups lined up and the roaster behind",
            story: "Beans turning in the roaster, the roaster watching the colour",
            people: "Each person behind the counter, pouring or weighing",
            gallery: "Bags of this month's beans, the room, a cup being poured",
            projects: "The coffee cart set up at an event, with guests",
        },
        sample: {
            name: "Copperpot Roasters",
            host: "copperpot.saroh.app",
            bound: {
                address: "Church Street\nBengaluru 560001",
                services: [
                    {
                        name: "Cupping session",
                        description: "Taste this week's roasts side by side.",
                        minutes: 60,
                        rupees: 600,
                    },
                    {
                        name: "Home brewing class",
                        description:
                            "Pour-over and French press, with your own grinder if you have one.",
                        minutes: 90,
                        rupees: 1500,
                    },
                ],
                products: [
                    {
                        name: "House blend, 250 g",
                        blurb: "Chocolate and a little citrus. Good with milk.",
                        brief: "A kraft bag of coffee beans, a scoop of beans beside it",
                        rupees: 650,
                    },
                    {
                        name: "Single estate, 250 g",
                        blurb: "This month's lot from the Baba Budan hills.",
                        brief: "Light-roast beans spilling from an open bag",
                        rupees: 850,
                    },
                    {
                        name: "Cold brew bottle",
                        blurb: "Steeped overnight. Keeps a week in the fridge.",
                        brief: "A glass bottle of cold brew, beaded with water",
                        rupees: 220,
                    },
                    {
                        name: "Pour-over kit",
                        blurb: "A dripper, filters and a bag of the house blend.",
                        brief: "A ceramic dripper on a glass jug, filters beside it",
                        rupees: 2400,
                    },
                ],
                classes: [
                    { name: "Cupping", teacher: "Nisha K.", minutes: 60 },
                    { name: "Brewing basics", teacher: "Dev A.", minutes: 90 },
                ],
                plans: [
                    {
                        name: "A bag a month",
                        description:
                            "250 g of the month's roast, sent the week it is roasted.",
                        rupees: 700,
                    },
                    {
                        name: "Two bags a month",
                        description:
                            "Two roasts each month, whole bean or ground.",
                        rupees: 1300,
                    },
                ],
                packs: [],
                posts: [
                    {
                        title: "Why we roast on Tuesdays",
                        excerpt:
                            "One day a week keeps every bag fresh and the roaster rested. Here is how the week runs.",
                    },
                    {
                        title: "Grinding for your brewer",
                        excerpt:
                            "Fine for espresso, coarse for a press, and what to do when it tastes bitter.",
                    },
                    {
                        title: "This month's single estate",
                        excerpt:
                            "A washed lot with a lot of fruit. Notes from the cupping table.",
                    },
                ],
            },
            tagline:
                "Small-batch coffee, roasted on Tuesdays and served all week.",
            footer: "Church Street · Open every day from eight",
            story: [
                "Copperpot roasts in small batches at the back of the café, a few kilos at a time.",
                "The beans on the shelf were roasted this week, and the cupping table is open on Saturdays.",
            ],
            band: [
                { value: "Tuesdays", title: "Roast day, every week" },
                { value: "Whole bean", title: "Or ground for your brewer" },
                { value: "Cupping", title: "Saturday mornings" },
            ],
            quotes: [
                {
                    quote: "The monthly bag arrives the week it is roasted. Mornings are better for it.",
                    name: "Rohan P.",
                    role: "Subscriber",
                },
                {
                    quote: "The cupping session taught me more about coffee than years of drinking it.",
                    name: "Ishita B.",
                    role: "Cupping session",
                },
            ],
            people: [
                {
                    name: "Dev A.",
                    role: "Roaster",
                    bio: "Chooses the beans and runs the Tuesday roast.",
                },
                {
                    name: "Nisha K.",
                    role: "Head barista",
                    bio: "Trains the team and leads the cupping table.",
                },
                {
                    name: "Arun S.",
                    role: "Café",
                    bio: "Opens up most mornings.",
                },
            ],
            projects: [
                {
                    title: "Coffee for a two-day conference",
                    summary:
                        "A cart, two baristas and a menu made for the event.",
                    client: "A design conference",
                    size: "Two days",
                },
                {
                    title: "House blend for a bakery",
                    summary: "A blend roasted to go with their morning bread.",
                    client: "A neighbourhood bakery",
                    size: "Every fortnight",
                },
            ],
            faq: [
                {
                    question: "Can you grind the beans for me?",
                    answer: "Yes, for any brewer. Say which one when you order.",
                },
                {
                    question: "How fresh is the coffee?",
                    answer: "Roasted on Tuesday, sent out from Wednesday.",
                },
                {
                    question: "Can I pause my subscription?",
                    answer: "Any month, from your account.",
                },
            ],
        },
    },
    {
        id: "pottery",
        name: "Pottery studio",
        styleId: "pottery",
        kinds: ["creator"],
        preview: {
            modules: [COMMERCE, APPOINTMENTS, PAYMENTS, CLASS_PACKS],
            sells: true,
            hasClasses: true,
        },
        briefs: {
            hero: "A shelf of finished pieces in the studio's window light",
            story: "Hands at the wheel, clay mid-throw",
            people: "Each potter at work, at the wheel or the glaze table",
            gallery: "Finished pieces, one per picture, on a plain ground",
            projects: "A commissioned set in use, on the client's table",
        },
        sample: {
            name: "Kiln Street Pottery",
            host: "kilnstreet.saroh.app",
            bound: {
                address: "Kiln Street, Auroville\nTamil Nadu 605101",
                services: [
                    {
                        name: "Wheel class",
                        description:
                            "Two hours at the wheel, clay and firing included.",
                        minutes: 120,
                        rupees: 1800,
                    },
                    {
                        name: "Taster session",
                        description:
                            "Ninety minutes to try the wheel before a course.",
                        minutes: 90,
                        rupees: 1200,
                    },
                ],
                products: [
                    {
                        name: "Everyday bowl",
                        blurb: "Stoneware, 15 cm. Oven and dishwasher safe.",
                        brief: "A stoneware bowl from above, glaze pooling inside",
                        rupees: 900,
                    },
                    {
                        name: "Ash-glaze mug",
                        blurb: "Stoneware, 300 ml.",
                        brief: "A mug side on, handle in profile, speckled glaze",
                        rupees: 750,
                    },
                    {
                        name: "Serving platter",
                        blurb: "Stoneware, 32 cm, with a wide rim.",
                        brief: "A wide platter on a linen cloth, side light",
                        rupees: 2600,
                    },
                    {
                        name: "Small bud vase",
                        blurb: "Porcelain, 12 cm tall.",
                        brief: "A small white vase with one stem, plain wall",
                        rupees: 650,
                    },
                ],
                classes: [
                    { name: "Wheel class", teacher: "Kavya D.", minutes: 120 },
                    { name: "Hand-building", teacher: "Ritu L.", minutes: 90 },
                ],
                plans: [
                    {
                        name: "Studio membership",
                        description:
                            "Open studio hours, a shelf and firing for your own work.",
                        rupees: 3500,
                    },
                ],
                packs: [
                    {
                        name: "Four wheel classes",
                        description:
                            "Any four wheel classes, within two months.",
                        credits: 4,
                        days: 60,
                        rupees: 6400,
                        kind: "CLASSES",
                    },
                ],
                posts: [
                    {
                        title: "How a glaze is tested",
                        excerpt:
                            "Every new glaze goes on twenty test tiles before it goes on a pot.",
                    },
                    {
                        title: "Your first month at the wheel",
                        excerpt:
                            "Centring, opening, pulling the walls. What to expect from each class.",
                    },
                    {
                        title: "Making a dinner set for twelve",
                        excerpt:
                            "Two months, forty-eight pieces and one glaze. Notes from a commission.",
                    },
                ],
            },
            tagline: "Handmade tableware, wheel classes and commissions.",
            footer: "Kiln Street, Auroville · Studio open Thursday to Sunday",
            story: [
                "Kiln Street began with one wheel in a garage and a kiln shared with a neighbour.",
                "Every piece in the shop is thrown, glazed and fired in the studio.",
            ],
            band: [
                { value: "Handmade", title: "Thrown and glazed here" },
                { value: "Six students", title: "In every wheel class" },
                { value: "Commissions", title: "Sets made to order" },
            ],
            quotes: [
                {
                    quote: "Four weeks of classes and I made a set of bowls we use every day.",
                    name: "Meera J.",
                    role: "Wheel class",
                },
                {
                    quote: "The dinner set we commissioned is the thing guests ask about first.",
                    name: "Sanjay T.",
                    role: "Commission",
                },
            ],
            people: [
                {
                    name: "Kavya D.",
                    role: "Potter and teacher",
                    bio: "Throws most of the tableware and teaches the evening class.",
                },
                {
                    name: "Imran H.",
                    role: "Glazes and firing",
                    bio: "Mixes every glaze and runs the kiln.",
                },
                {
                    name: "Ritu L.",
                    role: "Studio membership",
                    bio: "Looks after members and open studio hours.",
                },
            ],
            projects: [
                {
                    title: "A dinner set for twelve",
                    summary:
                        "Plates, bowls and cups in one glaze, made over two months.",
                    client: "A family home",
                    size: "48 pieces",
                },
                {
                    title: "Cups for a café",
                    summary: "A stackable cup made for a busy counter.",
                    client: "A neighbourhood café",
                    size: "120 cups",
                },
            ],
            faq: [
                {
                    question: "Do I need any experience?",
                    answer: "None. The first class starts with centring the clay.",
                },
                {
                    question: "When can I take my pieces home?",
                    answer: "About three weeks later, once they are glazed and fired.",
                },
                {
                    question: "Do you take commissions?",
                    answer: "Yes. Send a message with what you have in mind.",
                },
            ],
        },
    },
    {
        id: "yoga",
        name: "Yoga studio",
        styleId: "yoga",
        kinds: ["gym"],
        preview: {
            modules: [APPOINTMENTS, CLASS_PACKS, PAYMENTS, COMMERCE],
            sells: true,
            hasClasses: true,
        },
        briefs: {
            hero: "The practice room in morning light, mats laid out",
            story: "A teacher adjusting a student's pose, side on",
            people: "Each teacher in the room, mid-class, not posed",
            gallery: "The room, the props and a class in progress",
            projects: "A retreat or workshop group, outdoors",
        },
        sample: {
            name: "Stillwater Yoga",
            host: "stillwater.saroh.app",
            bound: {
                address: "80 Feet Road, Koramangala\nBengaluru 560034",
                services: [
                    {
                        name: "Hatha",
                        description:
                            "Slow, held poses. Good for a first class.",
                        minutes: 60,
                        rupees: 600,
                    },
                    {
                        name: "Vinyasa flow",
                        description:
                            "Poses linked by breath, at a steady pace.",
                        minutes: 60,
                        rupees: 650,
                    },
                ],
                products: [
                    {
                        name: "Cork block",
                        blurb: "Firm, light and easy to grip.",
                        brief: "A cork yoga block on a wooden floor",
                        rupees: 800,
                    },
                    {
                        name: "Cotton mat bag",
                        blurb: "Fits any mat, with a pocket for keys.",
                        brief: "A rolled mat in a cotton bag, hung on a hook",
                        rupees: 1100,
                    },
                    {
                        name: "Studio mat",
                        blurb: "The mat we use in class, 5 mm.",
                        brief: "A mat unrolled in morning light, nobody on it",
                        rupees: 2400,
                    },
                ],
                classes: [
                    { name: "Hatha", teacher: "Aditi R.", minutes: 60 },
                    { name: "Vinyasa flow", teacher: "Joel F.", minutes: 60 },
                    { name: "Restorative", teacher: "Sunita G.", minutes: 75 },
                ],
                plans: [
                    {
                        name: "Unlimited month",
                        description:
                            "Every class, every week. Pause it when you travel.",
                        rupees: 4200,
                    },
                ],
                packs: [
                    {
                        name: "Ten classes",
                        description: "Any ten classes, within three months.",
                        credits: 10,
                        days: 90,
                        rupees: 5000,
                        kind: "CLASSES",
                    },
                ],
                posts: [
                    {
                        title: "What to expect in your first class",
                        excerpt:
                            "Come ten minutes early, tell the teacher it is your first, and take it slowly.",
                    },
                    {
                        title: "Why our classes stay small",
                        excerpt:
                            "Twelve mats means every teacher sees every student. Here is why we keep it there.",
                    },
                    {
                        title: "Breathing before sleep",
                        excerpt:
                            "A five-minute practice for the end of the day, from the Friday class.",
                    },
                ],
            },
            tagline: "Small classes, every level, six days a week.",
            footer: "Koramangala, above the bookshop · Closed Sundays",
            story: [
                "Stillwater keeps its classes small so every teacher knows every student by name.",
                "Mats and props are provided; bring water and come ten minutes early.",
            ],
            band: [
                { value: "Six days", title: "Classes every week" },
                { value: "Twelve mats", title: "In every class" },
                { value: "All levels", title: "First class welcome" },
            ],
            quotes: [
                {
                    quote: "My back stopped hurting in the first month. The teachers notice everything.",
                    name: "Priya S.",
                    role: "Morning class",
                },
                {
                    quote: "Friendly, unhurried and never crowded.",
                    name: "Vikram N.",
                    role: "Member",
                },
            ],
            people: [
                {
                    name: "Aditi R.",
                    role: "Hatha and alignment",
                    bio: "Teaches the morning classes.",
                },
                {
                    name: "Joel F.",
                    role: "Vinyasa",
                    bio: "Leads the evening flow.",
                },
                {
                    name: "Sunita G.",
                    role: "Restorative",
                    bio: "Runs the slow Friday class.",
                },
            ],
            projects: [
                {
                    title: "A weekend retreat by the sea",
                    summary: "Two days of practice, walks and quiet meals.",
                    client: "Open to members",
                    size: "Twenty places",
                },
                {
                    title: "Desk yoga for an office",
                    summary: "Short sessions at lunchtime, once a week.",
                    client: "A design studio",
                    size: "Weekly",
                },
            ],
            faq: [
                {
                    question: "I have never done yoga. Which class?",
                    answer: "Any class marked All levels; tell the teacher it is your first.",
                },
                {
                    question: "Do I need my own mat?",
                    answer: "No, mats and props are provided.",
                },
                {
                    question: "Can I share a class pack?",
                    answer: "A pack is for one person; buy one each.",
                },
            ],
        },
    },
    {
        id: "salon",
        name: "Salon",
        styleId: "salon",
        kinds: ["salon"],
        preview: {
            modules: [APPOINTMENTS, CLASS_PACKS, COMMERCE],
            sells: true,
            hasClasses: false,
        },
        briefs: {
            hero: "A stylist finishing a cut, the client smiling in the mirror",
            story: "The salon floor between appointments, chairs and light",
            people: "Each stylist at their chair, working, not posed",
            gallery: "Finished looks, one client per picture, with consent",
            projects: "A bridal look on the day, hair and make-up",
        },
        sample: {
            name: "Indigo Hair Studio",
            host: "indigohair.saroh.app",
            bound: {
                address: "100 Feet Road, Indiranagar\nBengaluru 560038",
                services: [
                    {
                        name: "Cut and finish",
                        description: "Wash, cut and blow-dry.",
                        minutes: 60,
                        rupees: 1200,
                    },
                    {
                        name: "Colour",
                        description: "Roots or all over, after a patch test.",
                        minutes: 120,
                        rupees: 3500,
                    },
                ],
                products: [
                    {
                        name: "Repair shampoo",
                        blurb: "For coloured hair. 250 ml.",
                        brief: "A shampoo bottle on a marble shelf",
                        rupees: 950,
                    },
                    {
                        name: "Leave-in conditioner",
                        blurb: "A light spray for every day.",
                        brief: "A spray bottle beside a folded towel",
                        rupees: 850,
                    },
                    {
                        name: "Wide-tooth comb",
                        blurb: "Hand-cut, for wet hair.",
                        brief: "A wooden wide-tooth comb on a plain ground",
                        rupees: 350,
                    },
                ],
                classes: [],
                plans: [],
                packs: [
                    {
                        name: "Five blow-dries",
                        description:
                            "Five wash and blow-dry visits, within three months.",
                        credits: 5,
                        days: 90,
                        rupees: 3000,
                        kind: "ONE_TO_ONE",
                    },
                ],
                posts: [
                    {
                        title: "Looking after colour between visits",
                        excerpt:
                            "Cooler water, fewer washes and a shampoo made for it.",
                    },
                    {
                        title: "Planning bridal hair",
                        excerpt:
                            "When to book the trial, what to bring and how the morning runs.",
                    },
                    {
                        title: "Asking for the cut you want",
                        excerpt:
                            "Bring pictures, say what you do not want, and tell us how long you spend on it.",
                    },
                ],
            },
            tagline: "Cuts, colour and bridal hair, by appointment.",
            footer: "100 Feet Road · Open Tuesday to Sunday",
            story: [
                "Indigo is four chairs and a team that has worked together for years.",
                "Every appointment starts with a conversation about what you want.",
            ],
            band: [
                { value: "Four chairs", title: "Never rushed" },
                { value: "Online", title: "Book any time" },
                { value: "Bridal", title: "Trials and the day" },
            ],
            quotes: [
                {
                    quote: "The first stylist who listened to what I wanted. I have been back every six weeks.",
                    name: "Sara K.",
                    role: "Cut and colour",
                },
                {
                    quote: "My bridal hair stayed perfect from the ceremony to the last dance.",
                    name: "Nandini P.",
                    role: "Bridal",
                },
            ],
            people: [
                {
                    name: "Zoya M.",
                    role: "Colour",
                    bio: "Balayage and corrections.",
                },
                {
                    name: "Ravi C.",
                    role: "Cuts",
                    bio: "Short cuts and restyles.",
                },
                {
                    name: "Pooja I.",
                    role: "Bridal",
                    bio: "Trials, the day and the family.",
                },
            ],
            projects: [
                {
                    title: "A bridal party of six",
                    summary:
                        "Trials in the salon, then the morning at the venue.",
                    client: "A winter wedding",
                    size: "Six looks",
                },
                {
                    title: "Hair for a fashion shoot",
                    summary: "Three looks for a label's new collection.",
                    client: "A clothing label",
                    size: "One day",
                },
            ],
            faq: [
                {
                    question: "Do I need a patch test for colour?",
                    answer: "Yes, two days before your first colour appointment.",
                },
                {
                    question: "Can I move my appointment?",
                    answer: "Up to a day before, from your account.",
                },
                {
                    question: "Do you do bridal trials?",
                    answer: "Yes, book a trial a few weeks before the day.",
                },
            ],
        },
    },
    {
        id: "clinic",
        name: "Clinic",
        styleId: "clinic",
        kinds: ["clinic", "coach"],
        preview: {
            modules: [APPOINTMENTS],
            sells: false,
            hasClasses: false,
        },
        briefs: {
            hero: "The treatment room, clean and bright, ready for the next visit",
            story: "The reception and waiting area as a patient first sees it",
            people: "Each practitioner in the room, in their own words' setting",
            gallery: "The rooms and equipment, one per picture",
            projects: "A community session or talk, the room full",
        },
        sample: {
            name: "Riverside Physio",
            host: "riversidephysio.saroh.app",
            bound: {
                address: "Riverside Road, near the bus depot\nPune 411001",
                services: [
                    {
                        name: "First assessment",
                        description:
                            "An hour to find what is wrong and plan what to do.",
                        minutes: 60,
                        rupees: 1200,
                    },
                    {
                        name: "Follow-up session",
                        description: "Treatment and the next exercises.",
                        minutes: 45,
                        rupees: 900,
                    },
                ],
                products: [],
                classes: [],
                plans: [],
                packs: [],
                posts: [
                    {
                        title: "Knee pain when running",
                        excerpt:
                            "Most of it starts at the hip. Three checks you can do at home.",
                    },
                    {
                        title: "Sitting at a desk all day",
                        excerpt:
                            "Your chair matters less than how often you get up from it.",
                    },
                    {
                        title: "What happens at a first visit",
                        excerpt:
                            "An hour of questions, a few movements and a plan you can follow at home.",
                    },
                ],
            },
            tagline: "Physiotherapy for backs, knees and sports injuries.",
            footer: "Riverside Road, near the bus depot · Monday to Saturday",
            story: [
                "Riverside Physio treats one person at a time, with an hour for every first visit.",
                "Every plan comes with exercises you can do at home.",
            ],
            band: [
                { value: "One hour", title: "For every first visit" },
                { value: "Online", title: "Book a time that suits you" },
                { value: "At home", title: "Exercises to keep going" },
            ],
            quotes: [
                {
                    quote: "After three sessions I could run again, and I understood why my knee hurt.",
                    name: "Aman G.",
                    role: "Knee rehab",
                },
                {
                    quote: "Clear, patient and never in a hurry.",
                    name: "Lakshmi V.",
                    role: "Back pain",
                },
            ],
            people: [
                {
                    name: "Neha B.",
                    role: "Physiotherapist",
                    bio: "Sports injuries and running.",
                },
                {
                    name: "Karan D.",
                    role: "Physiotherapist",
                    bio: "Backs, necks and posture.",
                },
                {
                    name: "Asha F.",
                    role: "Front desk",
                    bio: "Bookings, reports and questions.",
                },
            ],
            projects: [
                {
                    title: "Injury checks for a running club",
                    summary: "A morning of screening before race season.",
                    client: "A city running club",
                    size: "Forty runners",
                },
                {
                    title: "Posture talks for an office",
                    summary: "Two short talks and a desk check for every team.",
                    client: "A software company",
                    size: "Two visits",
                },
            ],
            faq: [
                {
                    question: "Do I need a doctor's referral?",
                    answer: "No. Bring any reports or scans you have.",
                },
                {
                    question: "What should I wear?",
                    answer: "Loose clothes you can move in.",
                },
                {
                    question: "How many sessions will I need?",
                    answer: "We say after the first visit, once we know what is wrong.",
                },
            ],
        },
    },
];

/**
 * The profile a business is dressed in: the one for its trade, else the
 * default (Florist). The same rule a new site and the preview's starting
 * choice use.
 */
export function completeProfileFor(trade: unknown): CompleteProfile {
    return (
        templateProfileFor({ profiles: COMPLETE_PROFILES }, trade) ??
        COMPLETE_PROFILES[0]
    );
}

/** A profile by id, or undefined. */
export function completeProfile(id: string): CompleteProfile | undefined {
    return COMPLETE_PROFILES.find((p) => p.id === id);
}

/**
 * The business a profile's preview draws (U11): its sample name and line,
 * and what it has switched on. Bound blocks read the showcase's sample
 * data; this only decides which sections are laid down.
 */
export function completeProfileContext(
    profile: CompleteProfile,
): TemplateContext {
    return {
        organizationName: profile.sample.name,
        tagline: profile.sample.tagline,
        contactEmail: `${profile.sample.host.split(".")[0]}@example.com`,
        modules: ["WEBSITE", ...profile.preview.modules],
        sells: profile.preview.sells,
        hasClasses: profile.preview.hasClasses,
        serviceIds: profile.preview.modules.includes(APPOINTMENTS)
            ? ["sample-service-1", "sample-service-2"]
            : [],
        hasPlace: true,
        hasHours: true,
        trade: profile.kinds[0],
    };
}

/** Each sample piece laid over its block's placeholder, by block type. */
function sampleOver(
    type: string,
    content: Record<string, unknown>,
    sample: CompleteSample,
): Record<string, unknown> {
    switch (type) {
        case "richText": {
            const value =
                typeof content.value === "string" ? content.value : "";
            const heading = /^<h2>[\s\S]*?<\/h2>/.exec(value)?.[0] ?? "";
            const body = sample.story.map((p) => `<p>${p}</p>`).join("");
            return { ...content, value: heading + body };
        }
        case "features":
            return { ...content, items: sample.band.map((i) => ({ ...i })) };
        case "testimonials":
            return { ...content, items: sample.quotes.map((q) => ({ ...q })) };
        case "faq":
            return { ...content, items: sample.faq.map((q) => ({ ...q })) };
        case "person": {
            const [first, ...rest] = sample.people;
            const people = Array.isArray(content.people) ? content.people : [];
            return {
                ...content,
                ...first,
                people: rest.map((p, i) => ({
                    ...(people[i] as object | undefined),
                    ...p,
                })),
            };
        }
        case "projects": {
            const items = Array.isArray(content.items) ? content.items : [];
            return {
                ...content,
                items: sample.projects.map((p, i) => ({
                    ...(items[i] as object | undefined),
                    ...p,
                    caption: undefined,
                })),
            };
        }
        default:
            return content;
    }
}

/**
 * A preview's pages (U11): `complete@1` as `instantiateTemplate` made it
 * for {@link completeProfileContext}, with the profile's sample words laid
 * over every placeholder. Never on a new site (KTD-6). Pure: a new
 * structure, the given one untouched.
 */
export function withCompleteProfileSample(
    profile: CompleteProfile,
    built: InstantiatedTemplate,
): InstantiatedTemplate {
    return {
        pages: built.pages.map((page) => ({
            ...page,
            sections: page.sections.map((section) => ({
                ...section,
                content: sampleOver(
                    section.type,
                    { ...(section.content as Record<string, unknown>) },
                    profile.sample,
                ),
            })),
        })),
    };
}

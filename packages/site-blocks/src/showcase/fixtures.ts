import type { CompleteProfile, TemplateContext } from "@saroh/templates";
import {
    BAKERY_GALLERY_SAMPLE,
    BLOGS_GALLERY_SAMPLE,
    CERAMICS_GALLERY_SAMPLE,
    CLINIC_GALLERY_SAMPLE,
    DEVELOPER_GALLERY_SAMPLE,
    DIETICIAN_GALLERY_SAMPLE,
    GYM_GALLERY_SAMPLE,
    GYM_LOOK_GALLERY_SAMPLES,
    GYM_LOOK_PHOTOS,
    PRANA_GALLERY_SAMPLE,
    SALON_GALLERY_SAMPLE,
    STUDIO_GALLERY_SAMPLE,
} from "@saroh/templates";
import type { PublicBatch, PublicBatches } from "../batches/model";
import { SAMPLE_BATCHES, sampleBatch } from "../batches/sample";
import type { JournalPost } from "../blocks/journal";
import type { PublicToday, PublicTodayItem } from "../blocks/on-today";
import type { PublicPack } from "../blocks/packs";
import type { PublicPlan } from "../blocks/plans";
import type { PublicService } from "../blocks/services-list";
import { mediaBaseOf } from "../lib/image-sizes";
import type { OpeningHoursDay } from "../lib/opening-hours";
import type { PublicVisit } from "../lib/public-visit";
import type { PublicTimetable, TimetableSession } from "../lib/timetable-read";
import type { SampleMember } from "../live/sample-member";
import type { SiteContact } from "../site-footer-contact";

/**
 * The sample businesses the gallery's renders show (industry templates U14,
 * KTD-6): for each gallery template, the data its bound blocks would read
 * from a real business — breads, pieces, a week of classes, a consultation,
 * posts, hours — taken from the template's design
 * (`saroh-designs/templates/*`), and its footer's line. The design's words
 * for the owner placeholders the gallery fills in are the template's own
 * `*_GALLERY_SAMPLE`, laid over the sections by `@saroh/templates`
 * (`withGallerySample`, `gallery-patches.ts`), which the copy into a draft
 * shares (DEC-182).
 *
 * A PICTURE, NEVER A SITE. Two readers draw it: `/template-renders`
 * (`apps/saroh.app`), which a production deployment never serves
 * (`guard.ts`), and a look's Preview in the editor (DEC-182). Nothing here
 * is ever written to a merchant's site or draft: bound blocks stay bound
 * (KTD-4), so a site made from the template, or given its starter
 * content, reads its own business and shows none of this.
 *
 * Honest by construction: no stock photograph. Every image slot is drawn
 * as its brief — the words saying what the photograph should show — on a
 * tinted ground (`brief-image.ts`); no real phone number (a gym look's
 * sample carries the masked `SAMPLE_PHONE`, as its board draws one); and
 * an email only at `example.com`, named for the sample (`sampleEmail`).
 */

/** A product as the gallery shows it: its photograph is still a brief. */
export interface ProductFixture {
    slug: string;
    name: string;
    /** Rupees, as the catalogue sends them ("420.00"). */
    price: string;
    blurb: string | null;
    brief: string;
    soldOut?: boolean;
}

/** A post; its photograph, where the design has one, is a brief too. */
export type PostFixture = Omit<JournalPost, "image"> & { brief?: string };

export interface TemplateFixture {
    /** What the sample business's profile says, beyond its name. */
    context?: Omit<TemplateContext, "organizationName" | "modules">;
    services?: PublicService[];
    visit?: Omit<PublicVisit, "name" | "source" | "storeId" | "timezone">;
    timetable?: PublicTimetable;
    /** A Timetable's weekly batches (DEC-315). */
    batches?: PublicBatches;
    /** The hero's On today panel: today's free times, by who has them. */
    today?: PublicToday;
    /** A Booking block's open times (UTC ISO), in place of its read. */
    slots?: { startAt: string; endAt: string }[];
    posts?: PostFixture[];
    plans?: PublicPlan[];
    /** A Plans section's rows of what each plan includes, by plan id. */
    planIncludes?: { label: string; cells: { id: string }[] }[];
    packs?: PublicPack[];
    products?: ProductFixture[];
    /**
     * The sample's contact details, for the header's menu, the footer and
     * the sections that offer a call or a message (the gym looks' boards
     * draw them). Never a real number: the masked placeholder.
     */
    contact?: SiteContact;
    /**
     * The sample member a signed-in render is drawn for (`?signed=1`):
     * what their membership pays for, and their standing in the batches.
     */
    member?: SampleMember;
    /** The moment this sample is drawn at; absent, {@link FIXTURE_NOW}. */
    now?: string;
    /** The footer's line, in place of the template's line for the owner. */
    footer?: string;
}

/** India, as the designs are. */
export const FIXTURE_TIME_ZONE = "Asia/Kolkata";

/**
 * The day every render is drawn on: a Tuesday, the first day every sample
 * business is open (the bakery, the studio and the salon shut on Mondays).
 */
export const FIXTURE_DAY = "2026-10-13";

/**
 * The moment every render is drawn at (`SiteFixtures.now`): 10:30 in India
 * on {@link FIXTURE_DAY}, inside every sample business's opening hours. So
 * "Open now" and "Open today" agree, and a capture taken at night reads the
 * same as one taken in the morning. Live sites read the clock.
 */
export const FIXTURE_NOW = `${FIXTURE_DAY}T05:00:00.000Z`;

type Day = OpeningHoursDay["day"];

/** A week of hours from "07:00–15:00"-style rows; days not named are closed. */
function week(open: Partial<Record<Day, [string, string]>>): OpeningHoursDay[] {
    const days: Day[] = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
    return days.map((day) => {
        const hours = open[day];
        return hours
            ? { day, open: hours[0], close: hours[1], closed: false }
            : { day, open: "00:00", close: "00:00", closed: true };
    });
}

/** A post's date at 08:00 in India, fixed so every capture is the same. */
const on = (date: string) => `${date}T02:30:00.000Z`;

// ---------------------------------------------------------------------------
// Bakery — "Rye & Co." (Bakery.dc.html)
// ---------------------------------------------------------------------------

const bakery: TemplateFixture = {
    context: {
        tagline:
            "A small bakery on Hill Road. We mill our own wheat, ferment overnight, and bake what we can sell in a day.",
    },
    products: [
        {
            slug: "country-sourdough",
            name: "Country sourdough",
            price: "420.00",
            blurb: "Twenty-four hour ferment, stone-milled wheat, baked dark.",
            brief: "A whole dark-crusted loaf on brown paper, scored top, side light",
        },
        {
            slug: "seeded-rye",
            name: "Seeded rye",
            price: "390.00",
            blurb: "Sunflower, linseed and a little molasses. Keeps four days.",
            brief: "A dense rye loaf sliced open, seeds visible in the crumb",
        },
        {
            slug: "olive-loaf",
            name: "Olive loaf",
            price: "460.00",
            blurb: "Kalamata and a lot of it. Good with nothing on it.",
            brief: "Torn olive loaf on a wooden board, purple flecks showing",
        },
        {
            slug: "milk-bread",
            name: "Milk bread",
            price: "260.00",
            blurb: "Soft, faintly sweet, gone by nine most days.",
            brief: "A pale pull-apart milk loaf in a tin, steam just visible",
            soldOut: true,
        },
        {
            slug: "cardamom-bun",
            name: "Cardamom bun",
            price: "150.00",
            blurb: "Laminated, twisted, sticky at the edges.",
            brief: "Three cardamom buns on a tray, sugar catching the light",
        },
    ],
    visit: {
        address: "14 Hill Road\nBandra West\nMumbai 400050",
        phone: null,
        hours: week({
            TUE: ["07:00", "15:00"],
            WED: ["07:00", "15:00"],
            THU: ["07:00", "15:00"],
            FRI: ["07:00", "15:00"],
            SAT: ["07:00", "16:00"],
            SUN: ["08:00", "13:00"],
        }),
    },
    posts: [
        {
            title: "Why we bake fewer loaves on Mondays",
            slug: "fewer-loaves-on-mondays",
            excerpt:
                "We used to bake seven days and throw away Tuesday's bread. Closing one day made everything else better, including the bread.",
            publishedAt: on("2026-04-02"),
        },
        {
            title: "Inside the rye starter",
            slug: "inside-the-rye-starter",
            excerpt:
                "It is eleven years old, it lives in a clip-top jar, and it has been to Pune twice. What it actually needs is less than you would think.",
            publishedAt: on("2026-03-18"),
        },
        {
            title: "Notes from this year's wheat",
            slug: "this-years-wheat",
            excerpt:
                "The Khapli we buy came in wetter this season, which changes the hydration and the schedule. Here is what we adjusted.",
            publishedAt: on("2026-02-26"),
        },
    ],
    footer: BAKERY_GALLERY_SAMPLE.footer,
};

// ---------------------------------------------------------------------------
// Ceramics, the gallery's "Store" — "Kiln" (Ceramics.spec.md)
// ---------------------------------------------------------------------------

const ceramics: TemplateFixture = {
    products: [
        {
            slug: "celadon-dinner-plate",
            name: "Celadon dinner plate",
            price: "2400.00",
            blurb: "Stoneware, 26cm · Reduction fired",
            brief: "One plate lit from the side so the glaze pooling at the rim reads",
        },
        {
            slug: "ash-glazed-mug",
            name: "Ash-glazed mug",
            price: "950.00",
            blurb: "Stoneware, 300ml",
            brief: "Mug from above, handle in profile",
        },
        {
            slug: "serving-bowl",
            name: "Serving bowl",
            price: "3800.00",
            blurb: "Stoneware, 32cm",
            brief: "Shallow bowl straight down, glaze pooling",
            soldOut: true,
        },
        {
            slug: "tumbler-set",
            name: "Tumbler, set of four",
            price: "2900.00",
            blurb: "Stoneware, 220ml each",
            brief: "Four tumblers, uneven heights, one tipped",
        },
        {
            slug: "matte-white-vase",
            name: "Vase, matte white",
            price: "4200.00",
            blurb: "Porcelain, 24cm tall",
            brief: "Tall vase, plain wall, long shadow",
        },
    ],
    footer: CERAMICS_GALLERY_SAMPLE.footer,
};

// ---------------------------------------------------------------------------
// Gym — "Iron & Oak" (Gym.dc.html)
// ---------------------------------------------------------------------------

/**
 * The seven days from {@link FIXTURE_DAY} (a Tuesday), as the live read
 * sends them, so the timetable never opens on a day already gone. The
 * design's Monday-to-Friday classes keep their weekdays: Monday's fall on
 * the coming Monday, 19 Oct (`GYM_CLASS_DAYS`).
 */
const GYM_WEEK = [
    "2026-10-13",
    "2026-10-14",
    "2026-10-15",
    "2026-10-16",
    "2026-10-17",
    "2026-10-18",
    "2026-10-19",
];

/** The date each of the design's columns, Monday to Friday, falls on. */
const GYM_CLASS_DAYS = [
    "2026-10-19",
    "2026-10-13",
    "2026-10-14",
    "2026-10-15",
    "2026-10-16",
];

/** One row per time; `fills` is a class that usually fills (a place or two left). */
const GYM_SLOTS: {
    time: string;
    cells: ([name: string, coach: string, fills?: boolean] | null)[];
}[] = [
    {
        time: "06:00",
        cells: [
            ["Strength", "Devika", true],
            ["Conditioning", "Arjun"],
            ["Strength", "Devika", true],
            ["Mobility", "Ritu"],
            ["Strength", "Devika", true],
        ],
    },
    {
        time: "12:30",
        cells: [
            ["Express 30", "Arjun"],
            null,
            ["Express 30", "Arjun"],
            null,
            ["Express 30", "Sameer"],
        ],
    },
    {
        time: "18:30",
        cells: [
            ["Conditioning", "Arjun"],
            ["Strength", "Devika", true],
            ["Boxing", "Sameer", true],
            ["Strength", "Devika", true],
            ["Open gym", "Staffed"],
        ],
    },
];

/** An India time on a date, as the instant the timetable read sends. */
function istInstant(date: string, time: string): string {
    const [h = 0, m = 0] = time.split(":").map(Number) as [number?, number?];
    const minutes = h * 60 + m - 330;
    const d = new Date(`${date}T00:00:00.000Z`);
    d.setUTCMinutes(minutes);
    return d.toISOString();
}

function gymTimetable(): PublicTimetable {
    const sessions: TimetableSession[] = [];
    for (const slot of GYM_SLOTS) {
        slot.cells.forEach((cell, day) => {
            if (!cell) return;
            const [name, coach, fills] = cell;
            const date = GYM_CLASS_DAYS[day] ?? FIXTURE_DAY;
            sessions.push({
                serviceId: `gym-${name.toLowerCase().replace(/\W+/g, "-")}`,
                serviceName: name,
                durationMinutes: name === "Express 30" ? 30 : 60,
                startAt: istInstant(date, slot.time),
                date,
                time: slot.time,
                staffName: coach === "Staffed" ? null : coach,
                // A class that fills has a place or two left; the rest, plenty.
                placesLeft: fills ? 2 : 9,
                capacity: 14,
            });
        });
    }
    sessions.sort((a, b) => a.startAt.localeCompare(b.startAt));
    return { timezone: FIXTURE_TIME_ZONE, days: GYM_WEEK, sessions };
}

const GYM_HOURS = week({
    MON: ["05:30", "22:00"],
    TUE: ["05:30", "22:00"],
    WED: ["05:30", "22:00"],
    THU: ["05:30", "22:00"],
    FRI: ["05:30", "22:00"],
    SAT: ["07:00", "18:00"],
    SUN: ["08:00", "14:00"],
});

/** The hero's On today: the timetable's classes on FIXTURE_DAY. */
function gymToday(): PublicToday {
    return {
        timezone: FIXTURE_TIME_ZONE,
        date: FIXTURE_DAY,
        // Classes are booked through Appointments, as Prana's are.
        appointments: true,
        classes: true,
        items: gymTimetable()
            // Still to come at FIXTURE_NOW, as the today read sends.
            .sessions.filter(
                (s) => s.date === FIXTURE_DAY && s.startAt > FIXTURE_NOW,
            )
            .map((s) => ({
                kind: "class",
                serviceId: s.serviceId,
                serviceName: s.serviceName,
                durationMinutes: s.durationMinutes,
                startAt: s.startAt,
                date: s.date,
                time: s.time,
                staffName: s.staffName,
                placesLeft: s.placesLeft,
            })),
        hours: GYM_HOURS,
        closedDates: [],
    };
}

const gym: TemplateFixture = {
    timetable: gymTimetable(),
    batches: SAMPLE_BATCHES,
    today: gymToday(),
    plans: [
        {
            id: "gym-off-peak",
            name: "Off-peak",
            description:
                "Weekdays before 4 pm, all classes in that window, and open gym whenever it is staffed.",
            price: "2400.00",
            currency: "INR",
            interval: "MONTH",
            mostChosen: false,
        },
        {
            id: "gym-full",
            name: "Full",
            description:
                "Every class, every hour, open gym whenever it is staffed, and a guest once a month.",
            price: "3600.00",
            currency: "INR",
            interval: "MONTH",
            mostChosen: true,
        },
    ],
    packs: [
        {
            id: "gym-ten",
            name: "Ten classes",
            description:
                "Any ten classes, no monthly commitment, shareable with one other person.",
            credits: 10,
            validityDays: 180,
            price: "2800.00",
            currency: "INR",
            kind: "CLASSES",
            singlePrice: null,
        },
    ],
    visit: {
        address:
            "Hill Road, Bandra West, Mumbai. Two minutes from the station, above the pharmacy.",
        phone: null,
        hours: GYM_HOURS,
    },
    footer: GYM_GALLERY_SAMPLE.footer,
};

/**
 * The gym looks' own day (DEC-317): the Monday their boards are drawn on,
 * the 21st, early, before the first class, so the week's tabs, the next
 * class and "Today" in the hours read as each board's. Every other
 * sample keeps {@link FIXTURE_DAY}.
 */
const LOOK_DAY = "2026-12-21";
/** 6:05 in India on that Monday: the doors open, the 6:30 still to come. */
const LOOK_NOW = `${LOOK_DAY}T00:35:00.000Z`;
const LOOK_WEEK = [
    "2026-12-21",
    "2026-12-22",
    "2026-12-23",
    "2026-12-24",
    "2026-12-25",
    "2026-12-26",
    "2026-12-27",
];

// ---------------------------------------------------------------------------
// The five gym looks (DEC-317): the Gym's week, plans and packs, each with
// its board's four classes and its own address.
// ---------------------------------------------------------------------------

/** A gym look's sample: its four classes (the boards'), and where it is. */
function gymLook(
    id: keyof typeof GYM_LOOK_GALLERY_SAMPLES,
    classes: readonly [string, string][],
    address: string,
): TemplateFixture {
    const services: PublicService[] = classes.map(([name, description]) => ({
        id: `${id}-${name.toLowerCase().replace(/\W+/g, "-")}`,
        name,
        description,
        durationMinutes: 60,
        priceCents: null,
        currency: "INR",
    }));
    return {
        ...gym,
        context: {
            serviceIds: services.map((s) => s.id),
            hasClasses: true,
            hasPlace: true,
            hasHours: true,
        },
        services,
        visit: { address, phone: null, hours: GYM_HOURS },
        footer: GYM_LOOK_GALLERY_SAMPLES[id].footer,
    };
}

/**
 * Ironworks' render is its board's sample (`FD-VT-Ironworks-*.dc.html`):
 * the same classes, week, batches, memberships, packs and hours, so a
 * capture beside the board differs only where the design does. The
 * board's Monday falls on LOOK_DAY.
 */
const IRONWORKS_WEEK: [
    time: string,
    name: string,
    coach: string,
    minutes: number,
    places: number,
][][] = [
    [
        ["06:30", "Barbell basics", "Vikram S.", 60, 4],
        ["07:30", "Powerlifting squad", "Meera K.", 90, 9],
        ["12:30", "Lunch strength", "Arjun R.", 45, 6],
        ["18:00", "Deadlift clinic", "Meera K.", 75, 0],
        ["19:30", "Olympic lifting", "Harpreet S.", 60, 3],
    ],
    [
        ["06:30", "Barbell basics", "Vikram S.", 60, 5],
        ["09:00", "Open gym hour", "Arjun R.", 60, 12],
        ["18:30", "Bench press lab", "Meera K.", 60, 0],
        ["20:00", "Snatch technique", "Harpreet S.", 60, 2],
    ],
    [
        ["06:30", "Barbell basics", "Vikram S.", 60, 3],
        ["07:30", "Powerlifting squad", "Meera K.", 90, 7],
        ["13:00", "Lunch strength", "Arjun R.", 45, 8],
        ["19:00", "Evening powerlifting", "Meera K.", 90, 1],
    ],
    [
        ["06:30", "Barbell basics", "Vikram S.", 60, 6],
        ["12:30", "Lunch strength", "Arjun R.", 45, 0],
        ["18:00", "Clean and jerk", "Harpreet S.", 75, 4],
        ["20:00", "Open gym hour", "Arjun R.", 60, 10],
    ],
    [
        ["06:30", "Barbell basics", "Vikram S.", 60, 2],
        ["19:00", "Evening powerlifting", "Meera K.", 90, 5],
        ["20:30", "Friday max-out", "Vikram S.", 90, 0],
    ],
    [
        ["08:00", "Mock meet", "Meera K.", 120, 6],
        ["09:00", "Weekend platform", "Harpreet S.", 60, 5],
        ["11:00", "Strength for runners", "Arjun R.", 60, 9],
    ],
    [
        ["09:00", "Weekend platform", "Harpreet S.", 60, 4],
        ["10:30", "Open gym hour", "Arjun R.", 90, 14],
    ],
];

/** Each sample class's discipline and level, as the board's rows say them (DEC-318). */
const IRONWORKS_CLASSES: Partial<
    Record<string, [category: string, level: TimetableSession["level"]]>
> = {
    "Barbell basics": ["Powerlifting", "BEGINNER"],
    "Powerlifting squad": ["Powerlifting", "INTERMEDIATE"],
    "Lunch strength": ["Strength", "ALL_LEVELS"],
    "Deadlift clinic": ["Powerlifting", "ALL_LEVELS"],
    "Olympic lifting": ["Olympic lifting", "INTERMEDIATE"],
    "Open gym hour": ["Open gym", "ALL_LEVELS"],
    "Bench press lab": ["Powerlifting", "INTERMEDIATE"],
    "Snatch technique": ["Olympic lifting", "INTERMEDIATE"],
    "Evening powerlifting": ["Powerlifting", "INTERMEDIATE"],
    "Clean and jerk": ["Olympic lifting", "INTERMEDIATE"],
    "Friday max-out": ["Powerlifting", "ADVANCED"],
    "Mock meet": ["Powerlifting", "ADVANCED"],
    "Weekend platform": ["Olympic lifting", "ALL_LEVELS"],
    "Strength for runners": ["Strength", "BEGINNER"],
};

/** The sample coaches, in the template's photo order. */
const IRONWORKS_COACHES = ["Vikram S.", "Meera K.", "Arjun R.", "Harpreet S."];

/**
 * A sample coach's photo: the look's own coach photograph on the build's
 * media host; null without one (tests, a build with no host), where the
 * initial is drawn.
 */
function coachPhoto(
    look: keyof typeof GYM_LOOK_PHOTOS,
    index: number,
): string | null {
    const base = mediaBaseOf(process.env.NEXT_PUBLIC_SITE_MEDIA_URL);
    const key = GYM_LOOK_PHOTOS[look].coaches[index]?.key;
    return base && key ? `${base.replace(/\/+$/, "")}/${key}` : null;
}

function ironworksTimetable(): PublicTimetable {
    const sessions: TimetableSession[] = IRONWORKS_WEEK.flatMap((day, i) => {
        const date = LOOK_WEEK[i] ?? LOOK_DAY;
        return day.map(([time, name, coach, minutes, places]) => ({
            serviceId: `ironworks-${name.toLowerCase().replace(/\W+/g, "-")}`,
            serviceName: name,
            durationMinutes: minutes,
            startAt: istInstant(date, time),
            date,
            time,
            staffName: coach,
            placesLeft: places,
            capacity: 14,
            category: IRONWORKS_CLASSES[name]?.[0] ?? null,
            level: IRONWORKS_CLASSES[name]?.[1] ?? null,
            staffPhotoUrl: coachPhoto(
                "ironworks",
                IRONWORKS_COACHES.indexOf(coach),
            ),
        }));
    });
    return { timezone: FIXTURE_TIME_ZONE, days: LOOK_WEEK, sessions };
}

const IRONWORKS_HOURS = week({
    MON: ["06:00", "22:00"],
    TUE: ["06:00", "22:00"],
    WED: ["06:00", "22:00"],
    THU: ["06:00", "22:00"],
    FRI: ["06:00", "22:00"],
    SAT: ["07:00", "20:00"],
    SUN: ["08:00", "14:00"],
});

/** A gym look's sample batch: an hour, on fixed days, in its own classes. */
function ironworksBatch(
    id: string,
    name: string,
    startMinute: number,
    days: number[],
    staffName: string,
    placesLeft: number,
): PublicBatch {
    return {
        ...sampleBatch(id, name, startMinute, days, staffName, 60, placesLeft),
        serviceId: `ironworks-${id}`,
        pickDays: false,
    };
}

const ironworksBase = gymLook(
    "ironworks",
    [
        ["Powerlifting", "Squat, bench, deadlift. Coached to your best total."],
        [
            "Strength",
            "Barbell and kettlebell work for every sport and every age.",
        ],
        ["Olympic lifting", "Snatch and clean and jerk, from the bar up."],
        ["Open gym", "Racks, platforms and bumper plates, 6 am to 10 pm."],
    ],
    "Plot 18, Sector 44, Gurugram, Haryana 122003",
);

/** What each sample membership includes, as the board's cards tick it (DEC-318). */
const IRONWORKS_FEATURES: Record<string, string[]> = {
    "open-gym": [
        "Racks, platforms and plates",
        "6 am to 10 pm, every day",
        "One coach check-in a month",
    ],
    coached: [
        "Everything in Open gym",
        "Unlimited coached classes",
        "Your own programme, reviewed monthly",
        "Join any batch",
    ],
    "meet-prep": [
        "Everything in Coached strength",
        "Weekly one-to-one with your coach",
        "Meet day handling",
    ],
};

const ironworks: TemplateFixture = {
    ...ironworksBase,
    timetable: ironworksTimetable(),
    today: {
        timezone: FIXTURE_TIME_ZONE,
        date: LOOK_DAY,
        appointments: true,
        classes: true,
        items: ironworksTimetable()
            .sessions.filter((s) => s.date === LOOK_DAY)
            .map((s) => ({
                kind: "class" as const,
                serviceId: s.serviceId,
                serviceName: s.serviceName,
                durationMinutes: s.durationMinutes,
                startAt: s.startAt,
                date: s.date,
                time: s.time,
                staffName: s.staffName,
                placesLeft: s.placesLeft,
            })),
        hours: IRONWORKS_HOURS,
        closedDates: [],
    },
    batches: {
        timezone: FIXTURE_TIME_ZONE,
        packs: "NEXT",
        skipHours: 12,
        batches: [
            ironworksBatch(
                "morning",
                "Morning strength",
                390,
                [1, 2, 3, 4, 5],
                "Vikram S.",
                4,
            ),
            ironworksBatch(
                "evening",
                "Evening powerlifting",
                1140,
                [1, 3, 5],
                "Meera K.",
                7,
            ),
            ironworksBatch(
                "weekend",
                "Weekend platform",
                540,
                [6, 0],
                "Harpreet S.",
                5,
            ),
        ],
    },
    plans: [
        {
            id: "ironworks-open-gym",
            name: "Open gym",
            description: "Train on your own, any time we are open.",
            price: "2500.00",
            currency: "INR",
            interval: "MONTH",
            mostChosen: false,
            features: IRONWORKS_FEATURES["open-gym"],
        },
        {
            id: "ironworks-coached",
            name: "Coached strength",
            description: "Small-group coaching with a written plan.",
            price: "4500.00",
            currency: "INR",
            interval: "MONTH",
            mostChosen: true,
            highlighted: true,
            features: IRONWORKS_FEATURES.coached,
        },
        {
            id: "ironworks-meet-prep",
            name: "Meet prep",
            description: "For lifters training toward a competition.",
            price: "6500.00",
            currency: "INR",
            interval: "MONTH",
            mostChosen: false,
            features: IRONWORKS_FEATURES["meet-prep"],
        },
        // The board's Quarterly: the same three, billed every 3 months.
        ...[
            [
                "open-gym",
                "Open gym",
                "Train on your own, any time we are open.",
                "7000.00",
            ],
            [
                "coached",
                "Coached strength",
                "Small-group coaching with a written plan.",
                "12600.00",
            ],
            [
                "meet-prep",
                "Meet prep",
                "For lifters training toward a competition.",
                "18000.00",
            ],
        ].map(([id, name, description, price]) => ({
            id: `ironworks-${id}-quarter`,
            name: String(name),
            description: String(description),
            price: String(price),
            currency: "INR",
            interval: "QUARTER",
            mostChosen: id === "coached",
            highlighted: id === "coached",
            features: IRONWORKS_FEATURES[String(id)],
        })),
    ],
    packs: [
        ["5", "5 classes", 5, 45, "2000.00"],
        ["10", "10 classes", 10, 90, "3800.00"],
        ["20", "20 classes", 20, 180, "7000.00"],
    ].map(([id, name, credits, days, price]) => ({
        id: `ironworks-pack-${id}`,
        name: String(name),
        description: null,
        credits: Number(credits),
        validityDays: Number(days),
        price: String(price),
        currency: "INR",
        kind: "CLASSES",
        singlePrice: null,
    })),
    visit: {
        // Two lines, as the board sets it.
        address: "Plot 18, Sector 44\nGurugram, Haryana 122003",
        phone: null,
        hours: IRONWORKS_HOURS,
    },
};
/**
 * Ring's render is its board's sample (`FD-VT-Ring-*.dc.html`), as
 * Ironworks' is its own: the same classes, week, batches, memberships,
 * packs and hours. The board's Monday falls on LOOK_DAY.
 */
const RING_WEEK: typeof IRONWORKS_WEEK = [
    [
        ["06:30", "Fight fit", "Daniel T.", 45, 8],
        ["07:30", "Boxing fundamentals", "Ayesha K.", 60, 3],
        ["18:00", "Kickboxing", "Ravi K.", 60, 0],
        ["19:00", "Boxing fundamentals", "Ayesha K.", 60, 5],
        ["20:15", "MMA", "Ravi K.", 90, 4],
    ],
    [
        ["06:30", "Pad work", "Ayesha K.", 60, 6],
        ["12:30", "Lunch fight fit", "Daniel T.", 45, 10],
        ["19:00", "Muay Thai clinch", "Ravi K.", 60, 0],
        ["20:15", "Sparring rounds", "Ayesha K.", 60, 2],
    ],
    [
        ["06:30", "Fight fit", "Daniel T.", 45, 7],
        ["07:30", "Boxing fundamentals", "Ayesha K.", 60, 4],
        ["19:00", "MMA ground work", "Ravi K.", 90, 3],
    ],
    [
        ["06:30", "Pad work", "Ayesha K.", 60, 0],
        ["18:00", "Kickboxing", "Ravi K.", 60, 6],
        ["19:30", "Fight fit", "Daniel T.", 45, 9],
    ],
    [
        ["07:00", "Boxing fundamentals", "Ayesha K.", 60, 5],
        ["18:30", "MMA", "Ravi K.", 90, 1],
        ["20:00", "Friday fight night drills", "Ayesha K.", 60, 0],
    ],
    [
        ["08:00", "Weekend fight team", "Ravi K.", 90, 2],
        ["10:00", "Fight fit", "Daniel T.", 45, 12],
    ],
    [["09:00", "Open mat", "Ravi K.", 120, 15]],
];

/** The board's coaches, in the order of the look's coach photos. */
const RING_COACHES = ["Ayesha K.", "Ravi K.", "Daniel T."];

/** The board's four disciplines, by the first word a class says of one. */
const RING_DISCIPLINES: [words: RegExp, discipline: string][] = [
    [/kickboxing|muay thai/i, "Kickboxing"],
    [/mma|open mat|fight team/i, "MMA"],
    [/fight fit/i, "Fight fit"],
];

/** The board's levels: its beginners' classes, and the ones it asks more of. */
const ringLevel = (name: string): TimetableSession["level"] =>
    /fundamentals/i.test(name)
        ? "BEGINNER"
        : /mma|sparring|clinch|fight team/i.test(name)
          ? "INTERMEDIATE"
          : "ALL_LEVELS";

function ringTimetable(): PublicTimetable {
    const sessions: TimetableSession[] = RING_WEEK.flatMap((day, i) => {
        const date = LOOK_WEEK[i] ?? LOOK_DAY;
        return day.map(([time, name, coach, minutes, places]) => ({
            serviceId: `ring-${name.toLowerCase().replace(/\W+/g, "-")}`,
            serviceName: name,
            durationMinutes: minutes,
            startAt: istInstant(date, time),
            date,
            time,
            staffName: coach,
            placesLeft: places,
            capacity: 16,
            level: ringLevel(name),
            staffPhotoUrl: coachPhoto("ring", RING_COACHES.indexOf(coach)),
            category:
                RING_DISCIPLINES.find(([words]) => words.test(name))?.[1] ??
                "Boxing",
        }));
    });
    return { timezone: FIXTURE_TIME_ZONE, days: LOOK_WEEK, sessions };
}

const RING_HOURS = week({
    MON: ["06:00", "22:00"],
    TUE: ["06:00", "22:00"],
    WED: ["06:00", "22:00"],
    THU: ["06:00", "22:00"],
    FRI: ["06:00", "22:00"],
    SAT: ["07:00", "13:00"],
});

const RING_ADDRESS =
    "14, 12th Main, HAL 2nd Stage\nIndiranagar, Bengaluru 560038";

const RING_PLANS: [
    id: string,
    name: string,
    line: string,
    features: string[],
][] = [
    [
        "fundamentals",
        "Fundamentals",
        "Three classes a week to learn the basics.",
        [
            "3 classes a week",
            "Boxing and Fight fit",
            "Gloves and wraps to borrow",
        ],
    ],
    [
        "unlimited",
        "Unlimited",
        "Every class on the timetable, every day.",
        [
            "Unlimited classes",
            "All four disciplines",
            "Join any batch",
            "Open mat on Sundays",
        ],
    ],
    [
        "fight-team",
        "Fight team",
        "For members who want to compete.",
        [
            "Everything in Unlimited",
            "Coached sparring rounds",
            "Fight camp before bouts",
        ],
    ],
];

const ringBase = gymLook(
    "ring",
    [
        ["Boxing", "Footwork, defence, combinations. The base for everything."],
        ["Kickboxing", "Hands, kicks and knees. Big on cardio."],
        ["MMA", "Striking, wrestling and ground work in one class."],
        ["Fight fit", "Bag work and conditioning. No contact."],
    ],
    RING_ADDRESS,
);
/**
 * Flow's render is its board's sample (`FD-VT-Flow-*.dc.html`): the same
 * classes, week, batches, memberships, packs and hours, so a capture
 * beside the board differs only where the design does. The board names a
 * session apart from its class ("Sunrise Hatha" is Hatha); a session is
 * its class here, as a business's are, so each row and filter chip says
 * the class (the board's own name for it is kept beside, unread).
 */
const FLOW_WEEK: [
    time: string,
    name: string,
    kind: "hatha" | "vinyasa" | "reformer-pilates" | "yin-and-breath",
    teacher: string,
    minutes: number,
    places: number,
][][] = [
    [
        ["06:30", "Sunrise Hatha", "hatha", "Meera", 60, 6],
        ["07:45", "Vinyasa Flow", "vinyasa", "Tara", 60, 3],
        ["09:30", "Reformer Pilates", "reformer-pilates", "Kavya", 50, 0],
        ["18:00", "Slow Flow", "hatha", "Meera", 60, 9],
        // The board says 12; a site says a class's places up to ten.
        ["19:30", "Yin and breath", "yin-and-breath", "Tara", 75, 10],
    ],
    [
        ["06:30", "Sunrise Hatha", "hatha", "Meera", 60, 8],
        ["08:00", "Reformer basics", "reformer-pilates", "Kavya", 50, 3],
        ["12:30", "Lunch Vinyasa", "vinyasa", "Tara", 45, 7],
        ["18:30", "Power Vinyasa", "vinyasa", "Tara", 60, 0],
        ["20:00", "Yin", "yin-and-breath", "Meera", 60, 10],
    ],
    [
        ["06:30", "Sunrise Hatha", "hatha", "Meera", 60, 5],
        ["09:30", "Reformer Pilates", "reformer-pilates", "Kavya", 50, 2],
        ["18:00", "Slow Flow", "hatha", "Meera", 60, 0],
        ["19:30", "Yin and breath", "yin-and-breath", "Tara", 75, 11],
    ],
    [
        ["06:30", "Sunrise Hatha", "hatha", "Meera", 60, 7],
        ["07:45", "Vinyasa Flow", "vinyasa", "Tara", 60, 3],
        ["08:00", "Reformer basics", "reformer-pilates", "Kavya", 50, 0],
        ["18:30", "Power Vinyasa", "vinyasa", "Tara", 60, 6],
        ["20:00", "Yin", "yin-and-breath", "Meera", 60, 9],
    ],
    [
        ["06:30", "Sunrise Hatha", "hatha", "Meera", 60, 4],
        ["09:30", "Reformer Pilates", "reformer-pilates", "Kavya", 50, 5],
        ["18:00", "Slow Flow", "hatha", "Meera", 60, 9],
        ["19:30", "Yin and breath", "yin-and-breath", "Tara", 75, 0],
    ],
    [
        ["08:00", "Weekend Vinyasa", "vinyasa", "Tara", 75, 0],
        ["09:30", "Reformer Pilates", "reformer-pilates", "Kavya", 50, 3],
        ["11:00", "Beginners Hatha", "hatha", "Meera", 60, 12],
        ["17:00", "Yin and sound", "yin-and-breath", "Meera", 75, 8],
    ],
    [
        ["08:00", "Slow Sunday Hatha", "hatha", "Meera", 75, 10],
        ["09:30", "Reformer basics", "reformer-pilates", "Kavya", 50, 4],
        ["10:30", "Long Yin", "yin-and-breath", "Tara", 90, 0],
    ],
];

/** The board's filter chips: a discipline in a word. */
const FLOW_CHIP = {
    hatha: "Hatha",
    vinyasa: "Vinyasa",
    "reformer-pilates": "Reformer",
    "yin-and-breath": "Yin",
} as const;

/** The hours the board marks for some experience, or for beginners. */
const FLOW_LEVEL: Record<string, "INTERMEDIATE" | "BEGINNER"> = {
    "Vinyasa Flow": "INTERMEDIATE",
    "Power Vinyasa": "INTERMEDIATE",
    "Weekend Vinyasa": "INTERMEDIATE",
    "Slow Flow": "BEGINNER",
    "Beginners Hatha": "BEGINNER",
    "Reformer basics": "BEGINNER",
};

function flowTimetable(): PublicTimetable {
    const sessions: TimetableSession[] = FLOW_WEEK.flatMap((day, i) => {
        const date = LOOK_WEEK[i] ?? LOOK_DAY;
        return day.map(([time, name, kind, teacher, minutes, places]) => ({
            serviceId: `flow-${kind}`,
            // The board's own title for the hour, under its discipline.
            serviceName: name,
            category: FLOW_CHIP[kind],
            level: FLOW_LEVEL[name] ?? ("ALL_LEVELS" as const),
            durationMinutes: minutes,
            startAt: istInstant(date, time),
            date,
            time,
            staffName: teacher,
            placesLeft: places,
            capacity: 14,
        }));
    });
    return { timezone: FIXTURE_TIME_ZONE, days: LOOK_WEEK, sessions };
}

const FLOW_HOURS = week({
    MON: ["06:00", "21:00"],
    TUE: ["06:00", "21:00"],
    WED: ["06:00", "21:00"],
    THU: ["06:00", "21:00"],
    FRI: ["06:00", "21:00"],
    SAT: ["07:00", "19:00"],
    SUN: ["07:00", "12:00"],
});

const FLOW_PLANS: [id: string, name: string, line: string, best: boolean][] = [
    ["eight", "Eight a month", "Eight classes, any style", false],
    ["unlimited", "Unlimited", "Every class, every day", true],
    ["mornings", "Mornings", "Any class before 10 am", false],
];

/** What each plan's card ticks, as the board lists them (DEC-318). */
const FLOW_FEATURES: Record<string, string[]> = {
    eight: [
        "Book up to a week ahead",
        "Reformer included",
        "Pause once a year",
    ],
    unlimited: [
        "Book two weeks ahead",
        "Reformer included",
        "Bring a friend once a month",
        "Pause once a year",
    ],
    mornings: [
        "Book up to a week ahead",
        "Hatha and vinyasa",
        "Pause once a year",
    ],
};

const ring: TemplateFixture = {
    ...ringBase,
    timetable: ringTimetable(),
    today: {
        timezone: FIXTURE_TIME_ZONE,
        date: LOOK_DAY,
        appointments: true,
        classes: true,
        items: ringTimetable()
            .sessions.filter((s) => s.date === LOOK_DAY)
            .map((s) => ({
                kind: "class" as const,
                serviceId: s.serviceId,
                serviceName: s.serviceName,
                durationMinutes: s.durationMinutes,
                startAt: s.startAt,
                date: s.date,
                time: s.time,
                staffName: s.staffName,
                placesLeft: s.placesLeft,
            })),
        hours: RING_HOURS,
        closedDates: [],
    },
    batches: {
        timezone: FIXTURE_TIME_ZONE,
        packs: "NEXT",
        skipHours: 12,
        batches: (
            [
                [
                    "morning",
                    "Morning strength",
                    390,
                    [1, 2, 3, 4, 5],
                    "Daniel T.",
                    6,
                    "Fight fit conditioning before work.",
                ],
                [
                    "after-work",
                    "After-work boxing",
                    1140,
                    [1, 3, 5],
                    "Ayesha K.",
                    5,
                    "Fundamentals, same group every week.",
                ],
                [
                    "weekend",
                    "Weekend fight team",
                    480,
                    [6, 0],
                    "Ravi K.",
                    2,
                    "Sparring rounds for experienced members.",
                ],
            ] as const
        ).map(([id, name, startMinute, days, staffName, placesLeft, line]) => ({
            ...ironworksBatch(
                id,
                name,
                startMinute,
                [...days],
                staffName,
                placesLeft,
            ),
            serviceId: `ring-${id}`,
            // The board's line under each batch's name.
            description: line,
            staffPhotoUrl: coachPhoto("ring", RING_COACHES.indexOf(staffName)),
        })),
    },
    plans: (
        [
            ["MONTH", ["3000.00", "4500.00", "6000.00"]],
            // The board's Quarterly: the same three, billed every 3 months.
            ["QUARTER", ["8100.00", "12000.00", "16200.00"]],
        ] as const
    ).flatMap(([interval, prices]) =>
        RING_PLANS.map(([id, name, description, features], i) => ({
            id: `ring-${id}${interval === "MONTH" ? "" : "-quarter"}`,
            name,
            description,
            price: prices[i] ?? "0.00",
            currency: "INR",
            interval,
            mostChosen: id === "unlimited",
            features,
            highlighted: id === "unlimited",
        })),
    ),
    packs: (
        [
            ["5", "5 classes", 5, 45, "2000.00"],
            ["10", "10 classes", 10, 90, "3600.00"],
        ] as const
    ).map(([id, name, credits, validityDays, price]) => ({
        id: `ring-pack-${id}`,
        name,
        description: null,
        credits,
        validityDays,
        price,
        currency: "INR",
        kind: "CLASSES",
        singlePrice: null,
    })),
    visit: { address: RING_ADDRESS, phone: null, hours: RING_HOURS },
};
const flowBase = gymLook(
    "flow",
    [
        ["Hatha", "Hold, breathe, notice. Good for every body."],
        ["Vinyasa", "Breath-led flow that builds heat."],
        ["Reformer pilates", "Spring-loaded strength for the core."],
        ["Yin and breath", "Long, quiet holds to end the day."],
    ],
    "First floor, 14 Lane 6, Koregaon Park, Pune 411001",
);

const flow: TemplateFixture = {
    ...flowBase,
    timetable: flowTimetable(),
    today: {
        timezone: FIXTURE_TIME_ZONE,
        date: LOOK_DAY,
        appointments: true,
        classes: true,
        items: flowTimetable()
            .sessions.filter((s) => s.date === LOOK_DAY)
            .map((s) => ({
                kind: "class" as const,
                serviceId: s.serviceId,
                serviceName: s.serviceName,
                durationMinutes: s.durationMinutes,
                startAt: s.startAt,
                date: s.date,
                time: s.time,
                staffName: s.staffName,
                placesLeft: s.placesLeft,
            })),
        hours: FLOW_HOURS,
        closedDates: [],
    },
    batches: {
        timezone: FIXTURE_TIME_ZONE,
        packs: "NEXT",
        skipHours: 2,
        batches: [
            ironworksBatch(
                "flow-morning",
                "Morning Hatha",
                390,
                [1, 2, 3, 4, 5],
                "Meera",
                8,
            ),
            {
                ...ironworksBatch(
                    "flow-reformer",
                    "Reformer basics",
                    480,
                    [2, 4, 6],
                    "Kavya",
                    3,
                ),
                durationMinutes: 50,
            },
            ironworksBatch(
                "flow-evening",
                "Evening slow flow",
                1080,
                [1, 3, 5],
                "Tara",
                10,
            ),
        ],
    },
    plans: [
        ...FLOW_PLANS.map(([id, name, description, mostChosen], i) => ({
            id: `flow-${id}`,
            name,
            description,
            price: ["3200.00", "4800.00", "2600.00"][i] ?? "0.00",
            currency: "INR",
            interval: "MONTH",
            mostChosen,
            // The business's own pick and what the plan includes.
            highlighted: mostChosen,
            features: FLOW_FEATURES[id] ?? [],
        })),
        // The board's Quarterly: the same three, billed every 3 months.
        ...FLOW_PLANS.map(([id, name, description, mostChosen], i) => ({
            id: `flow-${id}-quarter`,
            name,
            description,
            price: ["8700.00", "13000.00", "7000.00"][i] ?? "0.00",
            currency: "INR",
            interval: "QUARTER",
            mostChosen,
            // The business's own pick and what the plan includes.
            highlighted: mostChosen,
            features: FLOW_FEATURES[id] ?? [],
        })),
    ],
    packs: [
        ["5", "5 classes", 5, 45, "2200.00", "Any class, any day"],
        ["10", "10 classes", 10, 90, "4000.00", "Any class, any day"],
        ["reformer", "Reformer 8", 8, 90, "4400.00", "Reformer pilates only"],
    ].map(([id, name, credits, days, price, description]) => ({
        id: `flow-pack-${id}`,
        name: String(name),
        description: String(description),
        credits: Number(credits),
        validityDays: Number(days),
        price: String(price),
        currency: "INR",
        kind: "CLASSES",
        singlePrice: null,
    })),
    visit: {
        address: "First floor, 14 Lane 6, Koregaon Park, Pune 411001",
        phone: null,
        hours: FLOW_HOURS,
    },
};
/**
 * Pulse's render is its board's sample (`FD-VT-Pulse-*.dc.html`): the same
 * styles, week, batches, memberships, pack and hours, so a capture beside
 * the board differs only where the design does. The board's Monday falls
 * on LOOK_DAY.
 */
const PULSE_WEEK: [
    time: string,
    name: string,
    coach: string,
    minutes: number,
    places: number,
][][] = [
    [
        ["06:30", "HIIT Burn", "Kabir Shah", 45, 6],
        ["08:00", "Zumba Morning", "Anaya Rao", 60, 11],
        ["12:30", "Lunch Express HIIT", "Kabir Shah", 30, 3],
        ["18:00", "Bollywood Beginners", "Riya Menon", 60, 0],
        ["19:30", "Hip-hop Choreo", "Dev Patil", 75, 9],
        ["21:00", "Contemporary Flow", "Riya Menon", 60, 7],
    ],
    [
        ["07:00", "Zumba Sunrise", "Anaya Rao", 60, 12],
        ["18:00", "Bollywood Beginners", "Riya Menon", 60, 4],
        ["19:00", "HIIT Burn", "Kabir Shah", 45, 8],
        ["20:15", "Hip-hop Foundations", "Dev Patil", 60, 3],
    ],
    [
        ["06:30", "HIIT Burn", "Kabir Shah", 45, 5],
        ["09:00", "Zumba Morning", "Anaya Rao", 60, 10],
        ["19:30", "Contemporary Flow", "Riya Menon", 60, 6],
        ["20:30", "Hip-hop Choreo", "Dev Patil", 75, 0],
    ],
    [
        ["07:00", "Zumba Sunrise", "Anaya Rao", 60, 9],
        ["18:00", "Bollywood Beginners", "Riya Menon", 60, 2],
        ["19:30", "Core and Cardio", "Kabir Shah", 30, 11],
    ],
    [
        ["06:30", "HIIT Burn", "Kabir Shah", 45, 7],
        ["19:00", "Bollywood Night", "Riya Menon", 75, 0],
        ["20:30", "Zumba Party", "Anaya Rao", 60, 15],
    ],
    [
        ["08:00", "Zumba Morning", "Anaya Rao", 60, 3],
        ["11:00", "Kids Hip-hop", "Dev Patil", 60, 6],
        ["18:00", "Contemporary Flow", "Riya Menon", 60, 8],
    ],
    [
        ["09:00", "HIIT Burn", "Kabir Shah", 45, 10],
        ["10:30", "Bollywood Brunch", "Riya Menon", 60, 4],
        ["11:00", "Kids Hip-hop", "Dev Patil", 60, 0],
    ],
];

/** The sample coaches, in the template's photo order. */
const PULSE_COACHES = ["Riya Menon", "Kabir Shah", "Anaya Rao", "Dev Patil"];

/** A class's discipline, as the board's filter says them (DEC-318). */
function pulseStyle(name: string): string {
    return /hiit|cardio/i.test(name)
        ? "HIIT"
        : /zumba/i.test(name)
          ? "Zumba"
          : "Dance";
}

/** A class's level, as the board's rows say them. */
function pulseLevel(name: string): TimetableSession["level"] {
    return /beginner|zumba|foundations/i.test(name)
        ? "BEGINNER"
        : /choreo/i.test(name)
          ? "INTERMEDIATE"
          : "ALL_LEVELS";
}

function pulseTimetable(): PublicTimetable {
    const sessions: TimetableSession[] = PULSE_WEEK.flatMap((day, i) => {
        const date = LOOK_WEEK[i] ?? LOOK_DAY;
        return day.map(([time, name, coach, minutes, places]) => ({
            serviceId: `pulse-${name.toLowerCase().replace(/\W+/g, "-")}`,
            serviceName: name,
            durationMinutes: minutes,
            startAt: istInstant(date, time),
            date,
            time,
            staffName: coach,
            placesLeft: places,
            capacity: 16,
            category: pulseStyle(name),
            level: pulseLevel(name),
            staffPhotoUrl: coachPhoto("pulse", PULSE_COACHES.indexOf(coach)),
        }));
    });
    return { timezone: FIXTURE_TIME_ZONE, days: LOOK_WEEK, sessions };
}

const PULSE_HOURS = week({
    MON: ["06:00", "22:00"],
    TUE: ["06:00", "22:00"],
    WED: ["06:00", "22:00"],
    THU: ["06:00", "22:00"],
    FRI: ["06:00", "22:00"],
    SAT: ["07:00", "21:00"],
    SUN: ["08:00", "13:00"],
});

const PULSE_ADDRESS =
    "2nd floor, Sample Arcade, Hill Road, Bandra West, Mumbai 400050";

const pulseBase = gymLook(
    "pulse",
    [
        ["Bollywood", "Big songs, bigger steps"],
        ["Zumba", "An hour that feels like a party"],
        ["Hip-hop", "Grooves, footwork, attitude"],
        ["HIIT", "Forty-five minutes, all out"],
        ["Contemporary", "Floor work and flow"],
    ],
    PULSE_ADDRESS,
);

/** The board's three memberships, and what each card ticks off. */
const PULSE_PLANS: [
    id: string,
    name: string,
    line: string,
    month: string,
    quarter: string,
    ticks: string[],
][] = [
    [
        "starter",
        "Starter",
        "Twice a week",
        "1800.00",
        "4800.00",
        [
            "Any two classes a week",
            "Book up to a week ahead",
            "Pause once a year",
        ],
    ],
    [
        "regular",
        "Regular",
        "Unlimited",
        "2800.00",
        "7500.00",
        [
            "Unlimited classes",
            "Book up to two weeks ahead",
            "Bring a friend once a month",
            "Pause twice a year",
        ],
    ],
    [
        "batch",
        "Batch",
        "One batch, all month",
        "2200.00",
        "6000.00",
        [
            "Your batch, your spot",
            "Swap into any class on missed days",
            "Pause once a year",
        ],
    ],
];

const pulse: TemplateFixture = {
    ...pulseBase,
    timetable: pulseTimetable(),
    today: {
        timezone: FIXTURE_TIME_ZONE,
        date: LOOK_DAY,
        appointments: true,
        classes: true,
        // The board's next class to book is the evening's Hip-hop Choreo.
        items: pulseTimetable()
            .sessions.filter((s) => s.date === LOOK_DAY && s.time >= "19:00")
            .map((s) => ({
                kind: "class" as const,
                serviceId: s.serviceId,
                serviceName: s.serviceName,
                durationMinutes: s.durationMinutes,
                startAt: s.startAt,
                date: s.date,
                time: s.time,
                staffName: s.staffName,
                placesLeft: s.placesLeft,
            })),
        hours: PULSE_HOURS,
        closedDates: [],
    },
    batches: {
        timezone: FIXTURE_TIME_ZONE,
        packs: "NEXT",
        skipHours: 12,
        batches: (
            [
                [
                    "morning-hiit",
                    "Morning HIIT",
                    390,
                    [1, 2, 3, 4, 5],
                    "Kabir Shah",
                    45,
                    "Five mornings, one crew. Same spot on the floor every day.",
                ],
                [
                    "bollywood-beginners",
                    "Bollywood Beginners",
                    1080,
                    [2, 4],
                    "Riya Menon",
                    60,
                    "Learn one full song routine a month, from the first count.",
                ],
                [
                    "kids-hip-hop",
                    "Kids Hip-hop",
                    660,
                    [6, 0],
                    "Dev Patil",
                    60,
                    "Ages 8 to 14. Moves, music and a show at the end of term.",
                ],
            ] as const
        ).map(([id, name, startMinute, days, staffName, minutes, line]) => ({
            id,
            name,
            // The board's line under each batch's name, after its coach.
            description: line,
            serviceId: `pulse-${id}`,
            serviceName: name,
            durationMinutes: minutes,
            days: [...days],
            startMinute,
            staffName,
            category: pulseStyle(name),
            level: pulseLevel(name),
            staffPhotoUrl: coachPhoto(
                "pulse",
                PULSE_COACHES.indexOf(staffName),
            ),
            places: 16,
            placesLeft: null,
            full: false,
            priceCents: null,
            currency: "INR",
            gst: null,
            pickDays: false,
            approval: false,
            openForSingles: true,
            singles: [],
        })),
    },
    // The board's Monthly and Quarterly: the same three, billed either way.
    plans: (["MONTH", "QUARTER"] as const).flatMap((interval) =>
        PULSE_PLANS.map(([id, name, line, month, quarter, ticks]) => ({
            id: `pulse-${id}${interval === "QUARTER" ? "-quarter" : ""}`,
            name,
            description: line,
            price: interval === "MONTH" ? month : quarter,
            currency: "INR",
            interval,
            mostChosen: id === "regular",
            // The business's own pick and what each plan includes (DEC-318).
            highlighted: id === "regular",
            features: ticks,
        })),
    ),
    // A row a tick, in the cards' order: one that two cards share comes last.
    planIncludes: Array.from(
        new Set(PULSE_PLANS.flatMap(([, , , , , ticks]) => ticks)),
    )
        .map((label, i, all) => ({
            label,
            at:
                PULSE_PLANS.filter(([, , , , , ticks]) => ticks.includes(label))
                    .length > 1
                    ? all.length + i
                    : i,
        }))
        .sort((a, b) => a.at - b.at)
        .map(({ label }) => ({
            label,
            cells: PULSE_PLANS.filter(([, , , , , ticks]) =>
                ticks.includes(label),
            ).flatMap(([id]) => [
                { id: `pulse-${id}` },
                { id: `pulse-${id}-quarter` },
            ]),
        })),
    packs: [
        {
            id: "pulse-pack-10",
            name: "10-class pack",
            description:
                "Any style, use within three months. Share it with a friend.",
            credits: 10,
            validityDays: 90,
            price: "2500.00",
            currency: "INR",
            kind: "CLASSES",
            singlePrice: null,
        },
    ],
    visit: { address: PULSE_ADDRESS, phone: null, hours: PULSE_HOURS },
};
/**
 * Club's render is its board's sample (`FD-VT-Club-*.dc.html`), as
 * Ironworks' is: the same three floors, week, batches, memberships, packs
 * and hours. The board's Monday falls on LOOK_DAY.
 */
const CLUB_WEEK: [
    time: string,
    name: string,
    coach: string,
    minutes: number,
    places: number,
][][] = [
    [
        ["06:00", "Strength Foundations", "Karthik Reddy", 45, 6],
        ["07:00", "Reformer", "Ananya Iyer", 50, 3],
        ["08:30", "Mobility and Breath", "Elliot Shaw", 40, 10],
        ["18:30", "Conditioning", "Karthik Reddy", 45, 0],
        ["19:30", "Contrast Therapy", "Recovery team", 60, 8],
    ],
    [
        ["06:30", "Barbell Club", "Karthik Reddy", 60, 4],
        ["13:00", "Lunch Reformer", "Ananya Iyer", 45, 0],
        ["18:00", "Engine", "Farah Siddiqui", 45, 7],
        ["20:00", "Sauna and Breath", "Dev Malhotra", 45, 3],
    ],
    [
        ["06:00", "Strength Foundations", "Karthik Reddy", 45, 5],
        ["07:00", "Reformer", "Ananya Iyer", 50, 2],
        ["12:30", "Mobility and Breath", "Elliot Shaw", 40, 9],
        ["19:00", "Conditioning", "Farah Siddiqui", 45, 0],
        ["20:00", "Contrast Therapy", "Recovery team", 60, 6],
    ],
    [
        ["06:30", "Barbell Club", "Karthik Reddy", 60, 3],
        ["13:00", "Lunch Reformer", "Ananya Iyer", 45, 4],
        ["18:00", "Engine", "Farah Siddiqui", 45, 0],
        ["19:30", "Sauna and Breath", "Dev Malhotra", 45, 8],
    ],
    [
        ["07:00", "Strength Foundations", "Karthik Reddy", 45, 8],
        ["09:00", "Reformer", "Ananya Iyer", 50, 0],
        ["18:00", "Contrast Therapy", "Recovery team", 60, 5],
    ],
    [
        ["08:00", "Strength Saturday", "Karthik Reddy", 75, 0],
        ["09:30", "Reformer", "Ananya Iyer", 50, 3],
        ["11:00", "Long Mobility", "Elliot Shaw", 60, 10],
        ["16:00", "Contrast Therapy", "Recovery team", 60, 7],
    ],
    [
        ["09:00", "Long Mobility", "Elliot Shaw", 75, 6],
        ["10:30", "Open Floor Coaching", "Farah Siddiqui", 60, 9],
        ["17:00", "Sauna and Breath", "Dev Malhotra", 45, 0],
    ],
];

/** The board's three disciplines, by class (its "Show" filter). */
const CLUB_DISCIPLINE: Record<string, string> = {
    "Strength Foundations": "Strength",
    Reformer: "Classes",
    "Mobility and Breath": "Classes",
    Conditioning: "Strength",
    "Contrast Therapy": "Recovery",
    "Barbell Club": "Strength",
    "Lunch Reformer": "Classes",
    Engine: "Classes",
    "Sauna and Breath": "Recovery",
    "Strength Saturday": "Strength",
    "Long Mobility": "Classes",
    "Open Floor Coaching": "Strength",
};

function clubTimetable(): PublicTimetable {
    const sessions: TimetableSession[] = CLUB_WEEK.flatMap((day, i) => {
        const date = LOOK_WEEK[i] ?? LOOK_DAY;
        return day.map(([time, name, coach, minutes, places]) => ({
            serviceId: `club-${name.toLowerCase().replace(/\W+/g, "-")}`,
            serviceName: name,
            durationMinutes: minutes,
            startAt: istInstant(date, time),
            date,
            time,
            staffName: coach,
            placesLeft: places,
            capacity: 12,
            category: CLUB_DISCIPLINE[name] ?? null,
        }));
    });
    return { timezone: FIXTURE_TIME_ZONE, days: LOOK_WEEK, sessions };
}

const CLUB_HOURS = week({
    MON: ["05:30", "23:00"],
    TUE: ["05:30", "23:00"],
    WED: ["05:30", "23:00"],
    THU: ["05:30", "23:00"],
    FRI: ["05:30", "23:00"],
    SAT: ["06:00", "22:00"],
    SUN: ["06:00", "21:00"],
});

const CLUB_PLANS: [
    id: string,
    name: string,
    description: string,
    month: string,
    quarter: string,
][] = [
    [
        "off-peak",
        "Off-peak",
        "Weekdays 10 am to 5 pm, weekends all day",
        "4500.00",
        "12600.00",
    ],
    [
        "club-and-recovery",
        "Club and Recovery",
        "Everything, every hour we are open",
        "9500.00",
        "26600.00",
    ],
    ["club", "Club", "Every hour we are open", "6500.00", "18200.00"],
];

/** The board's ticks under each plan: a row, and the plans it is in. */
const CLUB_INCLUDES: [label: string, plans: string[]][] = [
    ["Strength floors and classes", ["off-peak", "club"]],
    ["All floors and every class", ["club-and-recovery"]],
    ["Sauna and cold plunge, daily", ["club-and-recovery"]],
    ["Book classes 3 days ahead", ["off-peak"]],
    ["Book classes 5 days ahead", ["club"]],
    ["Book classes 7 days ahead", ["club-and-recovery"]],
    ["Two guest passes a year", ["off-peak"]],
    ["Recovery suite on weekends", ["club"]],
    ["Monthly session with a coach", ["club-and-recovery"]],
];

const clubBase = gymLook(
    "club",
    [
        ["Strength", "Platforms, racks and a coach on the floor from 5:30 am."],
        ["Recovery", "Finnish sauna, two cold plunges and a quiet room."],
        ["Classes", "Reformer, mobility and conditioning in small groups."],
    ],
    "Northfield House, Road No. 36, Jubilee Hills, Hyderabad 500033.",
);

const club: TemplateFixture = {
    ...clubBase,
    context: { ...clubBase.context, contactEmail: "concierge@example.com" },
    timetable: clubTimetable(),
    today: {
        timezone: FIXTURE_TIME_ZONE,
        date: LOOK_DAY,
        appointments: true,
        classes: true,
        items: clubTimetable()
            .sessions.filter((s) => s.date === LOOK_DAY)
            .map((s) => ({
                kind: "class" as const,
                serviceId: s.serviceId,
                serviceName: s.serviceName,
                durationMinutes: s.durationMinutes,
                startAt: s.startAt,
                date: s.date,
                time: s.time,
                staffName: s.staffName,
                placesLeft: s.placesLeft,
            })),
        hours: CLUB_HOURS,
        closedDates: [],
    },
    batches: {
        timezone: FIXTURE_TIME_ZONE,
        packs: "NEXT",
        skipHours: 2,
        batches: (
            [
                ["morning", "Morning strength", 390, [1, 2, 3, 4, 5], 0, 5],
                ["lunch", "Lunch reformer", 780, [2, 4], 2, 2],
                ["sunday", "Long mobility", 540, [0], 1, 9],
            ] as const
        ).map(([id, name, startMinute, days, coach, placesLeft]) => ({
            ...ironworksBatch(
                id,
                name,
                startMinute,
                [...days],
                ["Karthik Reddy", "Elliot Shaw", "Ananya Iyer"][coach] ?? "",
                placesLeft,
            ),
            serviceId: `club-${id}`,
        })),
    },
    plans: (["MONTH", "QUARTER"] as const).flatMap((interval) =>
        CLUB_PLANS.map(([id, name, description, month, quarter]) => ({
            id: `club-${id}${interval === "MONTH" ? "" : "-quarter"}`,
            name,
            description,
            price: interval === "MONTH" ? month : quarter,
            currency: "INR",
            interval,
            mostChosen: false,
            // The business's own pick and what each plan includes (DEC-318).
            highlighted: id === "club-and-recovery",
            features: CLUB_INCLUDES.filter(([, plans]) =>
                plans.includes(id),
            ).map(([label]) => label),
        })),
    ),
    packs: (
        [
            ["ten", "Ten classes", "Any class, any day", 10, "CLASSES"],
            [
                "recovery",
                "Five recovery visits",
                "Sauna and cold plunge",
                5,
                "CLASSES",
            ],
            [
                "coached",
                "Six coached sessions",
                "One to one with a coach",
                6,
                "ONE_TO_ONE",
            ],
        ] as const
    ).map(([id, name, description, credits, kind]) => ({
        id: `club-pack-${id}`,
        name,
        description,
        credits,
        validityDays: 90,
        price: `${credits * 650}.00`,
        currency: "INR",
        kind,
        singlePrice: null,
    })),
    visit: {
        address:
            "Northfield House, Road No. 36, Jubilee Hills, Hyderabad 500033.",
        phone: "98XXX XXXXX",
        hours: CLUB_HOURS,
    },
};

// ---------------------------------------------------------------------------
// Dietician — "Dr Priya Nair" (Dietician.spec.md)
// ---------------------------------------------------------------------------

const dietician: TemplateFixture = {
    // The consultation is the business's own service; the template lists it
    // only with Appointments on and a service to name.
    context: { serviceIds: ["dietician-first-consultation"] },
    services: [
        {
            id: "dietician-first-consultation",
            name: "First consultation",
            description: "In person in Pune, or by video.",
            durationMinutes: 45,
            priceCents: 250000,
            currency: "INR",
        },
    ],
    // Next open's sample times: Wednesday to Friday after FIXTURE_DAY, IST.
    slots: [
        ["2026-10-14T05:30:00Z", "2026-10-14T06:15:00Z"],
        ["2026-10-14T09:30:00Z", "2026-10-14T10:15:00Z"],
        ["2026-10-15T04:30:00Z", "2026-10-15T05:15:00Z"],
        ["2026-10-16T06:30:00Z", "2026-10-16T07:15:00Z"],
        ["2026-10-16T10:00:00Z", "2026-10-16T10:45:00Z"],
    ].map(([startAt = "", endAt = ""]) => ({ startAt, endAt })),
    visit: {
        address: "Lane 6, Koregaon Park, Pune",
        phone: null,
        hours: week({
            TUE: ["10:00", "17:00"],
            WED: ["10:00", "17:00"],
            THU: ["10:00", "17:00"],
            FRI: ["10:00", "17:00"],
            SAT: ["10:00", "17:00"],
        }),
    },
    posts: [
        {
            title: "Rice is not the enemy, but the plate is",
            slug: "rice-is-not-the-enemy",
            excerpt:
                "What actually changes blood sugar in an Indian meal, and why swapping rice for something else is usually the least effective place to start.",
            publishedAt: on("2026-09-18"),
        },
        {
            title: "What a food diary is for",
            slug: "what-a-food-diary-is-for",
            excerpt:
                "It is not surveillance and it is not a test. A week of honest notes tells us more than any single blood test.",
            publishedAt: on("2026-08-02"),
        },
        {
            title: "On being told to lose weight",
            slug: "on-being-told-to-lose-weight",
            excerpt:
                "Why I ask what you want to be able to do, rather than what you want to weigh.",
            publishedAt: on("2026-06-11"),
        },
    ],
    footer: DIETICIAN_GALLERY_SAMPLE.footer,
};

// ---------------------------------------------------------------------------
// Blogs (Blogs.spec.md)
// ---------------------------------------------------------------------------

const blogs: TemplateFixture = {
    context: { tagline: "Writing about design practice, mostly" },
    posts: [
        {
            title: "What I got wrong about running a studio",
            slug: "what-i-got-wrong",
            excerpt:
                "Four years in, the things I was most certain about at the start have turned out to be the expensive ones.",
            publishedAt: on("2026-04-02"),
        },
        {
            title: "Charging for the thinking, not the hours",
            slug: "charging-for-the-thinking",
            excerpt:
                "A fixed price forces both sides to agree what the work is before it starts, which is uncomfortable exactly once.",
            publishedAt: on("2026-03-12"),
        },
        {
            title: "A studio of one is still a studio",
            slug: "a-studio-of-one",
            excerpt:
                "On the difference between working alone and being a freelancer, and why the distinction is worth defending to clients.",
            publishedAt: on("2026-02-28"),
        },
        {
            title: "The client who taught me to write briefs",
            slug: "the-client-who-taught-me",
            excerpt:
                "She sent back my proposal with three questions. I have asked every client those questions since.",
            publishedAt: on("2026-02-14"),
        },
        ...(
            [
                ["2026-01-31", "On working slowly in a fast trade"],
                ["2026-01-17", "Notes on saying no without giving a reason"],
                ["2026-01-04", "What I read in 2025"],
                [
                    "2025-12-19",
                    "Designing software people can actually describe",
                ],
                ["2025-11-02", "Notes on boring interfaces"],
                ["2025-08-18", "When navigation becomes architecture"],
                ["2025-05-27", "The brief is the deliverable"],
            ] as const
        ).map(([date, title]) => ({
            title,
            slug: title.toLowerCase().replace(/\W+/g, "-"),
            excerpt: null,
            publishedAt: on(date),
        })),
    ],
    footer: BLOGS_GALLERY_SAMPLE.footer,
};

// ---------------------------------------------------------------------------
// Studio, the gallery's "Portfolio" — "Studio Neue" (Studio.spec.md)
// ---------------------------------------------------------------------------

const studio: TemplateFixture = {
    footer: STUDIO_GALLERY_SAMPLE.footer,
};

// ---------------------------------------------------------------------------
// Developer — "Kiran Menon" (Developer.spec.md)
// ---------------------------------------------------------------------------

const developer: TemplateFixture = {
    footer: DEVELOPER_GALLERY_SAMPLE.footer,
};

// ---------------------------------------------------------------------------
// Salon — "Kesar Salon" (Salon.spec.md, U11)
// ---------------------------------------------------------------------------

/** The day the captures show: a Monday, fixed, so every capture matches. */
const SAMPLE_DAY = FIXTURE_DAY;

/** One free appointment time today, as the public today read sends it. */
function freeAt(
    serviceId: string,
    serviceName: string,
    durationMinutes: number,
    time: string,
    staffName: string,
): PublicTodayItem {
    return {
        kind: "one",
        serviceId,
        serviceName,
        durationMinutes,
        startAt: istInstant(SAMPLE_DAY, time),
        date: SAMPLE_DAY,
        time,
        staffName,
        placesLeft: null,
    };
}

const SALON_HOURS = week({
    TUE: ["10:00", "20:00"],
    WED: ["10:00", "20:00"],
    THU: ["10:00", "20:00"],
    FRI: ["10:00", "20:00"],
    SAT: ["09:00", "21:00"],
    SUN: ["10:00", "18:00"],
});

const salon: TemplateFixture = {
    context: {
        serviceIds: [
            "salon-cut-blow-dry",
            "salon-mens-cut",
            "salon-root-touch-up",
            "salon-global-colour",
            "salon-keratin",
            "salon-bridal-trial",
        ],
    },
    services: [
        {
            id: "salon-cut-blow-dry",
            name: "Haircut and blow-dry",
            description:
                "Wash, cut and finish, with a word on what to ask for next time.",
            durationMinutes: 60,
            priceCents: 120000,
            currency: "INR",
        },
        {
            id: "salon-mens-cut",
            name: "Men's cut",
            description: "Scissor or clipper, with a neck shave.",
            durationMinutes: 30,
            priceCents: 50000,
            currency: "INR",
        },
        {
            id: "salon-root-touch-up",
            name: "Root touch-up",
            description: "Up to two inches of regrowth, one colour.",
            durationMinutes: 75,
            priceCents: 180000,
            currency: "INR",
        },
        {
            id: "salon-global-colour",
            name: "Global colour",
            description: "One colour, roots to ends, shoulder length.",
            durationMinutes: 120,
            priceCents: 380000,
            currency: "INR",
        },
        {
            id: "salon-keratin",
            name: "Keratin smoothing",
            description:
                "For frizz that will not sit down. Lasts about three months.",
            durationMinutes: 150,
            priceCents: 650000,
            currency: "INR",
        },
        {
            id: "salon-bridal-trial",
            name: "Bridal trial",
            description: "Hair and make-up, tried once before the day.",
            durationMinutes: 90,
            priceCents: 250000,
            currency: "INR",
        },
    ],
    today: {
        timezone: FIXTURE_TIME_ZONE,
        date: SAMPLE_DAY,
        appointments: true,
        classes: false,
        items: [
            freeAt(
                "salon-cut-blow-dry",
                "Haircut and blow-dry",
                60,
                "11:30",
                "Meher",
            ),
            freeAt("salon-mens-cut", "Men's cut", 30, "12:00", "Rohit"),
            freeAt(
                "salon-root-touch-up",
                "Root touch-up",
                75,
                "14:15",
                "Meher",
            ),
            freeAt("salon-bridal-trial", "Bridal trial", 90, "16:00", "Tanvi"),
            freeAt("salon-mens-cut", "Men's cut", 30, "18:30", "Rohit"),
        ],
        hours: SALON_HOURS,
        closedDates: [],
    },
    visit: {
        address: "22 Linking Road\nKhar West\nMumbai 400052",
        phone: null,
        hours: SALON_HOURS,
    },
    footer: SALON_GALLERY_SAMPLE.footer,
};

// ---------------------------------------------------------------------------
// Clinic — "Kavi Dental" (Clinic.spec.md, U11; the seeded showcase's data)
// ---------------------------------------------------------------------------

const CLINIC_HOURS = week({
    MON: ["09:00", "19:00"],
    TUE: ["09:00", "19:00"],
    WED: ["09:00", "19:00"],
    THU: ["09:00", "19:00"],
    FRI: ["09:00", "19:00"],
    SAT: ["09:00", "19:00"],
    SUN: ["10:00", "13:00"],
});

const clinic: TemplateFixture = {
    context: {
        serviceIds: [
            "kavi-check-up",
            "kavi-root-canal",
            "kavi-whitening",
            "kavi-video",
            "kavi-review",
        ],
    },
    services: [
        {
            id: "kavi-check-up",
            name: "Check-up and clean",
            description:
                "A look, a clean and an explanation, with a written plan and price before any treatment.",
            durationMinutes: 30,
            priceCents: 120000,
            currency: "INR",
        },
        {
            id: "kavi-root-canal",
            name: "Root canal treatment",
            description: "Usually three visits, priced for all of them.",
            durationMinutes: 60,
            priceCents: 1200000,
            currency: "INR",
        },
        {
            id: "kavi-whitening",
            name: "Teeth whitening",
            description:
                "Two visits. Some sensitivity for a day or two afterwards.",
            durationMinutes: 45,
            priceCents: 850000,
            currency: "INR",
        },
        {
            id: "kavi-video",
            name: "Video consultation",
            description: "Talk it through with a dentist first, by video.",
            durationMinutes: 20,
            priceCents: 60000,
            currency: "INR",
        },
        {
            id: "kavi-review",
            name: "Follow-up review",
            description:
                "A short visit after treatment to see how it is healing.",
            durationMinutes: 20,
            priceCents: 50000,
            currency: "INR",
        },
    ],
    today: {
        timezone: FIXTURE_TIME_ZONE,
        date: SAMPLE_DAY,
        appointments: true,
        classes: false,
        items: [
            freeAt(
                "kavi-check-up",
                "Check-up and clean",
                30,
                "10:30",
                "Dr. Meenakshi Rao",
            ),
            freeAt(
                "kavi-video",
                "Video consultation",
                20,
                "12:20",
                "Dr. Arun Pillai",
            ),
            freeAt(
                "kavi-check-up",
                "Check-up and clean",
                30,
                "16:30",
                "Dr. Meenakshi Rao",
            ),
            freeAt(
                "kavi-review",
                "Follow-up review",
                20,
                "17:40",
                "Dr. Meenakshi Rao",
            ),
        ],
        hours: CLINIC_HOURS,
        closedDates: [],
    },
    visit: {
        address: "12th Main, Indiranagar\nBengaluru 560038",
        phone: null,
        hours: CLINIC_HOURS,
    },
    footer: CLINIC_GALLERY_SAMPLE.footer,
};

/** By template id. A gallery template with no entry renders with none. */
// ---------------------------------------------------------------------------
// Prana Yoga — the looks' boards' studio (VA01, VD01, VB01; DEC-182)
// ---------------------------------------------------------------------------

/** The day after the render's day, for the boards' "today and tomorrow". */
const NEXT_DAY = "2026-10-14";

/** The boards' classes and services, in their order (VD01's list). */
const PRANA_CLASSES: [
    id: string,
    name: string,
    line: string,
    minutes: number,
    rupees: number,
][] = [
    [
        "prana-hatha",
        "Hatha yoga",
        "Slow, held poses and long breaths. Good for a first class.",
        60,
        600,
    ],
    [
        "prana-vinyasa",
        "Vinyasa flow",
        "Poses linked by breath, at a steady pace. You’ll be warm.",
        60,
        700,
    ],
    [
        "prana-foundations",
        "Foundations",
        "The basic poses taken apart, with time for questions.",
        75,
        800,
    ],
    [
        "prana-pranayama",
        "Pranayama",
        "Seated breathing practice. No mat work.",
        45,
        350,
    ],
    [
        "prana-online",
        "Live online",
        "The 7 am Hatha class, streamed to your room.",
        60,
        400,
    ],
    [
        "prana-private",
        "Private session",
        "One teacher, your body, your goals.",
        60,
        2500,
    ],
    [
        "prana-intro",
        "Free intro class",
        "Meet the studio and a teacher before you buy anything.",
        30,
        0,
    ],
];

/** One class on the boards' week: name, teacher, places left of 16. */
function pranaSession(
    date: string,
    time: string,
    id: string,
    teacher: string,
    placesLeft: number,
): TimetableSession {
    const [, name, , minutes, rupees] =
        PRANA_CLASSES.find((c) => c[0] === id) ?? PRANA_CLASSES[0];
    return {
        serviceId: id,
        serviceName: name,
        durationMinutes: minutes,
        startAt: istInstant(date, time),
        date,
        time,
        staffName: teacher,
        placesLeft,
        capacity: 16,
        priceCents: rupees * 100,
        currency: "INR",
    };
}

/** VD01 and VA01: weekdays 6 am to 8:30 pm, Saturday mornings. */
const PRANA_HOURS = week({
    MON: ["06:00", "20:30"],
    TUE: ["06:00", "20:30"],
    WED: ["06:00", "20:30"],
    THU: ["06:00", "20:30"],
    FRI: ["06:00", "20:30"],
    SAT: ["07:00", "13:00"],
});

/** VB01's "Next open": today and tomorrow, the Foundations full. */
const PRANA_WEEK: TimetableSession[] = [
    pranaSession(FIXTURE_DAY, "18:00", "prana-vinyasa", "Kabir", 3),
    pranaSession(FIXTURE_DAY, "19:30", "prana-online", "Ananya", 12),
    pranaSession(NEXT_DAY, "06:00", "prana-pranayama", "Ananya", 9),
    pranaSession(NEXT_DAY, "07:00", "prana-hatha", "Meera", 7),
    pranaSession(NEXT_DAY, "18:00", "prana-foundations", "Meera", 0),
];

const prana: TemplateFixture = {
    context: { serviceIds: PRANA_CLASSES.map(([id]) => id) },
    services: PRANA_CLASSES.map(([id, name, description, minutes, rupees]) => ({
        id,
        name,
        description,
        durationMinutes: minutes,
        priceCents: rupees * 100,
        currency: "INR",
    })),
    // VD01's next free: "Vinyasa flow with Kabir · today 6 pm · 4 places left".
    today: {
        timezone: FIXTURE_TIME_ZONE,
        date: FIXTURE_DAY,
        appointments: true,
        classes: true,
        items: [
            {
                kind: "class",
                serviceId: "prana-vinyasa",
                serviceName: "Vinyasa flow",
                durationMinutes: 60,
                startAt: istInstant(FIXTURE_DAY, "18:00"),
                date: FIXTURE_DAY,
                time: "18:00",
                staffName: "Kabir",
                placesLeft: 4,
            },
        ],
        hours: PRANA_HOURS,
        closedDates: [],
    },
    timetable: {
        timezone: FIXTURE_TIME_ZONE,
        days: [FIXTURE_DAY, NEXT_DAY],
        sessions: PRANA_WEEK,
    },
    plans: [
        {
            id: "prana-unlimited",
            name: "Unlimited monthly",
            description:
                "Every class, studio and online. Pause for 2, 4 or 8 weeks when you travel.",
            price: "4500.00",
            currency: "INR",
            interval: "MONTH",
            mostChosen: false,
        },
    ],
    packs: [
        {
            id: "prana-ten",
            name: "10-class pack",
            description: "Any class, at the studio or live online.",
            credits: 10,
            validityDays: 90,
            price: "5500.00",
            currency: "INR",
            kind: "CLASSES",
            singlePrice: null,
        },
    ],
    visit: {
        address: PRANA_GALLERY_SAMPLE.address,
        phone: null,
        hours: PRANA_HOURS,
    },
    footer: PRANA_GALLERY_SAMPLE.footer,
};

/** The placeholder a sample's phone is: masked, never a number that rings. */
// No country code: the page says a number as the business wrote it, and
// `check:domains` counts India-only formats in code.
export const SAMPLE_PHONE = "98XXX XXXXX";

/**
 * A gym look's sample with its contact details, as its board draws them
 * in the header's menu, the footer, Visit and the closing call: the
 * masked phone, WhatsApp, an example.com email, Instagram and YouTube,
 * and the place its Visit section reads, with its hours.
 */
function withContact(
    fixture: TemplateFixture,
    /** The class the board tags as in the sample member's membership. */
    memberClass: string,
    /** The moment it is drawn at, where its board's is not the others'. */
    now: string = LOOK_NOW,
): TemplateFixture {
    const visit = fixture.visit;
    // The sample member (a signed-in render, as the boards draw one): on
    // the plan the business raises, which pays for that class and takes
    // them into every batch.
    const plan = fixture.plans?.find((p) => p.highlighted === true);
    const membership = {
        kind: "MEMBERSHIP" as const,
        id: "sample-membership",
        name: plan?.name ?? "Membership",
        left: null,
        allowance: null,
        resetsOn: "2027-01-01",
    };
    return {
        ...fixture,
        visit: visit ? { ...visit, phone: SAMPLE_PHONE } : visit,
        now,
        member: {
            paid: { [memberClass]: "MEMBERSHIP" },
            batches: {
                batches: (fixture.batches?.batches ?? []).map((b) => ({
                    batchId: b.id,
                    pays: [membership],
                    joined: null,
                    position: null,
                })),
                ended: null,
                plans: [],
            },
        },
        contact: {
            phone: SAMPLE_PHONE,
            email: fixture.context?.contactEmail ?? "hello@example.com",
            address: null,
            places: visit?.address
                ? [{ name: null, address: visit.address, hours: visit.hours }]
                : [],
            social: [
                { network: "whatsapp", url: "https://wa.me/919800000000" },
                {
                    network: "instagram",
                    url: "https://www.instagram.com/example",
                },
                { network: "youtube", url: "https://www.youtube.com/@example" },
            ],
            timeZone: FIXTURE_TIME_ZONE,
        },
    };
}

export const TEMPLATE_FIXTURES: Readonly<
    Partial<Record<string, TemplateFixture>>
> = {
    bakery,
    ceramics,
    gym,
    ironworks: withContact(ironworks, "ironworks-powerlifting-squad"),
    ring: withContact(ring, "ring-boxing-fundamentals"),
    flow: withContact(flow, "flow-hatha"),
    pulse: withContact(pulse, "pulse-zumba-morning"),
    // Club opens at 5:30 and its board's next class is the 06:00: 5:45.
    club: withContact(
        club,
        "club-mobility-and-breath",
        `${LOOK_DAY}T00:15:00.000Z`,
    ),
    dietician,
    blogs,
    studio,
    developer,
    salon,
    clinic,
    prana,
};

// ---------------------------------------------------------------------------
// Complete (layout library U11): each profile's sample business
// ---------------------------------------------------------------------------

/** Every profile's place keeps these hours: open at FIXTURE_NOW, shut Mondays. */
const COMPLETE_HOURS = week({
    TUE: ["09:00", "19:00"],
    WED: ["09:00", "19:00"],
    THU: ["09:00", "19:00"],
    FRI: ["09:00", "19:00"],
    SAT: ["09:00", "19:00"],
    SUN: ["10:00", "14:00"],
});

/** Where each class falls in the week from FIXTURE_DAY: [day, time]. */
const COMPLETE_CLASS_TIMES: [day: number, time: string][][] = [
    [
        [0, "18:30"],
        [4, "10:00"],
    ],
    [
        [1, "07:30"],
        [3, "18:30"],
    ],
    [
        [2, "17:00"],
        [5, "10:30"],
    ],
];

/** Next open's sample times: Wednesday to Friday after FIXTURE_DAY, IST. */
const COMPLETE_SLOT_TIMES: [day: string, time: string][] = [
    ["2026-10-14", "11:00"],
    ["2026-10-14", "16:30"],
    ["2026-10-15", "10:00"],
    ["2026-10-16", "12:00"],
    ["2026-10-16", "17:30"],
];

/** A post's day: one a fortnight back from FIXTURE_DAY. */
const COMPLETE_POST_DAYS = ["2026-10-06", "2026-09-22", "2026-09-08"];

/** Rupees as the API's decimal string. */
const rupees = (n: number) => `${n}.00`;

const slug = (text: string) =>
    text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

/**
 * A Complete profile's sample business as its bound blocks read it: its
 * services (the ids `completeProfileContext` names), products, a week of
 * classes, plans, packs, posts and its place, from the profile's own
 * `sample.bound`. A preview's only, as every fixture here is.
 */
export function completeFixture(profile: CompleteProfile): TemplateFixture {
    const { bound, footer } = profile.sample;
    const services: PublicService[] = bound.services.map((s, i) => ({
        id: `sample-service-${i + 1}`,
        name: s.name,
        description: s.description,
        durationMinutes: s.minutes,
        priceCents: s.rupees * 100,
        currency: "INR",
    }));
    const sessions: TimetableSession[] = bound.classes.flatMap((c, i) =>
        (COMPLETE_CLASS_TIMES[i % COMPLETE_CLASS_TIMES.length] ?? []).map(
            ([day, time]) => {
                const date = GYM_WEEK[day] ?? FIXTURE_DAY;
                return {
                    serviceId: `sample-class-${i + 1}`,
                    serviceName: c.name,
                    durationMinutes: c.minutes,
                    startAt: istInstant(date, time),
                    date,
                    time,
                    staffName: c.teacher,
                    // The first class of the week nearly full, the rest not.
                    placesLeft: day === 0 ? 2 : 6,
                    capacity: 8,
                };
            },
        ),
    );
    sessions.sort((a, b) => a.startAt.localeCompare(b.startAt));
    const minutes = services[0]?.durationMinutes ?? 60;
    return {
        services,
        slots:
            services.length > 0
                ? COMPLETE_SLOT_TIMES.map(([date, time]) => {
                      const startAt = istInstant(date, time);
                      const end = new Date(startAt);
                      end.setUTCMinutes(end.getUTCMinutes() + minutes);
                      return { startAt, endAt: end.toISOString() };
                  })
                : undefined,
        timetable:
            sessions.length > 0
                ? { timezone: FIXTURE_TIME_ZONE, days: GYM_WEEK, sessions }
                : undefined,
        products:
            bound.products.length > 0
                ? bound.products.map((p) => ({
                      slug: slug(p.name),
                      name: p.name,
                      price: rupees(p.rupees),
                      blurb: p.blurb,
                      brief: p.brief,
                  }))
                : undefined,
        plans:
            bound.plans.length > 0
                ? bound.plans.map((p, i) => ({
                      id: `sample-plan-${i + 1}`,
                      name: p.name,
                      description: p.description,
                      price: rupees(p.rupees),
                      currency: "INR",
                      interval: "MONTH",
                      mostChosen: i === 0 && bound.plans.length > 1,
                  }))
                : undefined,
        packs:
            bound.packs.length > 0
                ? bound.packs.map((p, i) => ({
                      id: `sample-pack-${i + 1}`,
                      name: p.name,
                      description: p.description,
                      credits: p.credits,
                      validityDays: p.days,
                      price: rupees(p.rupees),
                      currency: "INR",
                      kind: p.kind,
                      singlePrice: null,
                  }))
                : undefined,
        posts: bound.posts.map((p, i) => ({
            title: p.title,
            slug: slug(p.title),
            excerpt: p.excerpt,
            publishedAt: on(COMPLETE_POST_DAYS[i] ?? FIXTURE_DAY),
        })),
        visit: { address: bound.address, phone: null, hours: COMPLETE_HOURS },
        footer,
    };
}

// ---------------------------------------------------------------------------
// The starter (DEC-141): three businesses, one template
// ---------------------------------------------------------------------------

/**
 * A business the starter is drawn for. The starter is not a gallery
 * template (it has no one sample: it is every business's first site), so
 * its renders are named for the business instead: `starter` is one with
 * nothing switched on, `starter-shop` one that sells, `starter-salon` one
 * that takes bookings.
 *
 *     /template-renders/starter/stone
 *     /template-renders/starter-shop/harbour
 *     /template-renders/starter-salon/clay/about
 *
 * The context is what the API would build for such a business
 * (`buildTemplateContext`): its modules, its services, and the line
 * composed from its own names. Nothing here is the owner's writing, because
 * the point of the starter is what a site looks like before there is any.
 * Not in `/template-renders`' index: the capture script shoots the gallery.
 */
export interface StarterSample {
    name: string;
    context: Omit<TemplateContext, "organizationName">;
    fixture: TemplateFixture;
}

const STARTER_SALON_HOURS = week({
    TUE: ["10:00", "20:00"],
    WED: ["10:00", "20:00"],
    THU: ["10:00", "20:00"],
    FRI: ["10:00", "20:00"],
    SAT: ["09:00", "21:00"],
    SUN: ["10:00", "18:00"],
});

/** A business that has only just signed up: a name, and nothing else. */
const starterPlain: StarterSample = {
    name: "Verma & Rao",
    context: { modules: ["WEBSITE"], serviceIds: [], sells: false },
    fixture: {},
};

/** A shop that delivers: Commerce on, products in three categories. */
const starterShop: StarterSample = {
    name: "Hill Road Pantry",
    context: {
        description: "Pickles, Preserves and Spice blends in Pune",
        contactEmail: "hillroadpantry@example.com",
        modules: ["WEBSITE", "COMMERCE"],
        serviceIds: [],
        sells: true,
        area: "Pune",
    },
    fixture: {
        products: [
            {
                slug: "mango-pickle",
                name: "Raw mango pickle",
                price: "280.00",
                blurb: "Cold-pressed mustard oil, sun-cured for three weeks.",
                brief: "A glass jar of mango pickle, lid off, on a steel plate",
            },
            {
                slug: "lime-pickle",
                name: "Sweet lime pickle",
                price: "260.00",
                blurb: "Jaggery and whole spices. No oil.",
                brief: "A spoon lifting dark lime pickle from an open jar",
            },
            {
                slug: "strawberry-preserve",
                name: "Strawberry preserve",
                price: "340.00",
                blurb: "Mahabaleshwar berries, half the usual sugar.",
                brief: "A jar of red preserve beside a cut strawberry",
            },
            {
                slug: "orange-marmalade",
                name: "Orange marmalade",
                price: "320.00",
                blurb: "Nagpur oranges, thick cut.",
                brief: "Marmalade on buttered toast, the jar behind it",
            },
            {
                slug: "garam-masala",
                name: "Garam masala",
                price: "180.00",
                blurb: "Ground in small lots, every fortnight.",
                brief: "A steel bowl of dark ground spice, whole spices around it",
            },
            {
                slug: "sambar-powder",
                name: "Sambar powder",
                price: "160.00",
                blurb: null,
                brief: "A paper pouch of red-brown powder, folded top",
                soldOut: true,
            },
        ],
    },
};

/** A salon: Bookings on, three services, a place with a week of hours. */
const starterSalon: StarterSample = {
    name: "Meher Hair Studio",
    context: {
        description: "Haircut, Colour and Bridal styling in Bengaluru",
        contactEmail: "meherhairstudio@example.com",
        modules: ["WEBSITE", "CRM", "APPOINTMENTS"],
        serviceIds: ["starter-cut", "starter-colour", "starter-bridal"],
        sells: false,
        area: "Bengaluru",
        hasPlace: true,
        hasHours: true,
    },
    fixture: {
        services: [
            {
                id: "starter-cut",
                name: "Haircut",
                description: "Wash, cut and blow-dry.",
                durationMinutes: 45,
                priceCents: 80000,
                currency: "INR",
            },
            {
                id: "starter-colour",
                name: "Colour",
                description: "Root touch-up or full colour, priced on the day.",
                durationMinutes: 120,
                priceCents: 350000,
                currency: "INR",
            },
            {
                id: "starter-bridal",
                name: "Bridal styling",
                description: null,
                durationMinutes: 180,
                priceCents: null,
                currency: null,
            },
        ],
        today: {
            timezone: FIXTURE_TIME_ZONE,
            date: SAMPLE_DAY,
            appointments: true,
            classes: false,
            items: [
                freeAt("starter-cut", "Haircut", 45, "11:15", "Meher"),
                freeAt("starter-colour", "Colour", 120, "13:00", "Meher"),
                freeAt("starter-cut", "Haircut", 45, "17:30", "Rohit"),
            ],
            hours: STARTER_SALON_HOURS,
            closedDates: [],
        },
        visit: {
            address: "2nd Cross, Indiranagar\nBengaluru 560038",
            phone: null,
            hours: STARTER_SALON_HOURS,
            closedDates: [],
        },
    },
};

/** By render id. See {@link StarterSample}. */
export const STARTER_SAMPLES: Readonly<Partial<Record<string, StarterSample>>> =
    {
        starter: starterPlain,
        "starter-shop": starterShop,
        "starter-salon": starterSalon,
    };

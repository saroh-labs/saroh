import type { SiteLookId } from "@saroh/block-contract";

/**
 * What differs between the gym looks that draw their boards with the same
 * section components (DEC-317; DEC-195: one component, not a copy a look):
 * the prefix of their class names, each look's own sheet behind it, how a
 * section is marked, and the look's own WORDS, as its board says them.
 * Sharing never moves a look off its board: a fixed phrase is a row of
 * `words`, and a section whose structure is the board's own is the look's
 * own component (`LookOwn`, `looks/ironworks/index.tsx`; `looks/pieces.ts`
 * for the plans, packs and batches).
 *
 * A plain module. The client half (`kit-scope.tsx`) takes the look's id
 * and reads its row here, so the words can be functions.
 */
export interface LookWords {
    /** A coach named on a class: "Coach Vikram", "With Meera", "Kabir". */
    coach: (name: string) => string;
    /** A clock time from "06:30": "6:30 am", "06:30". */
    clock: (time: string) => string;
    /** Places on a class; null to keep the timetable's own words. */
    places: ((left: number) => string) | null;
    /** Places in a batch; null to keep the batches' own words. */
    batchPlaces: ((left: number) => string) | null;
    /** A batch's days (0 is Sunday): "Mon · Wed · Fri"; null: the batches' own. */
    days: ((days: readonly number[]) => string) | null;
    /** The first day tab when it is today; null: its weekday. */
    today: string | null;
    /** A word before the class filter ("Show"); null: none. */
    filterLabel: string | null;
    allClasses: string;
    full: string;
    waitLine: string;
    waitLinePhone: string;
    bookOne: string;
    packsLine: string;
    mostChosen: string;
    /** Over a plan that is not the most chosen; null: nothing. */
    planLabel: string | null;
    nextClass: string;
    nextClassBook: string;
    hoursCaption: string;
    todayMark: string;
    directions: string;
    whatsapp: string;
    call: (phone: string) => string;
    openMap: string;
    askWhatsapp: string;
    coachesBook: string;
    coachesSee: string;
    seeClasses: string;
    stillWondering: string;
    askUs: string;
    /** The first class's tick list, the members', the questions' labels. */
    questionsLabel: string | null;
}

/** "06:30" as "6:30 am". */
export function clock12(time: string): string {
    const [h = 0, m = 0] = time.split(":").map(Number) as [number?, number?];
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** Ironworks' words, the pilot's: a look says its own over these. */
export const WORDS: LookWords = {
    coach: (name) => `Coach ${name}`,
    clock: clock12,
    places: null,
    batchPlaces: null,
    days: null,
    today: null,
    filterLabel: null,
    allClasses: "All",
    full: "Full",
    waitLine: "We message you if a place opens.",
    waitLinePhone: "Full · We message you if a place opens.",
    bookOne: "Or book one session",
    packsLine: "No membership needed.",
    mostChosen: "Most members pick this",
    planLabel: "Membership",
    nextClass: "Next class",
    nextClassBook: "Next class · Book",
    hoursCaption: "Opening hours",
    todayMark: " · Today",
    directions: "Get directions",
    whatsapp: "WhatsApp us",
    call: (phone) => `Call ${phone}`,
    openMap: "Tap to open the map",
    askWhatsapp: "Ask us on WhatsApp",
    coachesBook: "Book a class",
    coachesSee: "See their classes",
    seeClasses: "See classes",
    stillWondering: "Still wondering?",
    askUs: "Ask us",
    questionsLabel: null,
};

export interface LookKit {
    p: string;
    words: LookWords;
    rounds?: boolean;
    /** The marker is the section's own label alone; none without one. */
    labelOnly?: boolean;
    /** The strip of classes runs off the screen's edge, said over. */
    stripRuns?: boolean;
    /** A section opens on its own small label, when it has one. */
    labels?: boolean;
    /** That label is a plain line, no rule beside it (Pulse's). */
    labelPlain?: boolean;
}

/** Ironworks', the pilot: the names the components are written in. */
export const IRON: LookKit = { p: "iw", words: WORDS };

/** The looks that draw their own sections; a new one is a row here. */
export const LOOK_KITS: Partial<Record<SiteLookId, LookKit>> = {
    ironworks: IRON,
    ring: { p: "rg", words: WORDS, rounds: true, stripRuns: true },
    // Flow: a section's marker is its own small label, or nothing.
    flow: { p: "fl", words: WORDS, rounds: true, labelOnly: true },
    club: { p: "cl", words: WORDS, labels: true },
    pulse: {
        p: "pz",
        words: WORDS,
        labels: true,
        labelPlain: true,
        stripRuns: true,
    },
};

/** The pilot's class names (`iw`, `iw-head`) under the look's own prefix. */
export function cx(kit: LookKit, classes: string): string {
    return kit.p === IRON.p ? classes : classes.replace(/\biw\b/g, kit.p);
}

/**
 * A gym look's fixed phrases (DEC-317): what a section says that the
 * merchant did not write. Each look says its board's own
 * (`<look>/words.ts`) over the pilot's rows here; a phrase a board needs
 * and this lacks is a new row, with the pilot's wording as its default.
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

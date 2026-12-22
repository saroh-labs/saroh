import type { ClassLevel } from "../lib/timetable-read";
import { paidWithWords } from "../lib/timetable-read";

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
    /** A class's length and level in its row; null: "Beginner · 60 min". */
    classMeta: ((minutes: number, level: ClassLevel | null) => string) | null;
    /** A coach named on a batch ("With Meera"); null: as on a class. */
    batchCoach: ((name: string) => string) | null;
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
    /** Under a pack's name; null (or nothing said): how long it lasts. */
    packUnder:
        ((pack: { description?: string | null }) => string | null) | null;
    /** A pack's button where it is bought on the page. */
    packBuy: string;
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
    /** The business's name on the map's pin: all of it, or the look's mark of it. */
    mapName: (name: string) => string;
    askWhatsapp: string;
    coachesBook: string;
    coachesSee: string;
    seeClasses: string;
    stillWondering: string;
    askUs: string;
    /** On a class a signed-in member's membership or pack pays for. */
    paidWith: (kind: "MEMBERSHIP" | "PACK") => string;
    /** A batch's Join for a member whose membership includes it. */
    joinIncluded: string;
    /** The first class's tick list, the members', the questions' labels. */
    questionsLabel: string | null;
    /** The phone's bar (`bar.tsx`): its label, the next class, its button. */
    barLabel: string;
    /** The label with the class's time in it ("Next class · 7 pm"); null: `barLabel`. */
    barLabelAt: ((time: string) => string) | null;
    barLine: (name: string, time: string, placesLeft: number | null) => string;
    barAction: string;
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
    classMeta: null,
    batchCoach: null,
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
    packUnder: null,
    packBuy: "Buy pack",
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
    mapName: (name) => name,
    askWhatsapp: "Ask us on WhatsApp",
    coachesBook: "Book a class",
    coachesSee: "See their classes",
    seeClasses: "See classes",
    stillWondering: "Still wondering?",
    askUs: "Ask us",
    paidWith: paidWithWords,
    joinIncluded: "Join with my membership",
    questionsLabel: null,
    barLabel: "Next class",
    barLabelAt: null,
    barLine: (name, time, left) =>
        [name, clock12(time), left === null ? null : `${left} left`]
            .filter(Boolean)
            .join(" · "),
    barAction: "Book",
};

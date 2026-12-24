import { daysText } from "../../batches/model";
import type { ClassLevel } from "../../lib/timetable-read";
import type { LookWords } from "../words";
import { clock12, WORDS } from "../words";

const LEVEL: Record<ClassLevel, string> = {
    BEGINNER: "Beginners welcome",
    INTERMEDIATE: "Some experience",
    ADVANCED: "Advanced",
    ALL_LEVELS: "All levels",
};

/**
 * Flow's words, as its board says them (`FD-VT-Flow-*.dc.html`):
 * each row here is said over the pilot's (`WORDS`, `../words.ts`).
 */
export const FLOW_WORDS: LookWords = {
    ...WORDS,
    // A member's class, as the board tags it.
    paidWith: (kind) =>
        kind === "PACK" ? "1 pack class" : "Included in your membership",
    // How long, then who it suits, in the board's words.
    classMeta: (minutes, level) =>
        [`${minutes} min`, level ? LEVEL[level] : null]
            .filter(Boolean)
            .join(" · "),
    // A class names its teacher alone; a batch says who it is with.
    coach: (name) => name,
    batchCoach: (name) => `With ${name}`,
    batchPlaces: (left) =>
        `${left} ${left === 1 ? "place" : "places"} in this batch`,
    // "Mon to Fri" for a run, else the days between dots: "Tue · Thu · Sat".
    days: (days) => daysText(days).replace(/, | and /g, " · "),
    today: "Today",
    filterLabel: "Show",
    bookOne: "Or book one class",
    packsLine: "Come when you can.",
    // What the pack is for, where the business says; else how long it lasts.
    packUnder: (pack) =>
        pack.description?.trim() ? pack.description.trim() : null,
    // The phone's bar: the offer, then the next class to book.
    barLabel: "First class free",
    barLine: (name, time) => `Next: ${name} ${clock12(time)}`,
};

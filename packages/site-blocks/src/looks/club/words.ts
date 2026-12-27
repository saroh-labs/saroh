import { daysText } from "../../batches/model";
import { LONG_DAYS } from "../../lib/timetable-read";
import type { LookWords } from "../words";
import { WORDS } from "../words";

/**
 * Club's words, as its board says them (`FD-VT-Club-*.dc.html`):
 * each row here is said over the pilot's (`WORDS`, `../words.ts`).
 */
export const CLUB_WORDS: LookWords = {
    ...WORDS,
    // A member's class, as the board tags it.
    paidWith: (kind) =>
        kind === "PACK" ? "1 pack class" : "Included in your membership",
    // A coach is named plainly.
    coach: (name) => name,
    // One day a week is said whole: "Sundays".
    days: (days) =>
        days.length === 1 ? `${LONG_DAYS[days[0]]}s` : daysText(days),
    batchPlaces: (left) =>
        `${left} ${left === 1 ? "place" : "places"} in this batch`,
    mostChosen: "Most chosen",
    packsLine: "Without a membership",
    packBuy: "Buy",
    // Visit's three ways in, said short.
    whatsapp: "WhatsApp",
    call: () => "Call",
    // The phone's bar: the first visit, and the next class on the clock.
    barLabel: "First visit free",
    barLine: (name, time) => `${name} ${time}`,
};

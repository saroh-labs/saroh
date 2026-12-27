import { daysText } from "../../batches/model";
import type { LookWords } from "../words";
import { clock12, WORDS } from "../words";

/**
 * Ring's words, as its board says them (`FD-VT-Ring-*.dc.html`):
 * each row here is said over the pilot's (`WORDS`, `../words.ts`).
 */
/** "19:00" as the board's bar says it: "7 pm", the minutes only when it has some. */
const shortClock = (time: string) => clock12(time).replace(":00", "");

export const RING_WORDS: LookWords = {
    ...WORDS,
    // A member's class, as the board tags it.
    paidWith: (kind) =>
        kind === "PACK" ? "1 pack class" : "Included in your membership",
    waitLine: "We message you when a place opens.",
    waitLinePhone: "Full · We message you when a place opens.",
    packsLine: "Drop in without a membership.",
    // The bar's label carries the time ("Next class · 7 pm"), its line the
    // class and its places.
    barLabelAt: (time) => `Next class · ${shortClock(time)}`,
    barLine: (name, _time, left) =>
        left === null ? name : `${name} · ${left} left`,
    // The pin says the name's mark, as the header does ("Southpaw").
    mapName: (name) => name.trim().split(/\s+/)[0] ?? name,
    // "Mon, Wed, Fri": the board lists three days with commas alone.
    days: (days) => {
        const said = daysText(days);
        return said.includes(",") ? said.replace(" and ", ", ") : said;
    },
};

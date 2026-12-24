import type { LookWords } from "../words";
import { WORDS } from "../words";

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Mon to Fri", "Mon, Wed, Fri", "Sat and Sun": a batch's days as the board's cards say them. */
function batchDays(days: readonly number[]): string {
    // Monday first.
    const d = Array.from(new Set(days)).sort(
        (a, b) => ((a + 6) % 7) - ((b + 6) % 7),
    );
    const names = d.map((x) => DAY[x] ?? "");
    const run = d.every(
        (x, i) => i === 0 || (x + 6) % 7 === (((d[i - 1] ?? 0) + 6) % 7) + 1,
    );
    if (run && d.length >= 3) return `${names[0]} to ${names.at(-1)}`;
    return d.length === 2 ? names.join(" and ") : names.join(", ");
}

/**
 * Ironworks' own words, as its board says them (`FD-VT-Ironworks-*.dc.html`),
 * over the rows every look starts from (`WORDS`, `../words.ts`).
 */
export const IRON_WORDS: LookWords = {
    ...WORDS,
    // A member's class, as the board tags it.
    paidWith: (kind) =>
        kind === "PACK" ? "1 pack class" : "Included in your membership",
    days: batchDays,
    // The map's pin names the mark alone: "Ironworks".
    mapName: (name) => name.trim().split(/\s+/)[0] ?? name,
};

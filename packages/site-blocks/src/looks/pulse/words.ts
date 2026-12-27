import type { LookWords } from "../words";
import { WORDS } from "../words";

/**
 * Pulse's words, as its board says them (`FD-VT-Pulse-*.dc.html`):
 * each row here is said over the pilot's (`WORDS`, `../words.ts`).
 */
export const PULSE_WORDS: LookWords = {
    ...WORDS,
    // A member's class, as the board tags it.
    paidWith: (kind) =>
        kind === "PACK" ? "1 pack class" : "Included in your membership",
    // The raised plan's tag, in the board's two words.
    mostChosen: "Most picked",
    // The phone's bar is the one button.
    barAction: "Book a class",
};

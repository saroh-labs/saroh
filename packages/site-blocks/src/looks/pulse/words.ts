import type { LookWords } from "../words";
import { WORDS } from "../words";

/**
 * Pulse's words, as its board says them (`FD-VT-Pulse-*.dc.html`):
 * each row here is said over the pilot's (`WORDS`, `../words.ts`).
 */
export const PULSE_WORDS: LookWords = {
    ...WORDS,
};

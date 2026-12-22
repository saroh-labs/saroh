import type { LookWords } from "../words";
import { WORDS } from "../words";

/**
 * Ring's words, as its board says them (`FD-VT-Ring-*.dc.html`):
 * each row here is said over the pilot's (`WORDS`, `../words.ts`).
 */
export const RING_WORDS: LookWords = {
    ...WORDS,
};

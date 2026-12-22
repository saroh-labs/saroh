import type { LookWords } from "../words";
import { WORDS } from "../words";

/**
 * Flow's words, as its board says them (`FD-VT-Flow-*.dc.html`):
 * each row here is said over the pilot's (`WORDS`, `../words.ts`).
 */
export const FLOW_WORDS: LookWords = {
    ...WORDS,
};

import type { SiteLookId } from "@saroh/block-contract";

import { CLUB_WORDS } from "./club/words";
import { FLOW_WORDS } from "./flow/words";
import { IRON_WORDS } from "./ironworks/words";
import { PULSE_WORDS } from "./pulse/words";
import { RING_WORDS } from "./ring/words";
import type { LookWords } from "./words";

export { clock12, WORDS } from "./words";
export type { LookWords } from "./words";

/**
 * What differs between the gym looks that draw their boards with the same
 * section components (DEC-317; DEC-195: one component, not a copy a look):
 * the prefix of their class names, each look's own sheet behind it, how a
 * section is marked, and the look's own WORDS, as its board says them.
 * Sharing never moves a look off its board: a fixed phrase is a row of
 * `words`, and a section whose structure is the board's own is the look's
 * own component (`LookOwn`, `looks/ironworks/index.tsx`; `looks/pieces.ts`
 * for the plans, packs and batches).
 *
 * The words' type and the pilot's rows are in `words.ts`; each look's own
 * in `<look>/words.ts`.
 *
 * A plain module. The client half (`kit-scope.tsx`) takes the look's id
 * and reads its row here, so the words can be functions.
 */
export interface LookKit {
    p: string;
    words: LookWords;
    rounds?: boolean;
    /** The marker is the section's own label alone; none without one. */
    labelOnly?: boolean;
    /** The strip of classes runs off the screen's edge, said over. */
    stripRuns?: boolean;
    /** A section opens on its own small label, when it has one. */
    labels?: boolean;
    /** That label is a plain line, no rule beside it (Pulse's). */
    labelPlain?: boolean;
}

/** Ironworks', the pilot: the names the components are written in. */
export const IRON: LookKit = { p: "iw", words: IRON_WORDS };

/** The looks that draw their own sections; a new one is a row here. */
export const LOOK_KITS: Partial<Record<SiteLookId, LookKit>> = {
    ironworks: IRON,
    ring: { p: "rg", words: RING_WORDS, rounds: true, stripRuns: true },
    // Flow: a section's marker is its own small label, or nothing.
    flow: { p: "fl", words: FLOW_WORDS, rounds: true, labelOnly: true },
    club: { p: "cl", words: CLUB_WORDS, labels: true },
    pulse: {
        p: "pz",
        words: PULSE_WORDS,
        labels: true,
        labelPlain: true,
        stripRuns: true,
    },
};

/** The pilot's class names (`iw`, `iw-head`) under the look's own prefix. */
export function cx(kit: LookKit, classes: string): string {
    return kit.p === IRON.p ? classes : classes.replace(/\biw\b/g, kit.p);
}

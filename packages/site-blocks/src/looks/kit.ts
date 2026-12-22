import type { SiteLookId } from "@saroh/block-contract";

/**
 * What differs between the gym looks that draw their boards with the same
 * section components (DEC-317; DEC-195: one component, not a copy a look):
 * the prefix of their class names, each look's own sheet behind it, and
 * whether a section opens on a round marker (Ring's "Round 01").
 * Plain data in a plain module, so a server component reads it and hands
 * it to `KitScope` (`kit-scope.tsx`, the client half).
 */
export interface LookKit {
    p: string;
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
export const IRON: LookKit = { p: "iw" };

/** The looks that draw their own sections; a new one is a row here. */
export const LOOK_KITS: Partial<Record<SiteLookId, LookKit>> = {
    ironworks: IRON,
    ring: { p: "rg", rounds: true, stripRuns: true },
    // Flow: a section's marker is its own small label, or nothing.
    flow: { p: "fl", rounds: true, labelOnly: true },
    club: { p: "cl", labels: true },
    pulse: { p: "pz", labels: true, labelPlain: true, stripRuns: true },
};

/** The pilot's class names (`iw`, `iw-head`) under the look's own prefix. */
export function cx(kit: LookKit, classes: string): string {
    return kit.p === IRON.p ? classes : classes.replace(/\biw\b/g, kit.p);
}

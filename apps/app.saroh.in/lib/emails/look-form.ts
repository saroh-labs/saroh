import type { EmailLook } from "@saroh/email-blocks";
import { contrast, textOn, WHITE } from "@saroh/email-blocks";

import { count } from "@/lib/format/plural";

import type { LookState } from "./queries";

/**
 * The Look page's rules (EMM4, ADR-012): which look it starts from, what
 * changed, and whether button words read on the chosen colour.
 */

/** The swatches offered under "Pick a colour for emails". */
export const EMAIL_SWATCHES = [
    "#8A3324",
    "#2F5D4A",
    "#28497A",
    "#5B3E8C",
    "#1D1D1B",
] as const;

const SWATCH_NAMES: Record<string, string> = {
    "#8A3324": "Brick",
    "#2F5D4A": "Forest",
    "#28497A": "Navy",
    "#5B3E8C": "Plum",
    "#1D1D1B": "Ink",
};

/** A swatch's name, for a screen reader and its tip; any other colour is its code. */
export const swatchName = (hex: string) =>
    SWATCH_NAMES[hex.toUpperCase()] ?? hex.toUpperCase();

/** What the page starts from: the draft, else what goes out now, else Saroh's default for this business. */
export const startingLook = (state: LookState): EmailLook =>
    state.draft ?? state.published ?? state.default;

/** "Same as my website" is the default's colour (the website's accent). */
export const sameAsWebsite = (look: EmailLook, state: LookState) =>
    look.colour.toUpperCase() === state.default.colour.toUpperCase();

/** How many of the look's settings differ from what was loaded. */
export function lookChanges(from: EmailLook, to: EmailLook): number {
    const top = (
        [
            "colour",
            "buttons",
            "corners",
            "font",
            "background",
            "logoSize",
        ] as const
    ).filter(
        (k) => String(from[k]).toUpperCase() !== String(to[k]).toUpperCase(),
    );
    const foot = (
        ["signOff", "showAddress", "showWebsite", "showSocials"] as const
    ).filter((k) => from.footer[k] !== to.footer[k]);
    return top.length + foot.length;
}

export function changesLine(n: number): string {
    return `${count(n, "unsaved change")} · customers see it from the next email`;
}

/** The line under the swatches: which words go on the colour, and how well they read. */
export function contrastLine(colour: string): { ok: boolean; text: string } {
    const words = textOn(colour);
    const ratio = contrast(colour, words);
    const shown = `${(Math.floor(ratio * 10) / 10).toFixed(1)} : 1`;
    const which = words === WHITE ? "White" : "Dark";
    return ratio >= 4.5
        ? { ok: true, text: `${which} words on it read clearly (${shown})` }
        : {
              ok: false,
              text: `Words on it are hard to read (${shown}). Try a deeper or a lighter colour.`,
          };
}

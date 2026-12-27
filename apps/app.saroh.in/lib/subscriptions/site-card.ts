/*
 * A plan's card on the business's site (DEC-318): pure, so the editor's
 * client section can import it (`plan-drafts.ts` is server-only).
 */

/** A plan's card on the business's site (DEC-318). */
export interface PlanSiteCard {
    features: string[];
    highlighted: boolean;
}

/** The most lines a card lists, and the longest one. */
export const PLAN_FEATURES_MAX = 8;
export const PLAN_FEATURE_LENGTH = 80;

/** The lines typed, one a row: trimmed, blanks and repeats dropped. */
export function featureLines(text: string): string[] {
    const lines = text.split("\n").map((l) => l.trim());
    return lines.filter((l, i) => l !== "" && lines.indexOf(l) === i);
}

/** What stops the lines being saved, or null. */
export function featuresProblem(lines: readonly string[]): string | null {
    if (lines.length > PLAN_FEATURES_MAX) {
        return `${PLAN_FEATURES_MAX} lines is the most. Remove ${lines.length - PLAN_FEATURES_MAX}.`;
    }
    return lines.some((l) => l.length > PLAN_FEATURE_LENGTH)
        ? `Keep each line to ${PLAN_FEATURE_LENGTH} characters.`
        : null;
}

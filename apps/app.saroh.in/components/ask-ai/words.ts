import type { AskAiState } from "@saroh/api-contract";

import { PROFILE } from "@/lib/edition";
import { formatDate } from "@/lib/format/datetime";
import { count } from "@/lib/format/plural";

/**
 * Ask AI's own words (boards AIW 11–21, audit-fixed 13 Nov): every line the
 * panel says about a question that wasn't answered, was stopped or was cut
 * off, and the names a draft card uses. One place, so a test reads them.
 */

export const DIDNT_USE = "This didn't use a question.";
/** Hinglish is offered where the edition's captions offer it (India), never on Global. */
export const HINGLISH = PROFILE.hinglishCaptions;
export const PLACEHOLDER = HINGLISH
    ? "Ask anything, in English or Hinglish"
    : "Ask anything about your business";
export const FOLLOW_UP = "Ask a follow-up";
export const PAUSED = "Typed questions are paused";

export const STOPPED_BEFORE = "Stopped. This didn't use a question.";
export const STOPPED_AFTER = "Stopped. This used a question.";
export const CUT_OFF = "This answer was cut off. This didn't use a question.";
export const COULDNT_ANSWER = "I couldn't answer that just now.";
/** No end came back: whether it was answered (and counted) isn't known here. */
export const LOST =
    "The connection dropped. If it was answered, the answer is in your conversations.";
export const UNAVAILABLE = "Ask AI isn't available right now.";
export const DAILY_LIMIT =
    "You've reached today's Ask AI limit. It resets tomorrow.";
export const REPORTED = "Thanks. Saroh will look at it.";
/** Where the AI provider sits, said only where it's news: India's data leaves India. */
export const PROVIDER_WHERE = HINGLISH ? ", outside India" : "";
export const HISTORY_LINE =
    "Only you see these. Each is kept for 90 days, then deleted.";

/** "14 Dec", in the business's day. */
export function resetDay(iso: string, zone: string): string {
    return formatDate(iso, zone);
}

/**
 * The meter, only once 20% or less of the period is left (audit choice 2),
 * saying what's left. Null otherwise, and with no cap.
 */
export function meterOf(
    usage: AskAiState["usage"],
    zone: string,
): { left: number; share: number; words: string } | null {
    if (usage?.limit == null || usage.limit <= 0) return null;
    const left = Math.max(0, usage.limit - usage.used);
    const share = left / usage.limit;
    if (share > 0.2 || left === 0) return null;
    return {
        left,
        share,
        words: `${count(left, "question")} left · resets ${resetDay(usage.resetsAt, zone)}`,
    };
}

/** The plan Ask AI comes with, or words for none named. */
export function planName(upgradeTo: string | null | undefined): string {
    const name = upgradeTo?.trim();
    if (name) return name;
    return "a paid plan";
}

export function atLimit(usage: AskAiState["usage"]): boolean {
    return !!usage && usage.limit !== null && usage.used >= usage.limit;
}

// A draft card's words and values are shared with the AI apps' cards (DEC-308).
export {
    draftWords,
    isWordsEdit,
    recordHref,
    valueText,
    wordDiff,
} from "@saroh/ui/ai-cards";

/** The post editor's new post, started from an Ask AI blog draft, unsaved. */
export function editorHref(siteId: string, draftId: string): string {
    return `/sites/${encodeURIComponent(siteId)}/posts/new?from=${encodeURIComponent(draftId)}`;
}

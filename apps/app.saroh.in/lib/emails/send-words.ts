import type { SendStatus } from "./queries";

/**
 * What a send's state says to the merchant (Emails › Recent sends and
 * Overview): the badge's words and its tone. "Sent" means handed to the
 * email service; "Delivered" only once the service reports it.
 */
export interface SendWords {
    label: string;
    variant:
        | "default"
        | "success"
        | "destructive"
        | "warning"
        | "neutral"
        | "outline";
}

const WORDS: Record<SendStatus, SendWords> = {
    QUEUED: { label: "Going out", variant: "outline" },
    SENT: { label: "Sent", variant: "default" },
    DELAYED: { label: "Delayed", variant: "warning" },
    DELIVERED: { label: "Delivered", variant: "success" },
    BOUNCED: { label: "Bounced", variant: "destructive" },
    COMPLAINED: { label: "Marked as spam", variant: "destructive" },
    FAILED: { label: "Failed", variant: "destructive" },
    // Their email consent is off: they unsubscribed, or an address bounced.
    SUPPRESSED: { label: "Not sent: emails off for them", variant: "neutral" },
    // Sent again, settled first, or a reminder too late to help.
    CANCELLED: { label: "Not sent: out of date by then", variant: "neutral" },
};

/** How long a send may wait to go before it reads as stuck. */
export const STUCK_AFTER_MS = 60 * 60 * 1000;

/** What a stuck send says: it never left Saroh. */
export const STUCK: SendWords = { label: "Not sent yet", variant: "warning" };
export const STUCK_REASON =
    "It has waited over an hour to go. Check your email service in Sending › Email service.";

/** A send still waiting to go an hour after it was made. */
export function isStuck(
    status: string,
    at: string | Date,
    now: Date = new Date(),
): boolean {
    return (
        status === "QUEUED" &&
        now.getTime() - new Date(at).getTime() > STUCK_AFTER_MS
    );
}

/**
 * The words for `status`; one this screen doesn't know reads as Sent.
 * With `at`, one waiting to go over an hour reads as not sent yet.
 */
export function sendWords(
    status: string,
    at?: string | Date,
    now?: Date,
): SendWords {
    if (at !== undefined && isStuck(status, at, now)) return STUCK;
    return Object.prototype.hasOwnProperty.call(WORDS, status)
        ? WORDS[status as SendStatus]
        : WORDS.SENT;
}

/**
 * Why nothing is listed, or what to know above the list: an email that is
 * switched off, or a business with no email service, writes no send at all.
 */
export function noSendsNote(
    switchedOff: boolean,
    connected: boolean,
): string | null {
    if (!connected) {
        return "Not sent: no email service is connected. Connect one in Sending › Email service.";
    }
    if (switchedOff) return "Not sent: this email is switched off.";
    return null;
}

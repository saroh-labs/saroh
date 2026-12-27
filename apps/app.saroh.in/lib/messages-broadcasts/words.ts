import { moneySign } from "@saroh/ui/lib/money";

import {
    formatDate,
    formatDateTime,
    viewerTimeZone,
} from "@/lib/format/datetime";
import { formatMoneyMajor } from "@/lib/format/money";

import type { BroadcastStatus } from "./queries";

/**
 * An amount as the API sent it (a decimal string in the WhatsApp
 * account's currency), shown in that currency. A rate keeps its small
 * places ("$0.025"). Display only: the API did the sums. Null: none.
 */
export function money(
    amount: string | null,
    currency: string | null,
    rate = false,
): string | null {
    if (amount === null) return null;
    if (rate && currency) return `${moneySign(currency)}${amount}`;
    return formatMoneyMajor(amount, currency, { decimals: "always" });
}

/** What a broadcast's status reads as, and its badge tone. */
export function statusWords(status: BroadcastStatus): {
    label: string;
    tone: "success" | "warning" | "info" | "neutral";
} {
    switch (status) {
        case "DRAFT":
            return { label: "Draft", tone: "neutral" };
        case "SCHEDULED":
            return { label: "Scheduled", tone: "info" };
        case "SENDING":
            return { label: "Sending", tone: "warning" };
        case "DONE":
            return { label: "Sent", tone: "success" };
        case "CANCELLED":
            return { label: "Stopped", tone: "neutral" };
    }
}

/** Why a person was left out, as the owner reads it. */
export function skipWords(reason: string): string {
    switch (reason) {
        case "no_consent":
            return "never said yes to WhatsApp";
        case "stopped":
            return "said stop to offers";
        case "no_phone":
            return "no WhatsApp number";
        case "cancelled":
            return "not sent: the broadcast was stopped";
        case "meta_limit":
            return "held back by WhatsApp: they had enough offers that week";
        case "template_unavailable":
            return "not sent: the number or template stopped working";
        default:
            return reason;
    }
}

/** Meta's pricing category in the owner's words (WA7). */
export function categoryCostWords(category: string): string {
    switch (category.toUpperCase()) {
        case "SERVICE":
            return "Replies";
        case "UTILITY":
            return "Updates";
        case "MARKETING":
        case "MARKETING_LITE":
            return "Offers";
        case "AUTHENTICATION":
        case "AUTHENTICATION_INTERNATIONAL":
            return "Sign-in codes";
        default:
            return category;
    }
}

export const shortDate = (iso: string) => formatDate(iso, viewerTimeZone());

export const dateTime = (iso: string) =>
    formatDateTime(iso, viewerTimeZone(), { weekday: "short" });

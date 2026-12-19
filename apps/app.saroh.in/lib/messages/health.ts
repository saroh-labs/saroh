/**
 * Messages › WhatsApp › Health (DEC-306, WA15). Client-safe: the API's
 * answer and the words for it. One problem at a time, the most urgent first
 * (the API's order): what stopped, what still works, one action.
 */

import { limitWords } from "./channels";

export type HealthIssue =
    | { kind: "disconnected" }
    | { kind: "inactive"; since: string }
    | { kind: "payment" }
    | { kind: "quality"; quality: string }
    | { kind: "limit-reached"; limit: string }
    | {
          kind: "template-paused";
          templateId: string;
          name: string;
          until: string | null;
      }
    | {
          kind: "template-rejected";
          templateId: string;
          name: string;
          reason: string | null;
      };

export interface WhatsAppHealth {
    connected: boolean;
    address: string | null;
    name: string | null;
    coexistence: boolean;
    status: "CONNECTED" | "ATTENTION" | null;
    quality: string | null;
    previousQuality: string | null;
    messagingLimit: string | null;
    payment: "OK" | "MISSING" | null;
    appOpenedAt: string | null;
    nameDecision: string | null;
    accountId: string | null;
    issues: HealthIssue[];
    canManage: boolean;
}

export interface IssueWords {
    title: string;
    body: string;
    /** The one action: where it goes, and whether it leaves Saroh. */
    action: { label: string; href: string; external?: boolean } | null;
}

export function managerHref(accountId: string | null): string {
    return accountId
        ? `https://business.facebook.com/wa/manage/home/?waba_id=${encodeURIComponent(accountId)}`
        : "https://business.facebook.com/wa/manage/home/";
}

/** The banner's words for an issue. */
export function issueWords(
    issue: HealthIssue,
    accountId: string | null,
): IssueWords {
    switch (issue.kind) {
        case "disconnected":
            return {
                title: "WhatsApp is disconnected",
                body: "Someone removed Saroh in Meta, or the number moved. Nothing comes in or goes out here until you reconnect. Reconnecting keeps your chats.",
                action: {
                    label: "Reconnect",
                    href: "/messages/channels/whatsapp",
                },
            };
        case "inactive":
            return {
                title: "The WhatsApp Business app wasn't opened in 14 days",
                body: "WhatsApp disconnects Saroh when the app on your phone isn't opened for 14 days. Open the app on your phone, then reconnect here.",
                action: {
                    label: "Reconnect",
                    href: "/messages/channels/whatsapp",
                },
            };
        case "payment":
            return {
                title: "No payment method at Meta",
                body: "Replies are free. Templates and broadcasts stop until a card is added to your WhatsApp account in Meta.",
                action: {
                    label: "Add a card in WhatsApp Manager",
                    href: managerHref(accountId),
                    external: true,
                },
            };
        case "quality":
            return {
                title: "Quality dropped to Low",
                body: "Too many people blocked or reported you this week. Broadcasts pause until it rises. Replies still go.",
                action: {
                    label: "See broadcasts",
                    href: "/messages/broadcasts",
                },
            };
        case "limit-reached":
            return {
                title: "Your broadcast is waiting for today's limit",
                body: `WhatsApp lets you start chats with ${limitWords(issue.limit) ?? "a set number of new people a day"}. The rest of your broadcast goes on its own as room opens. Replies still go.`,
                action: {
                    label: "See broadcasts",
                    href: "/messages/broadcasts",
                },
            };
        case "template-paused":
            return {
                title: `WhatsApp paused your template "${issue.name}"`,
                body: "Customers marked it as spam more than usual. Automatic messages that use it go by email until you edit the words and send it for approval again.",
                action: {
                    label: "Edit template",
                    href: `/messages/templates/${encodeURIComponent(issue.templateId)}`,
                },
            };
        case "template-rejected":
            return {
                title: `Your template "${issue.name}" wasn't approved`,
                body: issue.reason
                    ? `WhatsApp's reason: ${reasonWords(issue.reason)}. Edit it and send it again.`
                    : "Edit it and send it to WhatsApp again.",
                action: {
                    label: "Edit and send again",
                    href: `/messages/templates/${encodeURIComponent(issue.templateId)}`,
                },
            };
    }
}

/** Meta's reason code ("INVALID_FORMAT") in plain words. */
function reasonWords(reason: string): string {
    const words = reason.toLowerCase().replace(/_/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Days since the Business app was last opened, whole days, or null. */
export function daysSince(
    iso: string | null,
    now: Date = new Date(),
): number | null {
    if (!iso) return null;
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return null;
    return Math.max(0, Math.floor((now.getTime() - t) / 86_400_000));
}

import type { ChecklistRow } from "@/lib/setup-checklist";

import { allRows } from "./list";
import type { EmailList, EmailOverview } from "./queries";

/** How many of the listed emails go: always-on ones and those switched on. */
export function emailsOn(list: Pick<EmailList, "groups">): {
    on: number;
    all: number;
} {
    const rows = allRows(list.groups);
    return {
        on: rows.filter((r) => !r.switch || r.switch.on).length,
        all: rows.length,
    };
}

/** What the reports line says: whether Delivered and Bounced can show. */
export function reportsLine(
    connected: boolean,
    reports: EmailOverview["reports"],
    counts?: EmailOverview["counts"],
): string | null {
    if (!connected) return null;
    if (!reports) {
        return "Your email service doesn't report back to Saroh, so sends show as Sent. Resend can tell Saroh when an email is delivered or bounces.";
    }
    if (!reports.on) {
        return "Add Resend's webhook in Email service to see which emails were delivered and which bounced.";
    }
    // Reports are set up, emails went, and not one report came back.
    return counts && counts.sent > 0 && counts.delivered + counts.bounced === 0
        ? "No delivery reports have come from Resend yet. If emails went after you added the webhook, check its address and events in Resend, under Webhooks."
        : null;
}

/**
 * "Get your emails ready" on the Overview: the steps a new business takes
 * before its emails reach customers, each with the one place it's done.
 * Delivery reports are a step only with Resend, the service that sends
 * them; the Look is done once one of the business's own is published.
 */
export function firstRunSteps(
    list: Pick<EmailList, "provider">,
    overview: Pick<EmailOverview, "reports" | "lookPublished">,
): ChecklistRow[] {
    const service = "/emails/sender#email-service";
    const rows: ChecklistRow[] = [
        {
            key: "service",
            label: "Connect your email service",
            done: list.provider.connected,
            why: "Until one is connected, your customers get no emails from you. Saroh still sends their sign-in codes.",
            action: { label: "Connect", href: service },
        },
        {
            key: "look",
            label: "Choose how your emails look",
            done: overview.lookPublished === true,
            why: "Your logo, colours, font and footer, on every email.",
            action: { label: "Open Look", href: "/emails/look" },
        },
    ];
    if (overview.reports) {
        rows.push({
            key: "reports",
            label: "Turn on delivery reports",
            done: overview.reports.on,
            why: "Add Resend's webhook to see which emails were delivered and which bounced.",
            action: { label: "Set up", href: service },
        });
    }
    return rows;
}

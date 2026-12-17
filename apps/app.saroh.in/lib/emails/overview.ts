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
): string | null {
    if (!connected) return null;
    if (!reports) {
        return "Your email service doesn't report back to Saroh, so sends show as Sent. Resend can tell Saroh when an email is delivered or bounces.";
    }
    return reports.on
        ? null
        : "Add Resend's webhook in Email service to see which emails were delivered and which bounced.";
}

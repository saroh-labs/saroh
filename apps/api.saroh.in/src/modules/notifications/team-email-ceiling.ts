import { SharedRateLimiter } from "../rate-limits/shared-window";

/**
 * Saroh-sent emails to a business's team about enquiries and customer
 * messages, per business and kind, in a day. Past it the bell notice still
 * lands; only the email is skipped, so strangers with many addresses can't
 * flood a team's inboxes through Saroh's mail (review A3-3).
 */
export const TEAM_EMAILS_PER_BUSINESS_PER_DAY = 200;

const ceiling = new SharedRateLimiter(
    "team-notice-emails-day",
    TEAM_EMAILS_PER_BUSINESS_PER_DAY,
    24 * 60 * 60_000,
);

/** Whether one more notice email of `kind` may go to the business's team today. */
export function teamEmailAllowed(
    organizationId: string,
    kind: "enquiry" | "message",
): Promise<boolean> {
    return ceiling.take(`${kind}:${organizationId}`);
}

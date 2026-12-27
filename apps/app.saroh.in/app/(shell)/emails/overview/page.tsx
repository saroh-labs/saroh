import { EmailsOverviewScreen } from "@/components/emails/emails-overview";

/**
 * Emails › Overview (DEC-303): whether emails go out, the last 30 days'
 * sends and the latest problems. On React Query (DEC-259): the layout
 * holds the gates and draws the frame; the counts are
 * `/api/emails/overview`, read in the browser.
 */
export const metadata = { title: "Emails overview" };

export default function EmailsOverviewPage() {
    return <EmailsOverviewScreen />;
}

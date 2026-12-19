import { EmailListScreen } from "@/components/emails/email-list";

/**
 * Emails › Emails to customers (list E, DEC-303). On React Query
 * (DEC-259): the layout holds the gates and draws the frame; the list is
 * `/api/emails`, read in the browser.
 */
export const metadata = { title: "Emails" };

export default function EmailsPage() {
    return <EmailListScreen />;
}

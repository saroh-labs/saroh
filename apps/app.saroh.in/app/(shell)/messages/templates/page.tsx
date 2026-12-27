import { TemplatesScreen } from "@/components/messages/templates/templates-screen";

/**
 * Messages › Templates (WA3, DEC-306). On React Query (DEC-259): the
 * layout holds the gates and the frame; the list is
 * `/api/messages/templates`, read in the browser.
 */
export const metadata = { title: "Templates" };

export default function MessagesTemplatesPage() {
    return <TemplatesScreen />;
}

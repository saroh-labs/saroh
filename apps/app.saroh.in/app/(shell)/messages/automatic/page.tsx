import { AutomaticScreen } from "@/components/messages/automatic/automatic-screen";

/**
 * Messages › Automatic messages (WA5, DEC-306). On React Query (DEC-259):
 * the layout holds the gates and the frame; the rows are
 * `/api/messages/automatic`, read in the browser.
 */
export const metadata = { title: "Automatic messages" };

export default function MessagesAutomaticPage() {
    return <AutomaticScreen />;
}

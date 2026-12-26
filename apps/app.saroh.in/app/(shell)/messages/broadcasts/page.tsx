import { BroadcastsScreen } from "@/components/messages/broadcasts/broadcasts-screen";

/**
 * Messages › Broadcasts (WA4, DEC-306). On React Query (DEC-259): the
 * layout holds the gates and the frame; the list is
 * `/api/messages/broadcasts`, read in the browser.
 */
export const metadata = { title: "Broadcasts" };

export default function MessagesBroadcastsPage() {
    return <BroadcastsScreen />;
}

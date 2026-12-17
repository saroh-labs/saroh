import { MessagesEmpty } from "@/components/messages/messages-empty";

/** Messages › Broadcasts (DEC-306). Built in its own unit; empty until then. */
export const metadata = { title: "Broadcasts" };

export default function MessagesBroadcastsPage() {
    return <MessagesEmpty section="broadcasts" />;
}

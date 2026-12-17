import { MessagesEmpty } from "@/components/messages/messages-empty";

/** Messages › Inbox (DEC-306). Built in its own unit; empty until then. */
export const metadata = { title: "Messages" };

export default function MessagesInboxPage() {
    return <MessagesEmpty section="inbox" />;
}

import { MessagesEmpty } from "@/components/messages/messages-empty";

/** Messages › Quick replies (DEC-306). Built in its own unit; empty until then. */
export const metadata = { title: "Quick replies" };

export default function MessagesQuickRepliesPage() {
    return <MessagesEmpty section="quick-replies" />;
}

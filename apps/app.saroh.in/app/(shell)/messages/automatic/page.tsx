import { MessagesEmpty } from "@/components/messages/messages-empty";

/** Messages › Automatic messages (DEC-306). Built in its own unit; empty until then. */
export const metadata = { title: "Automatic messages" };

export default function MessagesAutomaticPage() {
    return <MessagesEmpty section="automatic" />;
}

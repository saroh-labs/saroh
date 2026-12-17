import { MessagesEmpty } from "@/components/messages/messages-empty";

/** Messages › Website chat (DEC-306). Built in its own unit; empty until then. */
export const metadata = { title: "Website chat" };

export default function MessagesChatPage() {
    return <MessagesEmpty section="chat" />;
}

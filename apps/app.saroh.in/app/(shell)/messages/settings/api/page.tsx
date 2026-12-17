import { MessagesEmpty } from "@/components/messages/messages-empty";

/** Messages › API and webhooks (DEC-306). Built in its own unit; empty until then. */
export const metadata = { title: "API and webhooks" };

export default function MessagesApiPage() {
    return <MessagesEmpty section="api" />;
}

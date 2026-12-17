import { MessagesEmpty } from "@/components/messages/messages-empty";

/** Messages › Opt-in and QR (DEC-306). Built in its own unit; empty until then. */
export const metadata = { title: "Opt-in and QR" };

export default function MessagesOptInPage() {
    return <MessagesEmpty section="opt-in" />;
}

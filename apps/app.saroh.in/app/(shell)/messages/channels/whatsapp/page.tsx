import { MessagesEmpty } from "@/components/messages/messages-empty";

/** Messages › WhatsApp (DEC-306). Built in its own unit; empty until then. */
export const metadata = { title: "WhatsApp" };

export default function MessagesWhatsAppPage() {
    return <MessagesEmpty section="whatsapp" />;
}

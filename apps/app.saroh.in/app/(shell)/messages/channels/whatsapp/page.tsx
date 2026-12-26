import { WhatsAppScreen } from "@/components/messages/channels/whatsapp-screen";

/**
 * Messages › WhatsApp (DEC-306, WA1): connect the business's own number,
 * then its state. On React Query (DEC-259), read from
 * `/api/messages/channels`.
 */
export const metadata = { title: "WhatsApp" };

export default function MessagesWhatsAppPage() {
    return <WhatsAppScreen />;
}

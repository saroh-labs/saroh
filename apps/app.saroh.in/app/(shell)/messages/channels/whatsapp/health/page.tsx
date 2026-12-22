import { WhatsAppHealthScreen } from "@/components/messages/channels/whatsapp-health-screen";

/**
 * Messages › WhatsApp › Health (DEC-306, WA15): the most urgent thing Meta
 * took away, and the four facts it can take away. On React Query
 * (DEC-259), read from `/api/messages/whatsapp-health`.
 */
export const metadata = { title: "WhatsApp health" };

export default function MessagesWhatsAppHealthPage() {
    return <WhatsAppHealthScreen />;
}

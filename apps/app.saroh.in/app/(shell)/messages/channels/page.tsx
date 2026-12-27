import { ChannelsOverview } from "@/components/messages/channels/channels-overview";

/**
 * Messages › Channels (DEC-306, WA10): every way customers reach the
 * business. On React Query (DEC-259): the layout holds the gates; the
 * channels are `/api/messages/channels`, read in the browser.
 */
export const metadata = { title: "Channels" };

export default function MessagesChannelsPage() {
    return <ChannelsOverview />;
}

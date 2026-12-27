import { notFound } from "next/navigation";

import { WebchatScreen } from "@/components/messages/channels/webchat-screen";
import { readWebchatReleased } from "@/lib/messages/channels-service";

/** Messages › Website chat (WA13, DEC-306 U12): the chat button on the business's site. */
export const metadata = { title: "Website chat" };

/** Not found while Website chat's release switch (`MESSAGES_WEBCHAT`) is off. */
export default async function MessagesChatPage() {
    if (!(await readWebchatReleased())) notFound();
    return <WebchatScreen />;
}

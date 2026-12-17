import { MessagesEmpty } from "@/components/messages/messages-empty";

/** Messages › Team and alerts (DEC-306). Built in its own unit; empty until then. */
export const metadata = { title: "Team and alerts" };

export default function MessagesTeamPage() {
    return <MessagesEmpty section="team" />;
}

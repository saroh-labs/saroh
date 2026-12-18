import { BroadcastEditor } from "@/components/messages/broadcasts/broadcast-editor";
import { requireCan } from "@/lib/access/require-can";

/** Messages › Broadcasts › New broadcast (WA4): who, what, when, and a review. */
export const metadata = { title: "New broadcast" };

export default async function NewBroadcastPage() {
    const { denied } = await requireCan("comms:manage", {
        thing: "your broadcasts",
    });
    return denied ?? <BroadcastEditor />;
}

import { BroadcastDetail } from "@/components/messages/broadcasts/broadcast-detail";

/** One broadcast (WA4): a draft's editor, or what happened to it. */
export const metadata = { title: "Broadcast" };

export default async function BroadcastPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <BroadcastDetail id={decodeURIComponent(id)} />;
}

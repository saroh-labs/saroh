import {
    broadcastsServer,
    mayReadBroadcasts,
} from "@/lib/messages-broadcasts/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Messages › Broadcasts (WA4): the list, lists to send to and templates. */
export const dynamic = "force-dynamic";
export const GET = readRoute(broadcastsServer, mayReadBroadcasts);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

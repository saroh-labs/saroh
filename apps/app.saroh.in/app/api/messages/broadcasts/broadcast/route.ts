import {
    broadcastServer,
    mayReadBroadcasts,
} from "@/lib/messages-broadcasts/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** One broadcast (`?id=`) with its results. */
export const dynamic = "force-dynamic";
export const GET = readRoute(broadcastServer, mayReadBroadcasts);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

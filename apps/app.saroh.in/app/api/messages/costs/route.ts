import {
    costsServer,
    mayReadBroadcasts,
} from "@/lib/messages-broadcasts/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Messages › Costs (WA7): this month, as Meta reports it. */
export const dynamic = "force-dynamic";
export const GET = readRoute(costsServer, mayReadBroadcasts);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

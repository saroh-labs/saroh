import {
    estimateServer,
    mayReadBroadcasts,
} from "@/lib/messages-broadcasts/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Who a list reaches and Meta's charge (`?audience=&templateId=`). */
export const dynamic = "force-dynamic";
export const GET = readRoute(estimateServer, mayReadBroadcasts);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

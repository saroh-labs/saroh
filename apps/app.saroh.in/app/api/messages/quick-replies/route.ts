import {
    mayReadMessages,
    quickRepliesServer,
} from "@/lib/messages/settings-access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Messages › Quick replies (DEC-306): the business's saved answers. */
export const dynamic = "force-dynamic";
export const GET = readRoute(quickRepliesServer, mayReadMessages);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

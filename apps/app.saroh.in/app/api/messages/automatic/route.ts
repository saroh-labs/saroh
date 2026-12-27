import {
    automaticServer,
    mayReadAutomatic,
} from "@/lib/messages-automatic/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Messages › Automatic messages (WA5): Emails' rows with their WhatsApp switch. */
export const dynamic = "force-dynamic";
export const GET = readRoute(automaticServer, mayReadAutomatic);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

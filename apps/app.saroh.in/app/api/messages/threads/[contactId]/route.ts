import { mayReadInbox, siteThreadServer } from "@/lib/messages/inbox-server";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** A customer's site-account thread in the inbox, as Customer Detail reads it (A13). */
export const dynamic = "force-dynamic";
export const GET = readRoute(siteThreadServer, mayReadInbox);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

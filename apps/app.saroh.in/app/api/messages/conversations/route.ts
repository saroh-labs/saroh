import { inboxListServer, mayReadInbox } from "@/lib/messages/inbox-server";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Messages › Inbox (WA2): WhatsApp conversations and site threads, newest first. */
export const dynamic = "force-dynamic";
export const GET = readRoute(inboxListServer, mayReadInbox);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

import { conversationServer, mayReadInbox } from "@/lib/messages/inbox-server";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** One WhatsApp conversation (WA2); another business's is a 404. */
export const dynamic = "force-dynamic";
export const GET = readRoute(conversationServer, mayReadInbox);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

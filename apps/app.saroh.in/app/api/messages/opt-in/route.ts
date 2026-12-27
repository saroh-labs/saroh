import { mayReadMessages, optInServer } from "@/lib/messages/settings-access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Messages › Opt-in and QR (DEC-306): the WhatsApp chat link. */
export const dynamic = "force-dynamic";
export const GET = readRoute(optInServer, mayReadMessages);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

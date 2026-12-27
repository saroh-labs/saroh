import {
    mayReadMessages,
    whatsAppHealthServer,
} from "@/lib/messages/channels-access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Messages › WhatsApp › Health (WA15): what Meta says of the number. */
export const dynamic = "force-dynamic";
export const GET = readRoute(whatsAppHealthServer, mayReadMessages);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

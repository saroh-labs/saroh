import {
    mayReadMessages,
    messagesSettingsServer,
} from "@/lib/messages/settings-access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Messages › Team and alerts (DEC-306): how the inbox runs. */
export const dynamic = "force-dynamic";
export const GET = readRoute(messagesSettingsServer, mayReadMessages);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

import {
    mayReadMessages,
    messagesChannelsServer,
} from "@/lib/messages/channels-access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Messages › Channels: each channel's state, and how WhatsApp connects here. */
export const dynamic = "force-dynamic";
export const GET = readRoute(messagesChannelsServer, mayReadMessages);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

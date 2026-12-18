import {
    customerMessagesServer,
    mayReadCustomerMessages,
} from "@/lib/customers/access-server";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** A page of one customer's messages on every channel (WA14). */
export const dynamic = "force-dynamic";
export const GET = readRoute(customerMessagesServer, mayReadCustomerMessages);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

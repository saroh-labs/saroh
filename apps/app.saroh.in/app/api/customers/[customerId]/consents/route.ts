import {
    customerConsentsServer,
    mayReadCustomerConsents,
} from "@/lib/customers/access-server";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** How one customer hears from you (WA14); changed by a server action. */
export const dynamic = "force-dynamic";
export const GET = readRoute(customerConsentsServer, mayReadCustomerConsents);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

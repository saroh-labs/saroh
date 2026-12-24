import {
    customerTimelineServer,
    mayReadCustomers,
} from "@/lib/customers/access-server";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** One customer page's timeline, a month a page (DEC-316). */
export const dynamic = "force-dynamic";
export const GET = readRoute(customerTimelineServer, mayReadCustomers);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

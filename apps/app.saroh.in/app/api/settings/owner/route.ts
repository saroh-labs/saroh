import { ownerNameServer } from "@/lib/organizations/owner-name-access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** The owner's first name, for "Ask <owner>" on a read-only screen. */
export const dynamic = "force-dynamic";
export const GET = readRoute(ownerNameServer);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

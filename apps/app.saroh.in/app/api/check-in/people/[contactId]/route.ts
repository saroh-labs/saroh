import { mayReadCheckIn, personOptionsServer } from "@/lib/check-in/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** What the desk can do for one person now (DEC-313). */
export const dynamic = "force-dynamic";
export const GET = readRoute(personOptionsServer, mayReadCheckIn);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

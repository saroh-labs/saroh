import { contactVisitsServer, mayReadCheckIn } from "@/lib/check-in/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** A person's visits (DEC-313). */
export const dynamic = "force-dynamic";
export const GET = readRoute(contactVisitsServer, mayReadCheckIn);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

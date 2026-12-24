import { checkInTodayServer, mayReadCheckIn } from "@/lib/check-in/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Today at the desk (DEC-313). */
export const dynamic = "force-dynamic";
export const GET = readRoute(checkInTodayServer, mayReadCheckIn);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

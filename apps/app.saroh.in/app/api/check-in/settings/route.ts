import { checkInSettingsServer, mayReadCheckIn } from "@/lib/check-in/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** The business's check-in settings (DEC-313). */
export const dynamic = "force-dynamic";
export const GET = readRoute(checkInSettingsServer, mayReadCheckIn);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

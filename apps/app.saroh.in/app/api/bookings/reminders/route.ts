import {
    mayReadReminders,
    remindersServer,
} from "@/lib/bookings-reminders/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Bookings › Reminders (DEC-314): what reminders let members do and show. */
export const dynamic = "force-dynamic";
export const GET = readRoute(remindersServer, mayReadReminders);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

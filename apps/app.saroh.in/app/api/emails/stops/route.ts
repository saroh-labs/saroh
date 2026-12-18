import { emailStopsServer, mayReadEmails } from "@/lib/emails/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Who stopped one email (`?key=`), newest first (DEC-305); read-only. */
export const dynamic = "force-dynamic";
export const GET = readRoute(emailStopsServer, mayReadEmails);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

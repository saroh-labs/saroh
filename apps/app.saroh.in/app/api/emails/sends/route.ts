import { emailSendsServer, mayReadEmails } from "@/lib/emails/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** One email's recent sends (`?key=&cursor=`), newest first, 90 days. */
export const dynamic = "force-dynamic";
export const GET = readRoute(emailSendsServer, mayReadEmails);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

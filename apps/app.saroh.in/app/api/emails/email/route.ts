import { emailDetailServer, mayReadEmails } from "@/lib/emails/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** One email (`?key=`): its messages' documents and the shared look (DEC-303). */
export const dynamic = "force-dynamic";
export const GET = readRoute(emailDetailServer, mayReadEmails);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

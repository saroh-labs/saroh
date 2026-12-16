import { emailListServer, mayReadEmails } from "@/lib/emails/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Emails › Emails to customers (DEC-303): the list, grouped, to whoever may read messages. */
export const dynamic = "force-dynamic";
export const GET = readRoute(emailListServer, mayReadEmails);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

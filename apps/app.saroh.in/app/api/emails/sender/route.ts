import { emailSenderServer, mayReadEmails } from "@/lib/emails/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Emails › From and replies: who the business's emails are from (DEC-303). */
export const dynamic = "force-dynamic";
export const GET = readRoute(emailSenderServer, mayReadEmails);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

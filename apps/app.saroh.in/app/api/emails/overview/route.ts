import { emailOverviewServer, mayReadEmails } from "@/lib/emails/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Emails › Overview: the last 30 days' sends and the latest problems. */
export const dynamic = "force-dynamic";
export const GET = readRoute(emailOverviewServer, mayReadEmails);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

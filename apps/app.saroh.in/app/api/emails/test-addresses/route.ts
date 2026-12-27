import {
    emailTestAddressesServer,
    maySendEmailTests,
} from "@/lib/emails/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Who a test email can go to: this business's verified members (comms:manage). */
export const dynamic = "force-dynamic";
export const GET = readRoute(emailTestAddressesServer, maySendEmailTests);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

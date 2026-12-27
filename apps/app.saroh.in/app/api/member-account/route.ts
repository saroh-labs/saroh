import {
    mayReadMemberAccount,
    memberAccountServer,
} from "@/lib/member-account/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Website › Member account (DEC-316): what members see in their account. */
export const dynamic = "force-dynamic";
export const GET = readRoute(memberAccountServer, mayReadMemberAccount);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;

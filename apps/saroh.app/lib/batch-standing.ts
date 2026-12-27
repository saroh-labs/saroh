import type { BookingResult, MemberBatches } from "@saroh/site-blocks";
import { isMemberBatches, OFFLINE_RESULT, resultOf } from "@saroh/site-blocks";

import { accountFetch } from "@/lib/customer-session";

/**
 * The signed-in member's standing in the business's batches (DEC-315), for
 * a page this server draws. A page load carries no Origin, so the check on
 * it stays with the action a browser calls (`batchStanding`). Reads only.
 */
export async function readBatchStanding(): Promise<
    BookingResult<MemberBatches>
> {
    const call = await accountFetch("batches");
    if (!call) {
        return {
            ok: false,
            status: 401,
            message: "Sign in first.",
            reason: "signed-out",
        };
    }
    if (!call.ok) return OFFLINE_RESULT;
    return resultOf(
        call.res.status,
        await call.res.json().catch(() => null),
        isMemberBatches,
    );
}

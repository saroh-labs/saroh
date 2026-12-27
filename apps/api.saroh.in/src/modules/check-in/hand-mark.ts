import type { OrganizationContext } from "../../common/types/organization-context";
import { allows } from "../organizations/organization-policy";
import type { CheckInRules } from "./check-in-settings";

/**
 * The business's "Who can mark people present" (DEC-313), for any mark by
 * hand: Today's rows and the booking's own Arrived / No-show. Null when
 * the mark may be made. "Scans only" leaves Didn't come to the desk, since
 * no scan can say it.
 */
export function handMarkRefusal(
    ctx: OrganizationContext,
    rules: Pick<CheckInRules, "whoMarks"> | null,
    outcome: "ATTENDED" | "NO_SHOW" | null,
): string | null {
    if (!rules) return null;
    if (rules.whoMarks === "SCAN" && outcome === "ATTENDED") {
        return "This business checks people in by scan only.";
    }
    if (rules.whoMarks === "ADMINS" && !allows(ctx, "service:write")) {
        return "Only the owner or an admin can mark people present here.";
    }
    return null;
}

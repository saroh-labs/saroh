import { MemberAccountScreen } from "@/components/sites/member-account/member-account-screen";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Member account · Website" };

/**
 * Website › Member account (DEC-312, DEC-316, board FD-VG9-4): what
 * members see in their account on the business's site. One setting for
 * the business, whichever site is open. On React Query (DEC-259): the
 * layout holds the gates; the settings are `/api/member-account`.
 */
export default async function MemberAccountPage() {
    await requireSession();
    return <MemberAccountScreen />;
}

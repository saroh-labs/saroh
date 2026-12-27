import { CheckInMembersScreen } from "@/components/bookings/check-in/members-screen";
import { PageContainer } from "@/components/shared/page/page-container";

/** Bookings › Check-in › What members see (DEC-313): the poster and the scan page. */
export const metadata = { title: "What members see · Check-in" };

export default function CheckInMembersPage() {
    return (
        <PageContainer width="full">
            <CheckInMembersScreen />
        </PageContainer>
    );
}

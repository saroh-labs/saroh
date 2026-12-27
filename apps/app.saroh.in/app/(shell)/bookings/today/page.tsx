import { TodayScreen } from "@/components/bookings/check-in/today-screen";
import { PageContainer } from "@/components/shared/page/page-container";

/**
 * Bookings › Today (DEC-313, FD-VG2-3-Today-Flow): who is in now. On React
 * Query; the Bookings layout has already checked the role and the module.
 */
export const metadata = { title: "Today · Bookings" };

export default function TodayPage() {
    return (
        <PageContainer width="full">
            <TodayScreen />
        </PageContainer>
    );
}

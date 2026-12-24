import { CheckInSettingsScreen } from "@/components/bookings/check-in/settings-screen";
import { PageContainer } from "@/components/shared/page/page-container";

/**
 * Bookings › Check-in (DEC-312, DEC-313): how members check in. On React
 * Query: the screen reads its settings in the browser; the Bookings layout
 * has already checked the role and the module.
 */
export const metadata = { title: "Check-in" };

export default function CheckInSettingsPage() {
    return (
        <PageContainer width="full">
            <CheckInSettingsScreen />
        </PageContainer>
    );
}

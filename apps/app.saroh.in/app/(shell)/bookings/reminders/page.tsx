import { PageHeader } from "@saroh/ui/page-header";

import { BookingTabs } from "@/components/bookings/booking-tabs";
import { RemindersScreen } from "@/components/bookings/reminders/reminders-screen";
import { PageContainer } from "@/components/shared/page/page-container";

/**
 * Bookings › Reminders (DEC-312, DEC-314, board FD-VG3-3): what reminders
 * let members do and what they show. On React Query (DEC-259): the layout
 * holds the gates; the settings are `/api/bookings/reminders`, read in the
 * browser.
 */
export const metadata = { title: "Reminders" };

export default function BookingRemindersPage() {
    return (
        <PageContainer width="full">
            <PageHeader
                breadcrumb={["Bookings", "Reminders"]}
                title="Reminders"
                description="What members can do from a reminder, and what it shows. Each choice saves as you make it."
            />
            <div className="mb-4">
                <BookingTabs open="reminders" />
            </div>
            <RemindersScreen />
        </PageContainer>
    );
}

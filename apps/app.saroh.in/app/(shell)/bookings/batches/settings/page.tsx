import { BatchSettingsScreen } from "@/components/bookings/batches/batch-settings-screen";
import { PageContainer } from "@/components/shared/page/page-container";

/** Bookings › Batches › Batch settings (DEC-312, DEC-315). */
export const metadata = { title: "Batch settings" };

export default function BatchSettingsPage() {
    return (
        <PageContainer width="full">
            <BatchSettingsScreen />
        </PageContainer>
    );
}

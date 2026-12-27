import { BatchesScreen } from "@/components/bookings/batches/batches-screen";
import { PageContainer } from "@/components/shared/page/page-container";

/**
 * Bookings › Batches (DEC-312, DEC-315): weekly classes members join once.
 * On React Query: the screen reads in the browser; the Bookings layout has
 * already checked the role and the module.
 */
export const metadata = { title: "Batches" };

export default function BatchesPage() {
    return (
        <PageContainer width="full">
            <BatchesScreen />
        </PageContainer>
    );
}

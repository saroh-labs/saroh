import { TabStrip } from "@saroh/ui/tabs";

import type { BookingSetupTab } from "@/lib/bookings/setup-tabs";
import { BOOKINGS_SETUP_TABS } from "@/lib/bookings/setup-tabs";

/**
 * Bookings' setup tabs (DEC-312): Batches · Reminders · Check-in, each a
 * page of its own. The one strip all three pages draw.
 */
export function BookingTabs({ open }: { open: BookingSetupTab }) {
    return (
        <TabStrip
            label="Bookings setup"
            tabs={BOOKINGS_SETUP_TABS.map((t) => ({ ...t }))}
            value={open}
        />
    );
}

import { Segmented } from "@saroh/ui/segmented";

/**
 * Bookings' settings tabs (DEC-312): Batches · Reminders · Check-in, each
 * a page of its own. Only the pages that exist are listed; a unit that
 * adds one adds its line here.
 */
const TABS = [
    { value: "reminders", label: "Reminders", href: "/bookings/reminders" },
] as const;

export type BookingTab = (typeof TABS)[number]["value"];

export function BookingTabs({ open }: { open: BookingTab }) {
    return (
        <Segmented
            label="Bookings settings"
            value={open}
            options={TABS.map((t) => ({ ...t }))}
        />
    );
}

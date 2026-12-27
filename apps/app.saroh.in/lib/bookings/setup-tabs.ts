/*
 * Bookings' setup tabs (DEC-312): Batches · Reminders · Check-in, one strip
 * shared by the three pages (`components/bookings/booking-tabs.tsx`).
 */
export const BOOKINGS_SETUP_TABS = [
    { value: "batches", label: "Batches", href: "/bookings/batches" },
    { value: "reminders", label: "Reminders", href: "/bookings/reminders" },
    { value: "check-in", label: "Check-in", href: "/bookings/check-in" },
] as const;

export type BookingSetupTab = (typeof BOOKINGS_SETUP_TABS)[number]["value"];

/*
 * Bookings' setup tabs (DEC-312): Batches · Reminders · Check-in. Each unit
 * adds its own row as its screen ships; a strip only lists what exists.
 */
export const BOOKINGS_SETUP_TABS: readonly {
    value: string;
    label: string;
    href: string;
}[] = [{ value: "check-in", label: "Check-in", href: "/bookings/check-in" }];

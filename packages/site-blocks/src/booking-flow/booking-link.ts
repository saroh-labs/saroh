import type { AccountBookingRow } from "../account/bookings-model";

/**
 * What the reminder's link for one booking reads (DEC-314,
 * `public/sites/:siteId/booking-link/:token`).
 */
export interface BookingLink {
    state: "open" | "started" | "cancelled" | "class-cancelled";
    business: string;
    who: string | null;
    phone: string | null;
    afterFreeCancel: "FREE_UP" | "HIDE";
    latestBookingMinutes: number | null;
    cancelledAt: string | null;
    /** Who cancelled it; null or absent (an older API): not known. */
    cancelledBy?: "CUSTOMER" | "BUSINESS" | null;
    booking: AccountBookingRow;
}

export function isBookingLink(v: unknown): v is BookingLink {
    if (!v || typeof v !== "object") return false;
    const o = v as Record<string, unknown>;
    return (
        typeof o.state === "string" &&
        ["open", "started", "cancelled", "class-cancelled"].includes(o.state) &&
        typeof o.business === "string" &&
        typeof o.booking === "object" &&
        o.booking !== null &&
        typeof (o.booking as { ref?: unknown }).ref === "string"
    );
}

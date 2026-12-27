import type { BookingLink } from "@saroh/site-blocks";
import { isBookingLink } from "@saroh/site-blocks";

import { readSiteToken } from "./token-read";

export type BookingLinkLookup =
    | { ok: true; link: BookingLink }
    | { ok: false; reason: "missing" | "unavailable" };

/** A token as the API signs it: `v1.<id>.<sig>`, nothing else is asked for. */
export const BOOKING_LINK_TOKEN = /^v1\.[a-z0-9]{8,40}\.[A-Za-z0-9_-]{43}$/;

/**
 * A reminder's link for one booking (DEC-314):
 * `GET /public/sites/:siteId/booking-link/:token` (`readSiteToken`). A 404
 * is also a business that asks for a sign-in code instead.
 */
export async function getBookingLink(
    siteId: string,
    token: string,
): Promise<BookingLinkLookup> {
    if (!BOOKING_LINK_TOKEN.test(token))
        return { ok: false, reason: "missing" };
    const read = await readSiteToken(
        siteId,
        "booking-link",
        token,
        isBookingLink,
    );
    return read.ok ? { ok: true, link: read.value } : read;
}

/**
 * A booking's video link, and whether it is online (#1048, E7): where it
 * happens is the booking's own answer when it has one (a service offered
 * either way), else the service's, frozen in its snapshot. The link is its
 * own Meet link first, else the service's, frozen at booking (ADR-007).
 *
 * Only a CONFIRMED booking carries the way in — a PENDING pay-now hold has
 * not paid yet, and a cancelled booking no longer holds a place — so only
 * CONFIRMED gets it. `outcome` never touches this: it is set after, once
 * the link is no longer needed either way. The link is a shared credential:
 * only the booker's own answers send it (`toPublicBooking`, the account).
 */
export function bookingMeetingUrl(booking: {
    snapshot: unknown;
    status?: string;
    locationType?: string | null;
    /** Its own Google Meet link (#1048), when one was made for it. */
    meetingUrl?: string | null;
}): { online: boolean; meetingUrl: string | null } {
    const service = (
        booking.snapshot as {
            service?: { locationType?: unknown; meetingUrl?: unknown };
        } | null
    )?.service;
    const online = booking.locationType
        ? booking.locationType === "ONLINE"
        : service?.locationType === "ONLINE";
    return {
        online,
        meetingUrl:
            online && booking.status === "CONFIRMED"
                ? (booking.meetingUrl ??
                  (typeof service?.meetingUrl === "string"
                      ? service.meetingUrl
                      : null))
                : null,
    };
}

import { accountAreaOn, getAccount, getBooking } from "@/lib/account-area";
import { businessPlace, getAccountSite } from "@/lib/account-site";
import { calendarFile } from "@/lib/calendar-file";
import { servedHost } from "@/lib/origin";

/**
 * "Add to calendar" on a booking (plan 2026-12-07-001 U13): the signed-in
 * customer's own booking as an `.ics`. Read through their session and the
 * site's signed relay exactly as the booking's page is (`getBooking`), so
 * another customer's booking is the API's 404, and so is being signed out,
 * a booking that isn't booked (cancelled, marked), and the account area
 * while it is off. Never kept anywhere: `no-store`, and saved as a file.
 */
export const dynamic = "force-dynamic";

const NOT_FOUND = () =>
    new Response("Not found", {
        status: 404,
        headers: { "cache-control": "no-store" },
    });

export async function GET(
    request: Request,
    { params }: { params: Promise<{ domain: string; bookingRef: string }> },
) {
    if (!accountAreaOn()) return NOT_FOUND();
    const { domain, bookingRef } = await params;
    const ref = bookingRef.trim();
    if (!ref || ref.length > 64) return NOT_FOUND();

    // Signed out is not found too, never "try again".
    const account = await getAccount();
    if (!account.ok) return NOT_FOUND();
    const lookup = await getBooking(ref);
    if (!lookup.ok) {
        return lookup.reason === "unavailable"
            ? new Response("Try again in a moment", {
                  status: 503,
                  headers: { "cache-control": "no-store" },
              })
            : NOT_FOUND();
    }
    const booking = lookup.booking;
    if (booking.state !== "booked") return NOT_FOUND();

    const site = await getAccountSite(domain);
    const businessName = site?.snapshot.site.name ?? "";
    // Where: a video call says so; in person, the business's one place.
    const location =
        booking.online === true
            ? "Video call"
            : await businessPlace(site?.siteId);
    // The host the visitor sees (behind the rewrite, not the request's own).
    const host = servedHost(request.headers) ?? domain;
    const origin = `https://${host}`;
    const page = `${origin}/account/bookings/${encodeURIComponent(booking.ref)}`;

    const body = calendarFile(
        {
            uid: `${booking.ref}@${host}`,
            title: businessName
                ? `${booking.service}, ${businessName}`
                : booking.service,
            startAt: booking.startAt,
            endAt: booking.endAt,
            description: [
                booking.staff ? `With ${booking.staff}` : null,
                `Your booking: ${page}`,
            ].filter((l): l is string => l !== null),
            location,
            url: page,
        },
        new Date(),
    );
    return new Response(body, {
        headers: {
            "content-type": "text/calendar; charset=utf-8",
            "content-disposition": 'attachment; filename="booking.ics"',
            "cache-control": "no-store",
        },
    });
}

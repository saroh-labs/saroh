import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The reminder's Move and Cancel link (DEC-314, board FD-VG3-2A): a link
 * for one booking that opens `/b/‹token›` on the business's own site with
 * no sign-in. The page shows the booking and asks for a button press:
 * nothing changes on open, so a mail scanner that opens links can't move
 * or cancel anything.
 *
 *     v1.<booking id>.<base64url(sig)>
 *
 * `sig` is HMAC-SHA256 over `booking-link\nv1\n<booking id>`, keyed with
 * the site sign-in code secret (`site-secrets.ts`); the purpose line keeps
 * it apart from every other HMAC under that key (the waitlist claim's).
 * Nothing is stored. It works until the booking starts (read from the
 * booking each time, so a move keeps it working until the new start), and
 * opens only that booking: never a sign-in, never another booking.
 */

const VERSION = "v1";
const PURPOSE = "booking-link";
const MAX_TOKEN_LENGTH = 120;
const TOKEN = /^v1\.([a-z0-9]{8,40})\.([A-Za-z0-9_-]{43})$/;

function signature(secret: string, bookingId: string): Buffer {
    return createHmac("sha256", secret)
        .update(`${PURPOSE}\n${VERSION}\n${bookingId}`)
        .digest();
}

export function signBookingLink(secret: string, bookingId: string): string {
    const sig = signature(secret, bookingId).toString("base64url");
    return [VERSION, bookingId, sig].join(".");
}

/** The booking a token names, or null when malformed or forged. Never throws. */
export function verifyBookingLink(
    secret: string,
    token: unknown,
): { bookingId: string } | null {
    if (typeof token !== "string" || token.length > MAX_TOKEN_LENGTH) {
        return null;
    }
    const m = TOKEN.exec(token);
    if (!m) return null;
    const given = Buffer.from(m[2], "base64url");
    const expected = signature(secret, m[1]);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
        return null;
    }
    return { bookingId: m[1] };
}

/** The page's address on the business's site. */
export function bookingLinkPath(token: string): string {
    return `/b/${encodeURIComponent(token)}`;
}

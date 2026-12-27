import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BookingLinkPage, lookOf } from "@saroh/site-blocks";

import { TokenPageFailed, tokenPageMetadata } from "@/components/token-page";
import { getBookingLink } from "@/lib/booking-link";
import { dontCachePage } from "@/lib/page-cache/site-rules";
import { getSiteForPage } from "@/lib/publication";

import { linkCancel, linkMove, linkTimes } from "../actions";

/**
 * A reminder's Move and Cancel page (DEC-314, board FD-VG3-2A): `/b/<token>`
 * on the business's site, the link in the reminder's email and WhatsApp
 * reply. It opens that one booking with no sign-in, until it starts; the
 * email's buttons add `?do=move` or `?do=cancel`, which only opens that
 * sheet. Nothing changes until a button is pressed (`../actions.ts`).
 *
 * A link that isn't this business's, isn't one at all, or a business that
 * asks for a sign-in code instead is the site's own 404. One customer's
 * booking, and the token is the link: never kept by the page cache (`/b`
 * is a private path), never indexed, and no referrer leaves with it. Drawn
 * in the site's own palette and look, from `--site-*` only.
 */

export function generateMetadata({
    params,
}: {
    params: Promise<{ domain: string }>;
}): Promise<Metadata> {
    return tokenPageMetadata(params, "Your booking");
}

export default async function BookingLinkRoute({
    params,
    searchParams,
}: {
    params: Promise<{ domain: string; token: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const [{ domain, token }, query] = await Promise.all([
        params,
        searchParams,
    ]);
    dontCachePage("a reminder's booking link");
    const resolved = await getSiteForPage(domain);
    if (!resolved?.siteId) notFound();
    const look = lookOf(resolved.snapshot.site.look);

    const lookup = await getBookingLink(resolved.siteId, token);
    if (!lookup.ok && lookup.reason === "missing") notFound();
    if (!lookup.ok) {
        return (
            <TokenPageFailed
                look={look}
                eyebrow="Your booking"
                title="We couldn't open your booking"
                retryHref={`/b/${encodeURIComponent(token)}`}
                business={resolved.snapshot.site.name}
                nothingChanged
            />
        );
    }
    const asked =
        query.do === "move" || query.do === "cancel" ? query.do : null;
    return (
        <BookingLinkPage
            link={lookup.link}
            look={look}
            initial={asked}
            api={{
                times: linkTimes.bind(null, token),
                move: linkMove.bind(null, token),
                cancel: linkCancel.bind(null, token),
            }}
        />
    );
}

import type { LookId } from "@saroh/block-contract";
import type { Metadata } from "next";
import Link from "next/link";

import { ctaClasses, frontButton, SitePageMessage } from "@saroh/site-blocks";

import { getSiteForHost } from "@/lib/publication";

/**
 * What every page opened from one customer's secret link shares (a waitlist
 * claim, "Stop waiting", a reminder's booking link): a title with the
 * site's name, never indexed and no referrer, and one "couldn't open"
 * page with Try again, in the site's own look.
 */
export async function tokenPageMetadata(
    params: Promise<{ domain: string }>,
    title: string,
): Promise<Metadata> {
    const { domain } = await params;
    const resolved = await getSiteForHost(domain);
    const name = resolved?.snapshot.site.name;
    return {
        title: name ? `${title} · ${name}` : title,
        robots: { index: false, follow: false },
        referrer: "no-referrer",
    };
}

export function TokenPageFailed({
    look,
    eyebrow,
    title,
    retryHref,
    business,
    nothingChanged = false,
}: {
    look?: LookId;
    eyebrow: string;
    title: string;
    retryHref: string;
    business: string;
    /** Say that nothing changed (a page that changes things on a press). */
    nothingChanged?: boolean;
}) {
    return (
        <SitePageMessage
            look={look}
            eyebrow={eyebrow}
            title={title}
            actions={
                <Link
                    href={retryHref}
                    data-site-primary=""
                    className={
                        look ? frontButton(look, "fill") : ctaClasses("primary")
                    }
                >
                    Try again
                </Link>
            }
        >
            Something went wrong on our side.
            {nothingChanged ? " Nothing changed." : ""} Try again in a moment,
            or get in touch with {business}.
        </SitePageMessage>
    );
}

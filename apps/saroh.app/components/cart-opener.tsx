"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { openBagOnArrival } from "@saroh/site-blocks";

/**
 * `/cart` (plan 2026-12-07-001 KTD-3): opens the header's bag over the
 * shop. Closing it (not Check out) leaves `/cart` for the page the visitor
 * came from on this site, else `/shop`.
 *
 * shortcut: "came from" is the document's referrer, so a visitor who landed
 * from elsewhere and reached `/cart` by a link inside the site goes to
 * `/shop`; track the site's own last page if that matters.
 */
export function CartOpener() {
    const router = useRouter();
    useEffect(
        () =>
            openBagOnArrival(() => {
                if (cameFromThisSite()) router.back();
                else router.replace("/shop");
            }),
        [router],
    );
    return null;
}

function cameFromThisSite(): boolean {
    try {
        const from = new URL(document.referrer);
        return (
            from.origin === window.location.origin &&
            from.pathname !== window.location.pathname
        );
    } catch {
        return false;
    }
}

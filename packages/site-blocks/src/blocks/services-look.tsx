"use client";

import type { LookId } from "@saroh/block-contract";

import { cn } from "../lib/utils";
import { useQrSource, withQrSource } from "../qr-source";
import { SiteLink } from "../site-link";
import { frontButton } from "./look-front";

/*
 * The services list's rows are one drawing in Classic and every look
 * (DEC-295, board FTS-Services A, `services-list.tsx`); the looks' own
 * rows (VA01, VD01, VB01) gave way to it.
 */

/**
 * The way on from a list that doesn't draw all the business offers: the
 * booking flow's own list of services, the scan's tag carried on.
 */
export function SeeAllServices({
    href,
    look,
    className,
}: {
    href: string;
    look?: LookId;
    className?: string;
}) {
    const source = useQrSource();
    return (
        <SiteLink
            href={withQrSource(href, source)}
            className={
                look
                    ? frontButton(look, "quiet", className)
                    : cn(
                          "text-site-fg focus-visible:ring-site-accent focus-visible:ring-offset-site-bg coarse:min-h-11 inline-flex cursor-pointer items-center rounded-sm font-semibold underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:opacity-70",
                          className,
                      )
            }
        >
            See all services
        </SiteLink>
    );
}

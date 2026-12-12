import type { Metadata } from "next";

import { OG_CONTENT_TYPE, OG_SIZE } from "@saroh/marketing/og-card";

import { site } from "@/site.config";

import type { SitePage } from "./site-map";

/** Self-referencing, https, no trailing slash, no query string. */
export const canonicalOf = (path: string) =>
    path === "/" ? site.url : `${site.url}${path}`;

/** A page's share card file under /og (`app/og/[card]/route.tsx`). */
export const shareCardOf = (path: string) =>
    `${path === "/" ? "home" : path.slice(1).replaceAll("/", "-")}.png`;

export function pageMetadata(page: SitePage): Metadata {
    const image = {
        url: `/og/${shareCardOf(page.path)}`,
        ...OG_SIZE,
        type: OG_CONTENT_TYPE,
        alt: page.title,
    };
    return {
        title: { absolute: page.title },
        description: page.description,
        alternates: { canonical: canonicalOf(page.path) },
        openGraph: {
            title: page.title,
            description: page.description,
            url: canonicalOf(page.path),
            siteName: site.name,
            type: "website",
            images: [image],
        },
        twitter: {
            card: "summary_large_image",
            title: page.title,
            description: page.description,
            images: [image],
        },
        ...(page.unreviewed && {
            robots: { index: false, follow: true },
        }),
    };
}

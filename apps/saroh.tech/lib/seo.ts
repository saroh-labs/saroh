import type { Metadata } from "next";

import { OG_CONTENT_TYPE, OG_SIZE } from "@saroh/marketing/og-card";

import { home } from "@/content/home";
import { site } from "@/site.config";

import type { SitePage } from "./site-map";

/** Self-referencing, https, no trailing slash, no query string. */
export const canonicalOf = (path: string) =>
    path === "/" ? site.url : `${site.url}${path}`;

/** The one share card (`app/og.png/route.tsx`), on every page. */
const SHARE_IMAGE = {
    url: "/og.png",
    ...OG_SIZE,
    type: OG_CONTENT_TYPE,
    alt: `Saroh: ${home.headlineLabel}`,
};

export function pageMetadata(page: SitePage): Metadata {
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
            images: [SHARE_IMAGE],
        },
        twitter: {
            card: "summary_large_image",
            title: page.title,
            description: page.description,
            images: [SHARE_IMAGE],
        },
        ...(page.unreviewed && {
            robots: { index: false, follow: true },
        }),
    };
}

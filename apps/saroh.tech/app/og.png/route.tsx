import { ogCard } from "@saroh/marketing/og-card";

import { home } from "@/content/home";

/**
 * The site's share card, for every page (`lib/seo.ts` names it): saroh.in's
 * drawing with this site's address. A route, not `opengraph-image.tsx`, so
 * the static export writes a file that ends in .png and is served as one.
 */
export const dynamic = "force-static";

export function GET() {
    return ogCard({
        eyebrow: home.eyebrow,
        title: home.headlineLabel,
        host: "saroh.tech",
    });
}

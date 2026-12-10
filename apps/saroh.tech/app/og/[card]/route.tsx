import { ogCard } from "@saroh/marketing/og-card";

import { home } from "@/content/home";
import { shareCardOf } from "@/lib/seo";
import { PAGES } from "@/lib/site-map";

/**
 * Each page's share card (`lib/seo.ts` names it): saroh.in's drawing with
 * the page's own headline, and the section it sits in above it. A route,
 * not `opengraph-image.tsx`, so the static export writes one file per page
 * that ends in .png and is served as one.
 */
export const dynamic = "force-static";
export const dynamicParams = false;

export const generateStaticParams = () =>
    PAGES.map((p) => ({ card: shareCardOf(p.path) }));

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ card: string }> },
) {
    const { card } = await params;
    const page = PAGES.find((p) => shareCardOf(p.path) === card);
    if (!page) return new Response(null, { status: 404 });
    // The section is the crumb before the page's own. A hub has none, so
    // it is named itself when its headline doesn't already say so ("Pricing"
    // over "Start free."). Home names its trades.
    const own = page.crumb?.at(-1)?.name;
    const above = page.crumb?.at(-2)?.name;
    const section =
        above && above !== "Home" ? above : own !== page.h1 ? own : undefined;
    return ogCard({
        eyebrow: page.path === "/" ? home.eyebrow : section,
        title: page.path === "/" ? home.headlineLabel : page.h1,
        host: "saroh.tech",
    });
}

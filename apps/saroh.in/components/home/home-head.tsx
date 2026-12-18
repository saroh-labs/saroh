import type { Catalog } from "@saroh/pricing-catalog";
import type { Metadata } from "next";

import { JsonLd } from "@/components/shared/layout/json-ld";
import { home } from "@/content/home";
import { HOME_STORY } from "@/content/story-headlines";
import type { FaqItem } from "@/content/types";
import { HOME_OG_ALT } from "@/lib/og-card";
import { pageMetadata, pageTitle } from "@/lib/seo";
import {
    faqPageLd,
    organizationLd,
    softwareApplicationLd,
    webSiteLd,
} from "@/lib/structured-data";

/**
 * The landing's head, one copy (DEC-195): `/` (the story landing) and the
 * parked `dev/home-classic` share its title, card and structured data.
 */
export const HOME_METADATA: Metadata = pageMetadata({
    title: pageTitle(home.seoTitle),
    socialTitle: HOME_STORY.title,
    description: home.seoDescription,
    path: "/",
    image: { url: "/opengraph-image", alt: HOME_OG_ALT },
});

export function HomeJsonLd({
    catalog,
    faq,
}: {
    catalog: Catalog | null;
    faq: FaqItem[];
}) {
    return (
        <JsonLd
            data={[
                organizationLd(),
                webSiteLd(),
                softwareApplicationLd(catalog, home.seoDescription),
                // The very answers drawn under Questions, so the two never drift.
                faqPageLd(faq),
            ]}
        />
    );
}

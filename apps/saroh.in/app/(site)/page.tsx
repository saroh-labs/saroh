import type { Metadata } from "next";

import { JsonLd } from "@/components/shared/layout/json-ld";
import { StoryPage, storyTrade } from "@/components/story/story-page";
import { HOME_FAQ } from "@/content/faq";
import { featureList } from "@/content/features";
import { home } from "@/content/home";
import { homeStory } from "@/content/home-story";
import { HOME_VIS, STORY_ORDER } from "@/content/story-world";
import { LAUNCH_MODE } from "@/lib/links";
import { HOME_OG_ALT } from "@/lib/og-card";
import { faqWithPlans } from "@/lib/plan-teasers";
import { readLivePricing } from "@/lib/pricing";
import { pageMetadata, pageTitle } from "@/lib/seo";
import {
    faqPageLd,
    organizationLd,
    softwareApplicationLd,
    webSiteLd,
} from "@/lib/structured-data";

/**
 * `/`, the story landing (board "Live demo home, features as rows", owner 12
 * and 13 Dec 2026): the hero and its demo for four trades, the same morning
 * twice, one customer followed through, the feature rows, where the money
 * goes, the plan line, the questions and the name box, between the site's
 * own header and footer. The landing before it is parked at
 * `dev/home-classic`.
 *
 * Before the launch switch opens the catalogue isn't read at all (DEC-136):
 * no plan's name or price reaches the answers or the structured data.
 */

export const metadata: Metadata = pageMetadata({
    title: pageTitle(home.seoTitle),
    socialTitle: home.titleLabel,
    description: home.seoDescription,
    path: "/",
    image: { url: "/opengraph-image", alt: HOME_OG_ALT },
});

export default async function HomePage() {
    const catalog = LAUNCH_MODE === "open" ? await readLivePricing() : null;
    const shown = new Set(featureList.map((f) => f.slug));
    const faq = faqWithPlans(
        catalog,
        HOME_FAQ.filter((id) => id !== "ai-apps" || shown.has("ai-apps")),
    );
    return (
        <>
            <JsonLd
                data={[
                    organizationLd(),
                    webSiteLd(),
                    softwareApplicationLd(catalog, home.seoDescription),
                    // The very answers drawn under Questions, so the two never drift.
                    faqPageLd(faq),
                ]}
            />
            <StoryPage
                src="home"
                words={homeStory}
                trades={STORY_ORDER.map(storyTrade)}
                vis={HOME_VIS}
                catalog={catalog}
                questions={{
                    title: home.faqTitle,
                    items: faq.map((f) => ({ q: f.q, a: [f.a] })),
                }}
            />
        </>
    );
}

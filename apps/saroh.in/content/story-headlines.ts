import { featuresOff } from "@/lib/feature-switches";

import { gymStory } from "./gym-story";
import { gymsPage } from "./gyms-page";
import { homeStory } from "./home-story";
import { tradeStory } from "./trade-story";

/**
 * The headlines the story pages draw, for their share cards and `og:title`,
 * so a card always says what its page says (18 Dec 2026: the cards had kept
 * the replaced pages' headlines).
 */
export const HOME_STORY = {
    eyebrow: homeStory.hero.eyebrow,
    title: `${homeStory.hero.before}gym, salon, clinic or shop${homeStory.hero.after}`,
};

const join = (h: { before: string; word: string; after: string }) =>
    `${h.before}${h.word}${h.after}`.trim();

const BY_SLUG: Partial<Record<string, () => string>> = {
    gyms: () =>
        featuresOff().includes("gyms-page")
            ? `${gymStory.hero.before}${gymStory.hero.mark}`.trim()
            : gymsPage.hero.title,
    salons: () => join(tradeStory.salon.hero),
    clinics: () => join(tradeStory.clinic.hero),
    shops: () => join(tradeStory.shop.hero),
};

/** A /for/ story page's headline, or null for a page drawn from its file. */
export const storyHeadline = (slug: string): string | null =>
    BY_SLUG[slug]?.() ?? null;

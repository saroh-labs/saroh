import { GymPage } from "@/components/story/gym-page";
import type {
    PlanCatalog,
    QuestionsProps,
} from "@/components/story/story-page";
import { StoryPage, storyTrade } from "@/components/story/story-page";
import type { TradeStoryKey } from "@/content/trade-story";
import { tradeStory } from "@/content/trade-story";

/** The /for/ pages drawn as a story page; every other trade keeps `TradePage`. */
const BY_SLUG: Partial<Record<string, TradeStoryKey | "gym">> = {
    gyms: "gym",
    salons: "salon",
    clinics: "clinic",
    shops: "shop",
};

export const hasTradeStory = (slug: string) => slug in BY_SLUG;

/**
 * `/for/gyms|salons|clinics|shops` (boards "Live demo gym page", "salon
 * page", "clinic page" and "online shop page", owner 12 and 13 Dec 2026): one
 * example business runs through the whole page. The questions are the page's
 * own from its file in `@saroh/search-pages`, so the answers drawn are the
 * answers in its structured data.
 */
export function TradeStoryPage({
    slug,
    src,
    catalog,
    questions,
}: {
    slug: string;
    src: string;
    catalog: PlanCatalog;
    questions: QuestionsProps["items"];
}) {
    const key = BY_SLUG[slug];
    if (!key) return null;
    if (key === "gym")
        return <GymPage src={src} catalog={catalog} questions={questions} />;
    const { vis, stockNote, faqTitle, ...words } = tradeStory[key];
    const base = storyTrade(key);
    const trade = {
        ...base,
        word: words.hero.word,
        // A clinic's visits are usually outside GST: its bill is not called a GST bill.
        caps:
            key === "clinic"
                ? base.caps.map((c) => c.replace("A GST bill", "A bill"))
                : base.caps,
    };
    return (
        <StoryPage
            src={src}
            words={words}
            trades={[trade]}
            vis={vis}
            stockNote={stockNote}
            catalog={catalog}
            questions={{ title: faqTitle, items: questions }}
        />
    );
}

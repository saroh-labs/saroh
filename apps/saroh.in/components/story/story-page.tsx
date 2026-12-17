import { ButtonLink } from "@saroh/marketing/button";
import { PlanLine } from "@saroh/marketing/kit/plan-line";
import type { FeatureVis, PillTone } from "@saroh/marketing/story/cards";
import { featurePictures } from "@saroh/marketing/story/cards";
import type {
    FeatureGroup,
    FeatureItem,
} from "@saroh/marketing/story/feature-rows";
import { FeatureRows } from "@saroh/marketing/story/feature-rows";
import type {
    StoryTradeData,
    StoryWords,
} from "@saroh/marketing/story/story-body";
import { StoryBody } from "@saroh/marketing/story/story-body";
import type { HeroRow } from "@saroh/marketing/story/story-hero";

import { SITE_FONTS } from "@/components/feature-pages/reach/site-fonts";
import { CtaLink } from "@/components/shared/buttons/cta-link";
import { ClaimName } from "@/components/story/claim-name";
import { featureList } from "@/content/features";
import { home } from "@/content/home";
import type { homeStory } from "@/content/home-story";
import type {
    StoryNote,
    StoryRow,
    StoryTone,
    StoryTradeKey,
} from "@/content/story-world";
import { STORY_TRADES } from "@/content/story-world";
import { claimOn } from "@/lib/feature-switches";
import { LAUNCH_MODE } from "@/lib/links";
import { freePlanLine } from "@/lib/plan-teasers";

const TONE: Record<StoryTone, PillTone> = {
    success: "ok",
    warning: "warn",
    danger: "bad",
    neutral: "plain",
    info: "info",
};
const row = (r: StoryRow | StoryNote): HeroRow => ({
    a: r.a,
    b: r.b,
    m: "m" in r ? r.m : undefined,
    st: r.st,
    tone: TONE[r.tone],
});

/** An example business from `story-world.ts`, as the story sections take it. */
export const storyTrade = (key: StoryTradeKey): StoryTradeData => {
    const t = STORY_TRADES[key];
    return {
        ...t,
        key,
        nr: row(t.nr),
        rows: t.rows.map(row),
        needs: t.needs.map(row),
        clean: t.clean.map(row),
    };
};

/** The feature pictures' data, with the world's tones as the pills'. */
export interface StoryVis extends Omit<FeatureVis, "pays" | "stock"> {
    pays: readonly { a: string; m: string; st: string; tone: StoryTone }[];
    stock?: readonly { t: string; n: string; tone: StoryTone }[];
}

/** A feature row; `claim` names the switch it waits for. */
type StoryFeatureItem = FeatureItem & { claim?: "ask-ai-plans" };

/** "Ask AI, on paid plans" is said only as the old home page said it. */
const ASK_AI_ON_PLANS =
    LAUNCH_MODE === "open" &&
    claimOn("ask-ai-plans") &&
    featureList.some((f) => f.slug === "ask-ai");

/** A page's words: the landing's shape, each trade's own text. */
type Words = {
    [K in keyof typeof homeStory]: K extends "features"
        ? Omit<
              (typeof homeStory)["features"],
              "groups" | "title" | "lead" | "leadAskAi"
          > & {
              title: string;
              lead: string;
              leadAskAi: string;
              groups: readonly {
                  title: string;
                  line: string;
                  items: readonly StoryFeatureItem[];
              }[];
          }
        : { [P in keyof (typeof homeStory)[K]]: unknown };
};

const H2 =
    "m-0 font-display font-bold text-[clamp(34px,4vw,48px)] leading-[1.04] tracking-[-0.04em] [text-wrap:balance]";
const WRAP = "mx-auto max-w-[1184px] px-[clamp(20px,5vw,48px)]";

/**
 * A story page between the site's header and footer (boards "Live demo home"
 * and its salon, clinic and shop pages, owner 12 and 13 Dec 2026): the hero
 * and demo, the morning, the story, the feature rows, the payments band, the
 * plan line and the name box. `trades` is every business the page can show;
 * a trade page passes one. The plan line is the catalogue's, never a price
 * written here.
 */
export function StoryPage({
    src,
    words: S,
    trades,
    vis,
    stockNote = "",
    catalog,
    questions,
}: {
    /** The page's name in every start button's `src`: "home-story". */
    src: string;
    words: Words;
    trades: readonly StoryTradeData[];
    vis: StoryVis;
    stockNote?: string;
    /** The live catalogue, read by the route; null before launch. */
    catalog: PlanCatalog;
    /** The page's questions, folded under the plan line. */
    questions?: QuestionsProps;
}) {
    const pictures = featurePictures(
        {
            ...vis,
            pays: vis.pays.map((p) => ({ ...p, tone: TONE[p.tone] })),
            stock: vis.stock?.map((p) => ({ ...p, tone: TONE[p.tone] })),
        },
        { ...S.features.pictures, stockNote },
    );

    return (
        <div className={SITE_FONTS}>
            <StoryBody
                trades={trades}
                words={
                    {
                        ...S,
                        hero: { ...S.hero, note: home.freeNote },
                    } as unknown as StoryWords
                }
                actions={<HeroActions src={src} follow={S.follow as string} />}
            >
                <FeaturesSection
                    title={S.features.title}
                    lead={S.features.lead}
                    leadAskAi={S.features.leadAskAi}
                    groups={S.features.groups.map((g, n) => ({
                        ...g,
                        picture: pictures[n],
                    }))}
                />
            </StoryBody>

            <PlanSection catalog={catalog} />
            {questions ? <Questions {...questions} /> : null}

            <section
                id="claim"
                className={`${WRAP} mk-st-rv scroll-mt-24 pb-28`}
            >
                <ClaimName
                    src={`${src}-claim`}
                    words={S.claim as Parameters<typeof ClaimName>[0]["words"]}
                    host="saroh.app"
                />
            </section>

            <Honest
                title={S.honest.title as string}
                line={S.honest.line as string}
            />
        </div>
    );
}

/** The hero's two actions: start, and follow the story down the page. */
export function HeroActions({ src, follow }: { src: string; follow: string }) {
    return (
        <>
            <CtaLink src={`${src}-hero`} size="kit" />
            <ButtonLink href="#story" variant="secondary" size="kit">
                {follow}
            </ButtonLink>
        </>
    );
}

/** "Everything you can do": the heading beside its lead, over the rows. */
export function FeaturesSection({
    title,
    lead,
    leadAskAi,
    groups,
}: {
    title: string;
    lead: string;
    /** The lead naming Ask AI, said when its claim is on. */
    leadAskAi: string;
    groups: readonly (Omit<FeatureGroup, "items"> & {
        items: readonly StoryFeatureItem[];
    })[];
}) {
    return (
        <section
            id="features"
            className={`${WRAP} mk-st-rv flex scroll-mt-24 flex-col gap-8 pb-[104px] pt-16 text-foreground`}
        >
            <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-3">
                <h2 className={`${H2} flex-[1_1_420px]`}>{title}</h2>
                <p className="m-0 max-w-[44ch] flex-[1_1_320px] text-[16px] leading-[1.6] text-mk-copy">
                    {ASK_AI_ON_PLANS ? leadAskAi : lead}
                </p>
            </div>
            <FeatureRows
                groups={groups.map((g) => ({
                    ...g,
                    items: g.items.filter((i) => ASK_AI_ON_PLANS || !i.claim),
                }))}
            />
        </section>
    );
}

export type PlanCatalog = Parameters<typeof freePlanLine>[0];

/**
 * Plans in one sentence, from the catalogue the route read: no price is
 * written in this repo. Not async, so a page draws in one pass.
 */
export function PlanSection({ catalog }: { catalog: PlanCatalog }) {
    const open = LAUNCH_MODE === "open";
    return (
        <section
            id="pricing"
            className={`${WRAP} scroll-mt-24 pb-16 text-foreground`}
        >
            <PlanLine
                compare={
                    open
                        ? { label: home.plans.compare, href: "/pricing" }
                        : null
                }
            >
                {catalog ? freePlanLine(catalog) : home.plans.lede}
            </PlanLine>
        </section>
    );
}

export interface QuestionsProps {
    title: string;
    items: readonly { q: string; a: readonly string[] }[];
}

/** The page's questions, every answer in the HTML, folded. */
export function Questions({ title, items }: QuestionsProps) {
    return (
        <section
            id="faq"
            className={`${WRAP} mk-st-rv flex scroll-mt-24 flex-wrap gap-x-14 gap-y-6 pb-[104px] text-foreground`}
        >
            <h2 className={`${H2} flex-[1_1_300px]`}>{title}</h2>
            <div className="min-w-0 flex-[1.6_1_480px] border-t border-border">
                {items.map((q) => (
                    <details
                        key={q.q}
                        className="mk-st-q border-b border-border"
                    >
                        <summary>{q.q}</summary>
                        {q.a.map((line) => (
                            <p
                                key={line}
                                className="m-0 mb-5 max-w-[60ch] text-[16px] leading-[1.6] text-mk-copy"
                            >
                                {line}
                            </p>
                        ))}
                    </details>
                ))}
            </div>
        </section>
    );
}

/** The page's last word before the footer: no made-up customers. */
export function Honest({ title, line }: { title: string; line: string }) {
    return (
        <section
            className={`${WRAP} flex flex-col gap-1.5 pb-[72px] text-foreground`}
        >
            <span className="font-display text-[22px] font-semibold tracking-[-0.02em]">
                {title}
            </span>
            <span className="max-w-[560px] text-[15px] text-neutral-600">
                {line}
            </span>
        </section>
    );
}
